import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { PhysicsSystem } from "./PhysicsSystem.js?v=20260711-locket-close-sync-v1";
import { compressDataUrl, initPictureFrame, savePendantPhotos } from "./pictureFrame.js?v=20260716-locket-heart-crop-v1";
import { openCropper } from "./photoCropper.js";

// ── DOM refs ─────────────────────────────────────────────────────────────────
const canvas = document.querySelector("#scene");
const statusEl = document.querySelector("#status");
const locketLoadingEl = document.querySelector("#locket-loading");
const locketLoadingTextEl = document.querySelector("#locket-loading-text");
const selectOverlay = document.querySelector("#pendant-select");
const routeMode = new URLSearchParams(window.location.search).get("mode");
const previewMode = routeMode === "preview" || document.body.dataset.locketPreview === "true";
const publishedViewerMode = routeMode === "viewer";
const previewPhoto = (label, color) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${color}"/><stop offset="1" stop-color="#f5e4a8"/></linearGradient></defs><rect width="800" height="800" fill="url(#g)"/><circle cx="400" cy="320" r="155" fill="rgba(255,255,255,.28)"/><path d="M190 650c105-120 190-85 265-158 80-78 130-58 155-7v165H190Z" fill="rgba(52,28,40,.45)"/><text x="400" y="735" fill="#fff8e8" font-family="Arial" font-size="38" text-anchor="middle" letter-spacing="5">${label}</text></svg>`)}`;
const uploadOverlay = buildUploadOverlay();
const letterOverlay = buildLetterOverlay();
const letterPaperOverlay = buildLetterPaperOverlay();
let musicConsentOverlay = buildMusicConsentOverlay();
let publishedPageData = null;

// Surface early WebGL/module/runtime failures to the outer page instead of
// leaving the visitor behind an endless loading cover.
window.addEventListener("error", (event) => {
  const message = event && event.message ? event.message : "Unexpected 3D scene error.";
  const details = event && event.error && (event.error.stack || event.error.message)
    ? (event.error.stack || event.error.message)
    : `${event.filename || ""}:${event.lineno || 0}:${event.colno || 0}`;
  postToParent({ type: "l4u:locket-error", message, details });
});
window.addEventListener("unhandledrejection", (event) => {
  const reason = event && event.reason;
  postToParent({
    type: "l4u:locket-error",
    message: "A required 3D resource failed to initialize.",
    details: reason && (reason.stack || reason.message) ? (reason.stack || reason.message) : String(reason || "Unknown error"),
  });
});

if (publishedViewerMode && selectOverlay) {
  selectOverlay.classList.add("hidden");
  selectOverlay.setAttribute("aria-hidden", "true");
}

// ── Renderer / Scene ──────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = null;

const fallbackCamera = new THREE.PerspectiveCamera(45, 1, 0.01, 1000);
fallbackCamera.position.set(3, 2, 4);
let activeCamera = fallbackCamera;
let blenderCamera = null;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });

function getAdaptivePixelRatio() {
  const compactDevice =
    window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 900;
  // 1.5x tetap tajam pada layar ponsel, tetapi mengurangi beban fill-rate
  // WebGL yang biasanya menjadi sumber panas dan frame drop pada perangkat kecil.
  return Math.min(window.devicePixelRatio || 1, compactDevice ? 1.5 : 2);
}

renderer.setPixelRatio(getAdaptivePixelRatio());
renderer.outputColorSpace = THREE.SRGBColorSpace;

// ── Clock / Controls ──────────────────────────────────────────────────────────
const clock = new THREE.Clock();
const fixedCameraControls = { enabled: true };

// ── Visible Rope Mesh ─────────────────────────────────────────────────────────
const visibleRope = new THREE.Mesh(
  new THREE.BufferGeometry(),
  new THREE.MeshStandardMaterial({
    color: 0xd8b45d,
    metalness: 0.75,
    roughness: 0.22,
  }),
);
visibleRope.visible = false;
scene.add(visibleRope);

// ── Lights ────────────────────────────────────────────────────────────────────
scene.add(new THREE.HemisphereLight(0xfff6e4, 0x2d3340, 2.4));
const key = new THREE.DirectionalLight(0xffffff, 3.5);
key.position.set(4, 5, 3);
scene.add(key);
const fill = new THREE.DirectionalLight(0xf1c36c, 1.5);
fill.position.set(-3, 1.5, -2);
scene.add(fill);

// ── Pendant config ────────────────────────────────────────────────────────────
// Maps the data-pendant attribute to node names in the GLB
const PENDANT_CONFIG = {
  baseclock: {
    base: "baseclock",
    door: "clockdoor",
    hole: "Empty.099",   // hole marker inside baseclock
  },
  baseheart: {
    base: "baseheart",
    door: "heartdoor",
    hole: "Empty.100",   // hole marker inside baseheart
  },
  basemetal: {
    base: "basemetal",
    door: "metaldoor",
    hole: "Empty.101",   // hole marker inside basemetal
  },
};

// Older previews and hand-entered test data may use friendly names instead of
// the GLB node keys. Normalize those values instead of silently falling back
// to Clock, especially for the Heart and Octagon/Metal pendant.
const PENDANT_KEY_ALIASES = {
  baseclock: "baseclock",
  clock: "baseclock",
  baseheart: "baseheart",
  heart: "baseheart",
  basemetal: "basemetal",
  metal: "basemetal",
  octagon: "basemetal",
  baseoctagon: "basemetal",
};

function normalizePendantKey(value) {
  const key = String(value || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  return PENDANT_KEY_ALIASES[key] || "baseheart";
}

// All base names so we can hide the unused ones
const ALL_BASES = ["baseclock", "baseheart", "basemetal"];
const ALL_DOORS = ["clockdoor", "heartdoor", "metaldoor"];
const FRAME_MAP = {
  baseclock: ["frame1", "frame2"],
  baseheart: ["frame3", "frame4"],
  basemetal: ["frame5", "frame6"],
};
const ALL_FRAMES = [...new Set(Object.values(FRAME_MAP).flat())];

// The mail-reveal group — hidden until the Open button is pressed, then
// shown and keyframed at the same time as the door/camera clips. Clicking
// any one of them (once visible) pops up the letter the user wrote during
// the upload step.
const ALL_LETTER_PARTS = ["envelope", "letter", "open"];
const LETTER_FLOAT_PARTS = ["letter"];
const LETTER_CLIP_NAMES = ["Object_8Action", "Object_13Action", "Object_16Action"];
const LETTER_STORAGE_KEY = "tangna-letter-v1";
let letterText = "";

// Synced float for the mail group — all three share ONE phase/speed so they
// rise and fall together as if physically attached, instead of drifting
// independently like the background float objects do.
const LETTER_FLOAT_SPEED = 0.5;
const LETTER_FLOAT_AMPLITUDE = 0.014;
const LETTER_HOVER_SCALE = 1.025;
const LETTER_MODAL_TRAVEL = 4.5;
const LETTER_MODAL_LIFT_RESPONSE = 1.35;
const LETTER_MODAL_RETURN_RESPONSE = LETTER_MODAL_LIFT_RESPONSE * 2;
const LETTER_MODAL_REVEAL_DELAY_MS = 650;
const HOVER_TARGET_PARTS = ["letter"]; // only "letter" gets the hover cursor/scale feedback
const letterFloatGroup = []; // { obj, baseY, baseScale }
let hoveredLetterObj = null;
let letterPaperIsOpen = false;
let letterPaperTravel = 0;

let rootScene = null;
let physicsSystem = null;
let pictureFrame = null;   // Picture frame upload handler
let selectedPendant = null;   // set once, never changes
let readyToActivate = false;  // true after the two upload slots are confirmed
let glbReady = false;  // true once GLB is loaded
let mixer = null;   // AnimationMixer for background/design keyframes
let glbAnimations = [];     // Store animations to play them later
let selectedPhotos = null;
let activationVersion = 0;
let appliedPublishedPayloadKey = "";
let locketVisualReady = false;
// Published Lockets remain visibly rendered behind the sound choice, but no
// GLB animation, float, or pendant physics starts until that choice is gone.
// Any active sound warning owns the first screen, including the standalone
// preview. Do not let its pendant settle behind the warning before dismissal.
let sceneMotionAllowed = !publishedViewerMode && !musicConsentOverlay;
let motionActivationVersion = 0;
let activePendantBase = null;
let activePendantKey = "";
let pendantOpen = false;
let pendantTransitioning = false;

function setLocketLoading(message) {
  if (locketLoadingTextEl && message) locketLoadingTextEl.textContent = message;
  if (!locketLoadingEl) return;
  locketLoadingEl.hidden = false;
  locketLoadingEl.classList.remove("is-hidden");
}

function hideLocketLoading() {
  if (!locketLoadingEl || locketVisualReady) return;
  locketVisualReady = true;
  locketLoadingEl.classList.add("is-hidden");
  window.setTimeout(() => {
    locketLoadingEl.hidden = true;
  }, 380);

  // The outer viewer should remain covered until the real 3D view is painted,
  // rather than hiding as soon as Firestore returns the document.
  if (publishedViewerMode && window.parent !== window) {
    postToParent({ type: "l4u:locket-visual-ready" });
  }
}

function finishLocketActivation(version, frameController) {
  const texturesReady = frameController && frameController.ready
    ? frameController.ready
    : Promise.resolve();

  Promise.resolve(texturesReady)
    .catch(() => undefined)
    .then(() => {
      if (version !== activationVersion) return;
      // Allow one complete render with the selected pendant and textures before
      // removing the cover, even when those textures came from a warm cache.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (version === activationVersion) hideLocketLoading();
        });
      });
    });
}

function startActivatedSceneMotion() {
  if (!sceneMotionAllowed || !activePendantBase || !activePendantKey) return;
  if (motionActivationVersion === activationVersion) return;
  motionActivationVersion = activationVersion;
  const holdPendantForConsentHandoff = Boolean(musicConsentOverlay);

  if (holdPendantForConsentHandoff) {
    setPendantBranchVisibility(activePendantBase, false);
    visibleRope.visible = false;
  }

  // Background/design clips deliberately start only after sound consent. The
  // door and camera clips remain reserved for the later Open action.
  if (mixer && glbAnimations.length > 0) {
    glbAnimations.forEach((clip) => {
      // Only ambience is allowed before Open. Door clips for any pendant must
      // not run in the background of the selected branch.
      if (PENDANT_OPEN_CLIP_NAMES.has(clip.name)) return;
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopOnce);
      action.clampWhenFinished = true;
      action.reset().play();
    });
  }

  // Physics owns pointer and gyro listeners, so defer creating it too rather
  // than only pausing its visual update behind the consent modal.
  setupPhysics(activePendantBase);

  if (holdPendantForConsentHandoff) {
    // setupPhysics has already placed the pendant in its entrance pose. Reveal
    // it immediately behind the still-opaque warning so its drop and all GLB
    // ambience begin on the same frame without exposing the centered pose.
    setPendantBranchVisibility(activePendantBase, true);
    setPendantBaseShellVisibility(
      activePendantBase,
      activePendantKey === "baseclock",
    );
    if (physicsSystem) visibleRope.visible = true;
  }
}

function allowSceneMotion() {
  if (sceneMotionAllowed) return;
  sceneMotionAllowed = true;
  startActivatedSceneMotion();
}

// ── Float / Sway Effect ───────────────────────────────────────────────────────
// These 7 objects float up-down AFTER their keyframe "drop-in" clip finishes.
// (Node names as they actually exist in the GLB — NOT the raw clip names.)
const FLOAT_AFTER_ANIM = new Set(['anwave1', 'anwave2', 'blueflow', 'hleft', 'hright', 'moon', 'whitecloud']);

// Maps each GLB animation clip name -> the actual node it drives, so the
// mixer "finished" handler can look up the right object (clip names like
// "hhAction" / "monAction" / "bluecAction" don't literally match their
// target node names).
const CLIP_FLOAT_TARGET = {
  bluecAction: 'anwave1',
  'bluec.001Action': 'anwave2',
  blueflowAction: 'blueflow',
  hhAction: 'hleft',
  'hh.001Action': 'hright',
  monAction: 'moon',
  wcAction: 'whitecloud',
};

// No objects float immediately on load.
const FLOAT_IMMEDIATE = new Set();

// Sway-only objects (left-right, no vertical float) — the 4 "wave" meshes.
// Phase 0 = starts left, moves right. Phase Math.PI = starts right, moves left.
// wave1 & wave3 share the left→right motion; wave2 & wave4 share right→left
// (opposite of wave1/3). wave1 & wave2 sit face-to-face ("magkatapat"), so
// their opposite phases already create a subtle back-and-forth "salubong"
// (passing-each-other) motion — kept minimal via a smaller amplitude.
const SWAY_PHASES = {
  wave1: { phase: 0, amplitude: 0.010 }, // left→right, minimal (faces wave2)
  wave2: { phase: Math.PI, amplitude: 0.010 }, // right→left, minimal (faces wave1)
  wave3: { phase: 0.15, amplitude: 0.020 }, // left→right, continuous
  wave4: { phase: Math.PI + 0.15, amplitude: 0.020 }, // right→left, continuous
};
// These only sway — no up-down float
const SWAY_ONLY = new Set(['wave1', 'wave2', 'wave3', 'wave4']);

const floatState = new Map(); // name → { obj, baseY, phase, speed, amplitude }
const swayState = new Map(); // name → { obj, baseX, phase, speed, amplitude }
let floatClock = 0;

// Track how many FLOAT_AFTER_ANIM clips have finished to reveal the Open button
let animFinishedCount = 0;
const openBtn = document.getElementById('scene-open-btn');

function startFloat(obj, phase = 0) {
  if (floatState.has(obj.name)) return;
  floatState.set(obj.name, {
    obj,
    baseY: obj.position.y,
    phase,
    speed: 0.5 + Math.random() * 0.2,
    amplitude: 0.012 + Math.random() * 0.008,
  });
}

function startSway(obj, phase = 0, amplitudeOverride = null) {
  if (swayState.has(obj.name)) return;
  swayState.set(obj.name, {
    obj,
    baseX: obj.position.x,
    phase,
    speed: 0.35 + Math.random() * 0.15,   // slower than float
    amplitude: amplitudeOverride ?? (0.018 + Math.random() * 0.008),  // subtle horizontal drift
  });
}

// Camera/door animation clips to play when Open is clicked (keyed by pendant)
const OPEN_CLIP_NAMES = {
  baseclock: ['Camera.1Action', 'Object_4.146Action', 'Object_4.146Action.004', ...LETTER_CLIP_NAMES],
  baseheart: ['Camera.1Action', 'face_low_lambert15_0Action', 'face_low_lambert15_0Action.003', ...LETTER_CLIP_NAMES],
  basemetal: ['Camera.1Action', 'Visualization Toolkit generated SLA File_Diamond_0Action.001',
    'Visualization Toolkit generated SLA File_Diamond_0Action.002', ...LETTER_CLIP_NAMES],
};
const PENDANT_OPEN_CLIP_NAMES = new Set(Object.values(OPEN_CLIP_NAMES).flat());

function isOpenClip(clipName, pendantKey) {
  return OPEN_CLIP_NAMES[pendantKey]?.includes(clipName) || false;
}

function setPendantBranchVisibility(root, isVisible) {
  if (!root) return;
  // Explicitly reset every child as well as its parent. This prevents a prior
  // Clock/Heart/Octagon selection from leaking a visible mesh into the next.
  root.traverse((node) => {
    node.visible = isVisible;
  });
}

function setPendantBaseShellVisibility(base, isVisible) {
  if (!base || !base.isMesh) return;
  const materials = Array.isArray(base.material) ? base.material : [base.material];
  const originalVisibility = base.userData.l4uBaseShellVisibility || materials.map((material) => (
    material ? material.visible !== false : true
  ));
  base.userData.l4uBaseShellVisibility = originalVisibility;

  materials.forEach((material, index) => {
    if (!material) return;
    // The Heart and Octagon branches use a generic round backing mesh. Hide
    // only that mesh while retaining its child door and shaped photo frames.
    material.visible = isVisible ? originalVisibility[index] !== false : false;
  });
}

function revealOpenButton() {
  if (pendantOpen || pendantTransitioning) return;
  openBtn.classList.remove('hidden');
  openBtn.classList.add('visible');
  openBtn.setAttribute('aria-hidden', 'false');
  openBtn.addEventListener('click', onOpenBtnClick, { once: true });
}

function onOpenBtnClick() {
  if (pendantOpen || pendantTransitioning) return;
  pendantTransitioning = true;
  openBtn.classList.add('hidden');
  openBtn.setAttribute('aria-hidden', 'true');

  if (!mixer || !selectedPendant) {
    pendantTransitioning = false;
    return;
  }

  // ── Step 1: disable drag, return pendant to origin ───────────────────────
  // Physics/rope keep running the whole time — only dragging is locked.
  if (physicsSystem) {
    physicsSystem.isDraggable = false;
    physicsSystem.isDraggingPendant = false;  // cancel any active drag immediately
    physicsSystem.isReturningToOriginal = true;
    physicsSystem.onReturnComplete = playOpenClips;
  } else {
    // No physics active yet — just play clips directly
    playOpenClips();
  }
}

function playOpenClips() {
  // ── Step 2: play door + camera keyframes ─────────────────────────────────
  // The envelope/letter/open group starts hidden — make it visible right as
  // its keyframes start so it "appears" already mid-reveal-animation instead
  // of popping in after the fact.
  useBlenderCameraForOpenSequence();

  if (rootScene) {
    ALL_LETTER_PARTS.forEach((name) => {
      const obj = rootScene.getObjectByName(name);
      if (obj) obj.visible = true;
    });
  }

  let pendingClips = 0;

  glbAnimations.forEach(clip => {
    if (!isOpenClip(clip.name, selectedPendant)) return;
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.reset();
    action.enabled = true;
    action.paused = false;
    action.timeScale = 1;
    action.play();
    pendingClips++;
  });

  console.log(`[Scene] Playing open animations for ${selectedPendant}: ${pendingClips} clips`);

  if (pendingClips === 0) {
    // Nothing to wait for — re-enable drag immediately
    finishOpenSequence();
    return;
  }

  // ── Step 3: re-enable drag once ALL open clips are done ──────────────────
  let finishedClips = 0;
  function onClipFinished(e) {
    const name = e.action.getClip().name;
    if (!isOpenClip(name, selectedPendant)) return;   // ignore unrelated clips

    finishedClips++;
    if (finishedClips >= pendingClips) {
      mixer.removeEventListener('finished', onClipFinished);
      finishOpenSequence();
      console.log('[Scene] Open sequence done — drag re-enabled.');
    }
  }
  mixer.addEventListener('finished', onClipFinished);
}

function finishOpenSequence() {
  pendantOpen = true;
  pendantTransitioning = false;
  if (physicsSystem) physicsSystem.isDraggable = true;
  startLetterGroupFloat();
}

function stopLetterGroupFloatForClose() {
  letterFloatGroup.forEach(({ obj, baseY, baseScale }) => {
    obj.position.y = baseY;
    obj.scale.copy(baseScale);
  });
  letterFloatGroup.splice(0, letterFloatGroup.length);
  letterPaperTravel = 0;
}

function requestClosePendant() {
  if (!pendantOpen || pendantTransitioning || !mixer || !selectedPendant) return;

  pendantTransitioning = true;
  letterPaperOverlay.close();
  stopLetterGroupFloatForClose();
  hoveredLetterObj = null;
  canvas.style.cursor = "";

  // Return a dragged pendant to its authored position before reversing all
  // door, camera, envelope, and paper clips as one closing sequence.
  if (physicsSystem) {
    physicsSystem.isDraggable = false;
    physicsSystem.isDraggingPendant = false;
    physicsSystem.isReturningToOriginal = true;
    physicsSystem.onReturnComplete = playCloseClips;
  } else {
    playCloseClips();
  }
}

function playCloseClips() {
  useBlenderCameraForOpenSequence();
  const reverseClips = glbAnimations.filter((clip) => isOpenClip(clip.name, selectedPendant));
  const longestClipDuration = reverseClips.reduce(
    (duration, clip) => Math.max(duration, Number(clip.duration) || 0),
    0,
  );
  const pendingClips = reverseClips.length;

  reverseClips.forEach((clip) => {
    const action = mixer.clipAction(clip);
    action.enabled = true;
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.time = clip.duration;
    action.timeScale = -1;
    action.setEffectiveWeight(1);

    // Forward clips all begin together but have different durations. During a
    // true reversal, shorter clips must remain at their final pose until the
    // reverse timeline reaches them; otherwise the envelope collapses before
    // the inner paper has returned. Keep each action paused for that offset.
    const reverseDelayMs = Math.max(0, longestClipDuration - clip.duration) * 1000;
    action.paused = true;
    window.setTimeout(() => {
      if (!pendantTransitioning) return;
      action.paused = false;
      action.play();
    }, reverseDelayMs);
  });

  if (pendingClips === 0) {
    finishCloseSequence();
    return;
  }

  let finishedClips = 0;
  function onReverseClipFinished(event) {
    const name = event.action.getClip().name;
    if (!isOpenClip(name, selectedPendant)) return;

    finishedClips += 1;
    if (finishedClips >= pendingClips) {
      mixer.removeEventListener('finished', onReverseClipFinished);
      finishCloseSequence();
    }
  }
  mixer.addEventListener('finished', onReverseClipFinished);
}

function finishCloseSequence() {
  letterPaperOverlay.close();
  letterPaperIsOpen = false;
  letterPaperTravel = 0;
  letterFloatGroup.splice(0, letterFloatGroup.length);

  if (rootScene) {
    ALL_LETTER_PARTS.forEach((name) => {
      const object = rootScene.getObjectByName(name);
      if (object) object.visible = false;
    });
  }

  pendantOpen = false;
  pendantTransitioning = false;
  if (physicsSystem) physicsSystem.isDraggable = true;
  revealOpenButton();
}

function startLetterGroupFloat() {
  if (!rootScene || letterFloatGroup.length > 0) return;
  LETTER_FLOAT_PARTS.forEach((name) => {
    const obj = rootScene.getObjectByName(name);
    if (!obj) return;
    letterFloatGroup.push({ obj, baseY: obj.position.y, baseScale: obj.scale.clone() });
  });
}

// ── Load GLB ──────────────────────────────────────────────────────────────────
const DECODER_PATHS = [
  { path: "../draco/", type: "wasm", label: "local" },
  {
    path: "https://www.gstatic.com/draco/versioned/decoders/1.5.7/",
    type: "wasm",
    label: "gstatic",
  },
  {
    path: "https://cdn.jsdelivr.net/npm/three@0.166.1/examples/jsm/libs/draco/",
    type: "wasm",
    label: "jsDelivr",
  },
  {
    path: "https://unpkg.com/three@0.166.1/examples/jsm/libs/draco/",
    type: "wasm",
    label: "unpkg",
  },
];

function postToParent(message) {
  if (window.parent === window) return;
  const targetOrigin = window.location.origin === "null" ? "*" : window.location.origin;
  window.parent.postMessage(message, targetOrigin);
}

function reportSceneError(message, error, attempts = []) {
  const details = [
    error && (error.stack || error.message || String(error)),
    attempts.length ? `Decoder attempts: ${attempts.join(" | ")}` : "",
  ].filter(Boolean).join("\n\n");
  postToParent({ type: "l4u:locket-error", message, details });
}

function handleLoadedGltf(gltf) {
  rootScene = gltf.scene;
  scene.add(rootScene);
  useBlenderCamera(gltf);
  resize();

  // Initialize animation mixer but don't play yet (wait for user selection)
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(rootScene);
    glbAnimations = gltf.animations;
    console.log(`[Viewer] Loaded ${glbAnimations.length} animations. Waiting for selection...`);

    // When any LoopOnce clip finishes, begin floating that object
    // and count completions to know when to show the Open button
    mixer.addEventListener('finished', (e) => {
      const clipName = e.action.getClip().name;
      const objName = CLIP_FLOAT_TARGET[clipName];
      if (!objName) return;

      const obj = rootScene.getObjectByName(objName);
      if (obj && FLOAT_AFTER_ANIM.has(objName)) {
        startFloat(obj, Math.random() * Math.PI * 2);
        animFinishedCount++;
        console.log(`[Float] ${objName} finished — ${animFinishedCount}/${FLOAT_AFTER_ANIM.size}`);
        if (animFinishedCount >= FLOAT_AFTER_ANIM.size) revealOpenButton();
      }
    });
  }

  // Hide ALL pendants/doors until user picks one
  ALL_BASES.forEach(name => {
    const obj = rootScene.getObjectByName(name);
    if (obj) obj.visible = false;
  });
  ALL_DOORS.forEach(name => {
    const obj = rootScene.getObjectByName(name);
    if (obj) obj.visible = false;
  });
  ALL_FRAMES.forEach(name => {
    const obj = rootScene.getObjectByName(name);
    if (obj) obj.visible = false;
  });
  ALL_LETTER_PARTS.forEach(name => {
    const obj = rootScene.getObjectByName(name);
    if (obj) obj.visible = false;
  });

  glbReady = true;
  statusEl.textContent = "";
  setLocketLoading(publishedViewerMode ? "Preparing your keepsake…" : "Preparing the pendant…");

  if (previewMode) {
    selectedPendant = "baseheart";
    selectedPhotos = {
      slot1: previewPhoto("ALWAYS", "#9c5b75"),
      slot2: previewPhoto("CLOSE", "#5f789c"),
    };
    letterText = "Keep this little letter close. Some things are meant to be carried with you, wherever the day takes you.";
    readyToActivate = true;
    if (selectOverlay) {
      selectOverlay.classList.add("hidden");
      selectOverlay.setAttribute("aria-hidden", "true");
    }
  }

  FLOAT_IMMEDIATE.forEach((name) => {
    const obj = rootScene.getObjectByName(name);
    if (!obj) return;
    startFloat(obj, Math.random() * Math.PI * 2);
  });

  Object.keys(SWAY_PHASES).forEach((name) => {
    const obj = rootScene.getObjectByName(name);
    if (!obj) return;
    const { phase, amplitude } = SWAY_PHASES[name];
    startSway(obj, phase, amplitude);
    if (SWAY_ONLY.has(name)) return;
    startFloat(obj, Math.random() * Math.PI * 2);
  });

  if (selectedPendant && readyToActivate) activatePendant(selectedPendant);
}

function loadGltfAttempt(attemptIndex = 0, attemptedPaths = []) {
  const decoder = DECODER_PATHS[attemptIndex];
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(decoder.path);
  dracoLoader.setDecoderConfig({ type: decoder.type });
  loader.setDRACOLoader(dracoLoader);

  statusEl.textContent = attemptIndex === 0 ? "Loading 3D scene…" : "Retrying 3D decoder…";

  loader.load(
    "./KWINT.glb",
    (gltf) => {
      dracoLoader.dispose();
      handleLoadedGltf(gltf);
    },
    (event) => {
      if (!event.total) return;
      const progress = Math.min(100, Math.max(0, (event.loaded / event.total) * 100));
      statusEl.textContent = `Loading ${Math.round(progress)}%`;
      postToParent({ type: "l4u:locket-progress", progress });
    },
    (error) => {
      dracoLoader.dispose();
      const nextAttempts = [...attemptedPaths, decoder.label];
      console.warn(`[Viewer] GLB/Draco attempt ${attemptIndex + 1} failed.`, error);
      if (attemptIndex + 1 < DECODER_PATHS.length) {
        setLocketLoading(`Decoder ${attemptIndex + 1} was blocked. Trying another source…`);
        window.setTimeout(() => loadGltfAttempt(attemptIndex + 1, nextAttempts), 250);
        return;
      }
      statusEl.textContent = "Failed to load";
      setLocketLoading("This keepsake could not be loaded.");
      reportSceneError(
        "The 3D model or its Draco decoder could not be loaded.",
        error,
        nextAttempts,
      );
      console.error(error);
    },
  );
}

loadGltfAttempt();

// ── Selection Logic ────────────────────────────────────────────────────────────
document.querySelectorAll(".pendant-card").forEach((card) => {
  card.addEventListener("click", () => {
    if (selectedPendant) return; // locked — no re-selection

    const pendantKey = card.dataset.pendant;
    selectedPendant = pendantKey;

    selectOverlay.classList.add("hidden");
    showUploadOverlay(pendantKey);
  });
});

function showUploadOverlay(pendantKey) {
  uploadOverlay.root.classList.add("is-open");
  uploadOverlay.root.setAttribute("aria-hidden", "false");
  uploadOverlay.root.dataset.layout = pendantKey;
  uploadOverlay.startBtn.disabled = true;
  uploadOverlay.slots.forEach((slot) => resetUploadSlot(slot));

  uploadOverlay.startBtn.onclick = () => {
    const photos = {
      slot1: uploadOverlay.slots[0].dataUrl,
      slot2: uploadOverlay.slots[1].dataUrl,
    };
    selectedPhotos = photos;
    savePendantPhotos(pendantKey, photos);
    uploadOverlay.root.classList.remove("is-open");
    uploadOverlay.root.setAttribute("aria-hidden", "true");
    // Photos are done — next comes the letter, THEN the scene.
    showLetterOverlay(pendantKey);
  };
}

// ── Letter Writing Step ──────────────────────────────────────────────────────
function showLetterOverlay(pendantKey) {
  letterOverlay.root.classList.add("is-open");
  letterOverlay.root.setAttribute("aria-hidden", "false");
  letterOverlay.textarea.value = loadLetterText(pendantKey);
  letterOverlay.confirmBtn.disabled = letterOverlay.textarea.value.trim().length === 0;

  letterOverlay.confirmBtn.onclick = () => {
    letterText = letterOverlay.textarea.value.trim();
    saveLetterText(pendantKey, letterText);

    letterOverlay.root.classList.remove("is-open");
    letterOverlay.root.setAttribute("aria-hidden", "true");

    readyToActivate = true;
    if (glbReady) activatePendant(pendantKey);
  };
}

function saveLetterText(pendantKey, text) {
  try {
    const all = JSON.parse(localStorage.getItem(LETTER_STORAGE_KEY) || "{}");
    all[pendantKey] = text;
    localStorage.setItem(LETTER_STORAGE_KEY, JSON.stringify(all));
  } catch (err) {
    console.warn("[Viewer] Failed to save letter text:", err);
  }
}

function loadLetterText(pendantKey) {
  try {
    const all = JSON.parse(localStorage.getItem(LETTER_STORAGE_KEY) || "{}");
    return all[pendantKey] || "";
  } catch {
    return "";
  }
}

function resetUploadSlot(slot) {
  slot.dataUrl = null;
  slot.input.value = "";
  slot.preview.removeAttribute("src");
  slot.frame.classList.remove("has-image", "is-loading");
}

function updateUploadReadyState() {
  uploadOverlay.startBtn.disabled = uploadOverlay.slots.some(slot => !slot.dataUrl);
}

function ensurePublishedMusicConsent() {
  if (!musicConsentOverlay) {
    musicConsentOverlay = buildMusicConsentOverlay();
  }
  // Pages without a valid YouTube link have no sound card to dismiss, so they
  // may begin normally once their pendant data is ready.
  if (!musicConsentOverlay) allowSceneMotion();
}

function applyPublishedPageData(page) {
  const record = page && typeof page === "object" ? page : {};
  const photos = Array.isArray(record.photos) ? record.photos : [];
  const slot1 = String(record.slot1 || photos[0] || "");
  const slot2 = String(record.slot2 || photos[1] || "");
  const pendantKey = normalizePendantKey(record.locketPendant);
  const payloadKey = [
    String(record.pageId || ""),
    pendantKey,
    slot1,
    slot2,
    String(record.locketMessage || record.message || ""),
  ].join("|");
  const isDuplicatePayload = payloadKey === appliedPublishedPayloadKey;

  publishedPageData = record;
  window.__LOCKET_PAGE_DATA__ = record;
  selectedPendant = pendantKey;
  selectedPhotos = { slot1, slot2 };
  letterText = String(record.locketMessage || record.message || "").trim();
  readyToActivate = Boolean(slot1 && slot2 && letterText);

  if (selectOverlay) {
    selectOverlay.classList.add("hidden");
    selectOverlay.setAttribute("aria-hidden", "true");
  }
  [uploadOverlay.root, letterOverlay.root].forEach((overlay) => {
    if (!overlay) return;
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
  });

  ensurePublishedMusicConsent();
  if (glbReady && readyToActivate && !isDuplicatePayload) {
    activatePendant(selectedPendant);
  }
  appliedPublishedPayloadKey = payloadKey;
}

window.addEventListener("message", (event) => {
  const data = event && event.data && typeof event.data === "object" ? event.data : null;
  if (!data || data.type !== "l4u:locket-page-data") return;
  if (event.origin !== window.location.origin && event.origin !== "null") return;
  applyPublishedPageData(data);
});

if (window.parent !== window) {
  postToParent({ type: "l4u:locket-ready" });
}

function activatePendant(pendantKey) {
  const config = PENDANT_CONFIG[pendantKey];
  if (!config || !rootScene) return;

  const version = ++activationVersion;

  // Show ONLY the chosen pendant + its door + its frame. This is deliberately
  // reset on every real activation so a late/stale payload cannot leave the
  // selected pendant hidden behind another model.
  const base = rootScene.getObjectByName(config.base);
  const door = rootScene.getObjectByName(config.door);

  // Find the matching frame (frame/frame2/frame3 each belongs to a base set)
  // frame → baseclock, frame2 → baseheart, frame3 → basemetal
  ALL_BASES.forEach((name) => {
    const branch = rootScene.getObjectByName(name);
    const isSelectedBranch = name === config.base;
    setPendantBranchVisibility(branch, isSelectedBranch);
    setPendantBaseShellVisibility(
      branch,
      isSelectedBranch && pendantKey === "baseclock",
    );
  });

  if (!base) {
    console.warn(`[Viewer] Pendant base "${config.base}" not found in GLB.`);
    return;
  }

  // The asset's own camera is authored to face the pendant. Do not replace or
  // reframe its initial POV; Camera.1Action continues from that same view when
  // the visitor opens the locket.
  resize();

  activePendantBase = base;
  activePendantKey = pendantKey;
  pendantOpen = false;
  pendantTransitioning = false;
  motionActivationVersion = 0;

  // Play background/design animations — but NOT the door/camera open clips.
  // Those are reserved for the Open button sequence only.
  if (sceneMotionAllowed && mixer && glbAnimations.length > 0) {
    glbAnimations.filter((clip) => !PENDANT_OPEN_CLIP_NAMES.has(clip.name)).forEach((clip) => {
      if (isOpenClip(clip.name, pendantKey)) return; // skip — will play on Open button click
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopOnce);
      action.clampWhenFinished = true;
      action.reset().play();
    });
    console.log(`[Viewer] Started animations! (door/camera clips held for Open button)`);
  }

  // Start physics only after the sound choice is dismissed on published pages.
  if (sceneMotionAllowed) {
    setupPhysics(base);
    motionActivationVersion = version;
  }

  // Initialize picture frame click-to-upload for this pendant's frame
  if (pictureFrame) pictureFrame.dispose();
  pictureFrame = initPictureFrame({
    gltfScene: rootScene,
    camera: activeCamera,
    canvas,
    pendantKey,
    photos: selectedPhotos,
  });
  finishLocketActivation(version, pictureFrame);
  startActivatedSceneMotion();
}

// ── Physics ────────────────────────────────────────────────────────────────────
function setupPhysics(base) {
  const rope = rootScene.getObjectByName("ROPE");

  if (!base || !rope) {
    console.warn("[Viewer] Physics skipped — missing base or ROPE node.", { base, rope });
    return;
  }

  if (physicsSystem) physicsSystem.dispose(); // cleanup pointer/gyro listeners too

  physicsSystem = new PhysicsSystem(
    canvas,
    activeCamera,
    fixedCameraControls,
    visibleRope,
    clock,
  );
  physicsSystem.setup(base, rope, base, rootScene);
  console.log(`[Viewer] Physics started for "${base.name}"`);
}

// ── Camera ─────────────────────────────────────────────────────────────────────
function useBlenderCamera(gltf) {
  const embeddedCamera = gltf.cameras[0];
  if (!embeddedCamera) {
    if (rootScene) frameObject(rootScene);
    return;
  }
  embeddedCamera.updateWorldMatrix(true, false);

  // Always render through the camera included with the GLB. The fallback only
  // exists for a malformed model with no embedded camera at all.
  blenderCamera = embeddedCamera;
  activeCamera = blenderCamera;
  blenderCamera.near = embeddedCamera.near || 0.1;
  blenderCamera.far = embeddedCamera.far || 1000;
  blenderCamera.updateProjectionMatrix();
}

function useBlenderCameraForOpenSequence() {
  if (!blenderCamera) return;
  activeCamera = blenderCamera;
  activeCamera.updateWorldMatrix(true, false);
  if (physicsSystem) physicsSystem.camera = activeCamera;
  resize();
}

function frameObject(object) {
  object.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxSize = Math.max(size.x, size.y, size.z);
  const distance = maxSize / (2 * Math.tan(THREE.MathUtils.degToRad(activeCamera.fov / 2)));
  activeCamera.position.set(
    center.x + distance * 0.85,
    center.y + distance * 0.55,
    center.z + distance * 1.25,
  );
  activeCamera.near = Math.max(distance / 100, 0.01);
  activeCamera.far = distance * 100;
  activeCamera.lookAt(center);
  activeCamera.updateProjectionMatrix();
}

// ── Letter-group click detection ─────────────────────────────────────────────
// Once envelope/letter/open are revealed by the Open button, tapping any one
// of them pops up the paper with whatever the user wrote in the letter step.
const letterRaycaster = new THREE.Raycaster();
const letterPointer = new THREE.Vector2();
let canvasPointerStart = null;
let canvasPointerDragged = false;

canvas.addEventListener("pointerdown", (event) => {
  canvasPointerStart = { x: event.clientX, y: event.clientY };
  canvasPointerDragged = false;
});

canvas.addEventListener("pointermove", (event) => {
  if (!canvasPointerStart || canvasPointerDragged) return;
  canvasPointerDragged = Math.hypot(
    event.clientX - canvasPointerStart.x,
    event.clientY - canvasPointerStart.y,
  ) > 7;
});

canvas.addEventListener("pointercancel", () => {
  canvasPointerStart = null;
  canvasPointerDragged = false;
});

canvas.addEventListener("click", (event) => {
  if (!rootScene || canvasPointerDragged) return;

  const targets = ALL_LETTER_PARTS
    .map((name) => rootScene.getObjectByName(name))
    .filter((obj) => obj && obj.visible);

  const rect = canvas.getBoundingClientRect();
  letterPointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  letterPointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  letterRaycaster.setFromCamera(letterPointer, activeCamera);

  const letterHits = targets.length ? letterRaycaster.intersectObjects(targets, true) : [];
  if (letterHits.length > 0) {
    letterPaperOverlay.open({
      title: String(publishedPageData && publishedPageData.title || "A Little Keepsake"),
      date: String(publishedPageData && publishedPageData.date || ""),
      text: letterText || loadLetterText(selectedPendant),
      signature: String(publishedPageData && publishedPageData.signature || "")
    });
    return;
  }

  if (!pendantOpen || pendantTransitioning || !activePendantBase) return;
  const config = PENDANT_CONFIG[activePendantKey];
  const pendantTargets = [
    activePendantBase,
    config && rootScene.getObjectByName(config.door),
    ...(FRAME_MAP[activePendantKey] || []).map((name) => rootScene.getObjectByName(name)),
  ].filter(Boolean);
  const pendantHits = letterRaycaster.intersectObjects(pendantTargets, true)
    .filter((hit) => hit.object.visible && !/^rope/i.test(hit.object.name));
  if (pendantHits.length > 0) requestClosePendant();
});

canvas.addEventListener("pointermove", (event) => {
  if (!rootScene) return;

  const targets = HOVER_TARGET_PARTS
    .map((name) => rootScene.getObjectByName(name))
    .filter((obj) => obj && obj.visible);
  if (targets.length === 0) {
    if (hoveredLetterObj) hoveredLetterObj = null;
    if (canvas.style.cursor === "pointer") canvas.style.cursor = "";
    return;
  }

  const rect = canvas.getBoundingClientRect();
  letterPointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  letterPointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  letterRaycaster.setFromCamera(letterPointer, activeCamera);

  const hits = letterRaycaster.intersectObjects(targets, true);
  if (hits.length > 0) {
    hoveredLetterObj = hits[0].object;
    canvas.style.cursor = "pointer";
  } else {
    hoveredLetterObj = null;
    canvas.style.cursor = "";
  }
});

canvas.addEventListener("pointerleave", () => {
  hoveredLetterObj = null;
  canvas.style.cursor = "";
});

// ── Resize / Render loop ───────────────────────────────────────────────────────
function parseYouTubeVideoId(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";

  try {
    const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    const pathParts = parsed.pathname.split("/").filter(Boolean);
    let videoId = parsed.searchParams.get("v") || "";

    if (host === "youtu.be") {
      videoId = pathParts[0] || videoId;
    } else if (!videoId && ["embed", "shorts", "live", "v"].includes(pathParts[0])) {
      videoId = pathParts[1] || "";
    }

    return /^[A-Za-z0-9_-]{6,20}$/.test(videoId) ? videoId : "";
  } catch {
    return "";
  }
}

function getLocketYouTubeUrl() {
  const queryUrl = new URLSearchParams(window.location.search).get("youtube");
  const pageData = window.__LOCKET_PAGE_DATA__;
  return String(
    (pageData && pageData.youtubeUrl) ||
    document.body.dataset.youtubeUrl ||
    queryUrl ||
    "",
  ).trim();
}

function buildMusicConsentOverlay() {
  const sourceUrl = getLocketYouTubeUrl();
  const videoId = parseYouTubeVideoId(sourceUrl);
  if (!videoId) return null;

  const root = document.createElement("section");
  root.className = "locket-sound-consent is-open";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "locketSoundConsentTitle");
  root.innerHTML = `
    <div class="locket-sound-consent-card">
      <span class="locket-sound-consent-icon" aria-hidden="true">♪</span>
      <p class="locket-sound-consent-kicker">A little sound with your keepsake</p>
      <h2 id="locketSoundConsentTitle">This page has background music</h2>
      <p class="locket-sound-consent-copy">Would you like to play the YouTube soundtrack while you explore the locket?</p>
      <div class="locket-sound-consent-actions">
        <button type="button" class="locket-sound-consent-okay" data-locket-sound-okay>Okay, play music</button>
        <button type="button" class="locket-sound-consent-silent" data-locket-sound-silent>Continue silently</button>
      </div>
    </div>
  `;
  document.body.appendChild(root);

  let consentDismissing = false;
  const close = () => {
    if (consentDismissing) return;
    consentDismissing = true;
    root.querySelectorAll("button").forEach((button) => {
      button.disabled = true;
    });

    // Keep the warning fully opaque while physics moves the pendant away from
    // its authored center pose. Only fade the warning after two scene frames
    // have painted, so the static setup pose can never flicker through.
    allowSceneMotion();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.classList.remove("is-open");
        root.setAttribute("aria-hidden", "true");
      });
    });
  };

  root.querySelector("[data-locket-sound-silent]").addEventListener("click", close);
  root.querySelector("[data-locket-sound-okay]").addEventListener("click", () => {
    const iframe = document.createElement("iframe");
    iframe.className = "locket-background-music";
    iframe.title = "Locket background music";
    iframe.allow = "autoplay; encrypted-media";
    iframe.setAttribute("aria-hidden", "true");
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&loop=1&playlist=${encodeURIComponent(videoId)}&controls=0&rel=0&playsinline=1`;
    document.body.appendChild(iframe);
    close();
  });

  return { root, videoId };
}

function buildUploadOverlay() {
  const root = document.createElement("section");
  root.id = "photo-upload-step";
  root.className = "photo-upload-step";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = `
    <div class="photo-upload-inner">
      <div class="photo-upload-heading">
        <h2>Add your photos</h2>
        <p>Choose two pictures for the pendant frame.</p>
      </div>
      <div class="photo-upload-grid">
        ${[1, 2].map(index => `
          <label class="photo-upload-frame" data-slot="${index}">
            <input type="file" accept="image/*" hidden />
            <img alt="" />
            <span>Upload ${index}</span>
          </label>
        `).join("")}
      </div>
      <button type="button" class="photo-upload-start" disabled>Start</button>
    </div>
  `;
  document.body.appendChild(root);

  const slots = [...root.querySelectorAll(".photo-upload-frame")].map((frame) => {
    const input = frame.querySelector("input");
    const preview = frame.querySelector("img");
    const slot = { frame, input, preview, dataUrl: null };

    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      // Reset input so the same file can be re-selected after cancel
      input.value = '';

      // Open the cropper modal — user adjusts the photo against the
      // frame shape overlay, then confirms (or cancels).
      // pendantKey is captured via closure from showUploadOverlay().
      const cropped = await openCropper(file, selectedPendant || 'baseclock');
      if (!cropped) return; // user cancelled — no change

      frame.classList.add("is-loading");
      try {
        // Compress the already-cropped result to keep storage size small
        const dataUrl = await compressDataUrl(cropped);
        slot.dataUrl = dataUrl;
        preview.src = dataUrl;
        frame.classList.add("has-image");
      } catch (err) {
        console.error("[Viewer] Photo upload failed:", err);
      } finally {
        frame.classList.remove("is-loading");
        updateUploadReadyState();
      }
    });

    return slot;
  });

  return {
    root,
    slots,
    startBtn: root.querySelector(".photo-upload-start"),
  };
}

function buildLetterOverlay() {
  const root = document.createElement("section");
  root.id = "letter-write-step";
  root.className = "letter-write-step";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = `
    <div class="letter-write-inner">
      <div class="letter-write-heading">
        <h2>Write your letter</h2>
        <p>This note gets tucked inside the pendant with your photos.</p>
      </div>
      <textarea class="letter-write-textarea" maxlength="600" placeholder="Dear..."></textarea>
      <button type="button" class="letter-write-confirm" disabled>Continue</button>
    </div>
  `;
  document.body.appendChild(root);

  const textarea = root.querySelector(".letter-write-textarea");
  const confirmBtn = root.querySelector(".letter-write-confirm");

  textarea.addEventListener("input", () => {
    confirmBtn.disabled = textarea.value.trim().length === 0;
  });

  return { root, textarea, confirmBtn };
}

function buildLetterPaperOverlay() {
  const root = document.createElement("section");
  root.id = "letter-paper-overlay";
  root.className = "letter-paper-overlay";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = `
    <div class="letter-paper-backdrop"></div>
    <div class="letter-paper">
      <button type="button" class="letter-paper-close" aria-label="Close letter">&times;</button>
      <div class="letter-paper-heading">
        <h2 class="letter-paper-title"></h2>
        <p class="letter-paper-date"></p>
      </div>
      <p class="letter-paper-greeting">Dear,</p>
      <p class="letter-paper-text" aria-live="polite"></p>
      <button type="button" class="letter-paper-skip" data-letter-skip>Skip typing</button>
    </div>
  `;
  document.body.appendChild(root);

  const backdrop = root.querySelector(".letter-paper-backdrop");
  const closeBtn = root.querySelector(".letter-paper-close");
  const titleEl = root.querySelector(".letter-paper-title");
  const dateEl = root.querySelector(".letter-paper-date");
  const textEl = root.querySelector(".letter-paper-text");
  const skipBtn = root.querySelector("[data-letter-skip]");
  let typingTimer = 0;
  let revealTimer = 0;
  let fullText = "";

  const finishTyping = () => {
    if (typingTimer) window.clearInterval(typingTimer);
    typingTimer = 0;
    textEl.textContent = fullText;
    skipBtn.hidden = true;
  };

  const close = () => {
    if (revealTimer) window.clearTimeout(revealTimer);
    revealTimer = 0;
    if (typingTimer) window.clearInterval(typingTimer);
    typingTimer = 0;
    letterPaperIsOpen = false;
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
  };
  backdrop.addEventListener("click", close);
  closeBtn.addEventListener("click", close);
  skipBtn.addEventListener("click", finishTyping);

  return { root, textEl, open: showLetterPaperContent, close };

  function formatLetterDate(value) {
    const rawDate = String(value || "").trim();
    if (!rawDate) return "";

    // Date-only values are parsed at noon to avoid the local timezone moving
    // a saved YYYY-MM-DD date backward by one day.
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? new Date(`${rawDate}T12:00:00`)
      : new Date(rawDate);
    if (Number.isNaN(parsed.getTime())) return rawDate;

    return new Intl.DateTimeFormat(undefined, {
      day: "numeric",
      month: "long",
      year: "numeric"
    }).format(parsed);
  }

  function showLetterPaperContent(content) {
    const record = content && typeof content === "object" ? content : { text: content };
    const title = String(record.title || "A Little Keepsake").trim();
    const date = String(record.date || "").trim();
    fullText = String(record.text || "").trim() || "No letter was written for this pendant yet.";
    titleEl.textContent = title;
    dateEl.textContent = date ? `Written on ${formatLetterDate(date)}` : "";
    dateEl.hidden = !date;
    textEl.textContent = "";
    skipBtn.hidden = false;

    if (revealTimer) window.clearTimeout(revealTimer);
    if (typingTimer) window.clearInterval(typingTimer);
    revealTimer = 0;
    typingTimer = 0;

    // Let the physical paper visibly lift out of the pendant first. The
    // modal and its typing animation begin only after this short hand-off.
    letterPaperIsOpen = true;
    revealTimer = window.setTimeout(() => {
      revealTimer = 0;
      root.classList.add("is-open");
      root.setAttribute("aria-hidden", "false");

      let characterIndex = 0;
      typingTimer = window.setInterval(() => {
        characterIndex += 1;
        textEl.textContent = fullText.slice(0, characterIndex);
        if (characterIndex >= fullText.length) finishTyping();
      }, 42);
    }, LETTER_MODAL_REVEAL_DELAY_MS);
  }
}

function resize() {
  const bounds = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(bounds.width || window.innerWidth));
  const h = Math.max(1, Math.round(bounds.height || window.innerHeight));
  renderer.setPixelRatio(getAdaptivePixelRatio());
  activeCamera.aspect = w / h;
  activeCamera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
window.visualViewport?.addEventListener('resize', resize);
resize();

function animate() {
  const delta = clock.getDelta();
  if (sceneMotionAllowed) {
  floatClock += delta;

  // Up-down float
  floatState.forEach((state) => {
    state.obj.position.y = state.baseY +
      Math.sin(floatClock * state.speed + state.phase) * state.amplitude;
  });

  // Left-right sway (alternating phase so they don't all go the same direction)
  swayState.forEach((state) => {
    state.obj.position.x = state.baseX +
      Math.sin(floatClock * state.speed + state.phase) * state.amplitude;
  });

  // Envelope/letter/open — one shared sine wave so all three move as a
  // single unit, plus a gentle scale-up on whichever one is hovered.
  if (letterFloatGroup.length > 0) {
    const offset = Math.sin(floatClock * LETTER_FLOAT_SPEED) * LETTER_FLOAT_AMPLITUDE;
    const targetTravel = letterPaperIsOpen ? LETTER_MODAL_TRAVEL : 0;
    // Keep the deliberate lift timing, but return the paper to its envelope
    // twice as quickly after the modal closes.
    const travelResponse = letterPaperIsOpen
      ? LETTER_MODAL_LIFT_RESPONSE
      : LETTER_MODAL_RETURN_RESPONSE;
    letterPaperTravel += (targetTravel - letterPaperTravel) * Math.min(1, delta * travelResponse);
    letterFloatGroup.forEach(({ obj, baseY, baseScale }) => {
      // Lift the physical letter out of the scene while its HTML paper is
      // open. On close, the same eased value brings it back down from above.
      obj.position.y = baseY + offset + letterPaperTravel;
      const mult = hoveredLetterObj === obj ? LETTER_HOVER_SCALE : 1;
      obj.scale.lerp(baseScale.clone().multiplyScalar(mult), 0.25);
    });
  }

  if (mixer) mixer.update(delta);
  if (physicsSystem) physicsSystem.update(delta);
  }
  renderer.render(scene, activeCamera);
  requestAnimationFrame(animate);
}

animate();
