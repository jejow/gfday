import { wait } from "./lifecycle.js?v=modular-105";
import {
  ASSETS,
  getOpeningFrameSource,
  releaseOpeningFrameAssets,
} from "./preloader.js?v=modular-105";
import { createOpeningSequencePlayer } from "./animation.js?v=modular-105";

const SCENE_ONE_DIALOGUE_DELAY_MS = 450;
const LIBRARY_BLEND_DURATION_MS = 2800;

export function createSceneController({
  lifecycle,
  audio,
  effects,
  onPrepareHome,
  onHomePrepared,
  onHomeMemoryReleased,
  onEnterHome,
  onPrepareLibrary,
  onEnterLibrary,
  onShowFinalGift,
}) {
  const scope = lifecycle.child("scene");
  const startButton = document.getElementById("btn-start");
  const openingImage = document.getElementById("opening-bg-animation");
  const prolog = document.getElementById("prolog-screen");
  const scene0 = document.getElementById("scene-0");
  const scene1 = document.getElementById("scene-1");
  const scene2 = document.getElementById("scene-2");
  const transition = document.getElementById("transition-overlay");
  const libraryBlendPapers = document.getElementById("library-blend-papers");
  const restriction = document.getElementById("restriction-overlay");
  const mobileMessage = document.getElementById("restriction-mobile-msg");
  const fullscreenMessage = document.getElementById(
    "restriction-fullscreen-msg",
  );
  const fullscreenButton = document.getElementById("btn-fullscreen");
  const fullscreenError = document.getElementById("fullscreen-error");
  const openingPlayer = createOpeningSequencePlayer({
    lifecycle: scope,
    canvas: openingImage,
    frames: ASSETS.openingFrames,
    fps: 11,
    decodeAhead: 24,
    maxLoops: Number.POSITIVE_INFINITY,
    cacheAllFrames: true,
    preSizedFrames: true,
    resolveFrameSource: (_index, url) => getOpeningFrameSource(url),
    onFirstFrameDrawn: () => {
      scene0?.classList.add("opening-canvas-ready");
    },
  });
  let transitionStarted = false;
  let libraryTransitionStarted = false;
  let endingStarted = false;
  let homePreparationPromise = null;

  function setTransitionPhase(phase) {
    if (document.body) document.body.dataset.transitionPhase = phase;
  }

  function toggleOpening(play, options = undefined) {
    if (!openingImage) return Promise.resolve();
    if (play) {
      openingPlayer.start();
      return Promise.resolve();
    }
    const releasePromise = openingPlayer.stop(options);
    if (options?.release === false) return releasePromise;
    return Promise.resolve(releasePromise).then(() => {
      releaseOpeningFrameAssets();
    });
  }

  function prepare(onProgress, { signal = null } = {}) {
    return openingPlayer.prepare({ onProgress, signal });
  }

  function prepareHomeComposite({ signal = null } = {}) {
    if (!scene1) return Promise.resolve();
    if (signal?.aborted) return Promise.resolve();
    scene1.classList.add("scene-prewarm");
    return new Promise((resolve) => {
      let settled = false;
      let firstFrame = null;
      let secondFrame = null;
      const finish = () => {
        if (settled) return;
        settled = true;
        scope.cancelAnimationFrame(firstFrame);
        scope.cancelAnimationFrame(secondFrame);
        signal?.removeEventListener("abort", finish);
        resolve();
      };
      signal?.addEventListener("abort", finish, { once: true });
      // Dua paint boundary memberi Chromium kesempatan mendekode, meraster,
      // dan mengunggah layer kamar saat loading masih menutup layar.
      firstFrame = scope.animationFrame(() => {
        if (signal?.aborted) return finish();
        secondFrame = scope.animationFrame(() => {
          if (signal?.aborted) return finish();
          scene1.dataset.compositePrepared = "true";
          finish();
        });
      });
    });
  }

  function prepareHome() {
    if (!homePreparationPromise) {
      homePreparationPromise = Promise.resolve()
        .then(() => onPrepareHome?.())
        .catch((error) => {
          console.warn("Animasi Mica gagal disiapkan:", error);
        });
      void homePreparationPromise.then(() => onHomePrepared?.());
    }
    return homePreparationPromise;
  }

  async function playPrologText() {
    const texts = Array.from({ length: 5 }, (_, index) =>
      document.getElementById(`prolog-text-${index + 1}`),
    );
    await wait(scope, 1000);
    for (const element of texts) {
      element?.classList.add("visible");
      await wait(scope, 3000);
      element?.classList.remove("visible");
      await wait(scope, 800);
    }
  }

  async function startProlog() {
    if (scope.disposed) return;
    setTransitionPhase("prolog");
    if (prolog) {
      prolog.style.display = "flex";
      prolog.classList.remove("prolog-hidden");
      prolog.classList.add("prolog-active");
    }
    audio.startSleepTransition();
    void prepareHome();
    await playPrologText();
    audio.stopSleepTransition(1800);
    void audio.playScene0(2600);
    prolog?.classList.add("prolog-hidden");
    prolog?.classList.remove("prolog-active");
    scope.timeout(() => {
      if (prolog) prolog.style.display = "none";
    }, 1500);
    if (transitionStarted) return;
    effects.initAmbient();
    toggleOpening(true);
    setTransitionPhase("opening");
  }

  function startTransition() {
    if (transitionStarted) return;
    transitionStarted = true;
    setTransitionPhase("freeze-opening");
    // Bekukan frame JPG yang sedang terlihat sebelum scene 1 mulai diraster.
    // Canvas tetap menampilkan frame terakhir, tetapi rAF dan decode opening
    // tidak lagi berebut waktu dengan transisi.
    openingPlayer.freeze();
    const homePreparation = prepareHome();
    let openingRelease = Promise.resolve();
    void audio.fadeOutScene0(1500);
    void audio.unlock();
    audio.playWindTransition();
    effects.startTransitionStorm();

    if (startButton) {
      startButton.disabled = true;
      startButton.style.pointerEvents = "none";
      startButton.style.opacity = "0.5";
    }

    const card = document.querySelector(".opening-card");
    if (card) {
      card.style.transition = "opacity .5s ease-in-out, transform .5s ease-in-out";
      card.style.opacity = "0";
      card.style.transform = "translateY(-20px)";
    }
    transition?.classList.add("active");

    // Setelah watercolor wash sempat ter-paint, piksel frame terakhir tetap
    // aman di canvas. Lepas 110 ImageBitmap dan Blob opening satu per satu
    // sebelum kamar diaktifkan agar scene 1 tidak masuk dengan pressure
    // sekitar 400 MiB dari sequence yang sudah tidak bergerak.
    scope.animationFrame(() => {
      scope.animationFrame(() => {
        setTransitionPhase("release-opening");
        openingRelease = Promise.all([
          releaseOpeningFrameAssets({
            gradual: true,
            batchSize: 4,
          }),
          openingPlayer.releaseFrozenFrames({
            gradual: true,
            batchSize: 4,
          }),
        ]);
      });
    });

    scope.timeout(() => {
      scene0?.classList.remove("active");
      scene1?.classList.add("active");
      setTransitionPhase("activate-home");
    }, 600);

    // Beri browser dua-tiga frame untuk meraster kamar di balik watercolor
    // wash sebelum overlay mulai memudar.
    scope.timeout(() => {
      transition?.classList.remove("active");
      setTransitionPhase("reveal-home");
    }, 800);

    scope.timeout(() => {
      const sceneLoadingStatus = document.getElementById(
        "scene-loading-status",
      );
      sceneLoadingStatus?.classList.remove("scene-loading-status-hidden");
    }, 700);

    scope.timeout(() => {
      effects.stopTransitionStorm();
      scene0?.classList.add("hidden");
      scene1?.classList.remove("scene-prewarm");
      scene1?.classList.add("scene-transition-complete");
      setTransitionPhase("home-composite");
    }, 1800);

    scope.timeout(() => {
      effects.stopOpeningAmbient();
      void toggleOpening(false, { release: false });
    }, 1950);

    scope.timeout(() => {
      void audio.fadeInScene1(3200);
    }, 2050);

    scope.timeout(() => {
      document.getElementById("home-bg-furnished")?.classList.add("visible");
    }, 2150);

    scope.timeout(() => {
      document.getElementById("home-window-rays")?.classList.add("visible");
    }, 2250);

    scope.timeout(() => {
      document.getElementById("home-fireplace-glow")?.classList.add("visible");
      effects.spawnGoldSparkles();
    }, 2350);

    scope.timeout(async () => {
      const sceneLoadingStatus = document.getElementById(
        "scene-loading-status",
      );
      await Promise.all([homePreparation, openingRelease]);
      try {
        await onHomeMemoryReleased?.();
      } catch (error) {
        console.warn("Aset interaksi kamar gagal dipanaskan ulang:", error);
      }
      setTransitionPhase("home-ready");
      sceneLoadingStatus?.classList.add("scene-loading-status-hidden");
      await wait(scope, SCENE_ONE_DIALOGUE_DELAY_MS);
      setTransitionPhase("puzzle");
      void onEnterHome?.();
    }, 2800);
  }

  function setFullscreenError(message = "") {
    if (!fullscreenError) return;
    fullscreenError.textContent = message;
    fullscreenError.classList.toggle("fullscreen-error-hidden", !message);
  }

  function isFullscreen() {
    return Boolean(
      document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement,
    );
  }

  function checkRestrictions() {
    if (!restriction) return;
    const mobile =
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        navigator.userAgent,
      ) ||
      (window.innerWidth < 1024 &&
        ("ontouchstart" in window || navigator.maxTouchPoints > 0));

    mobileMessage?.classList.toggle("restriction-msg-hidden", !mobile);
    fullscreenMessage?.classList.toggle(
      "restriction-msg-hidden",
      mobile || isFullscreen(),
    );
    restriction.classList.toggle(
      "restriction-active",
      mobile || !isFullscreen(),
    );
    if (isFullscreen()) setFullscreenError();
  }

  async function requestFullscreen() {
    setFullscreenError();
    void audio.unlock();
    const root = document.documentElement;
    const request =
      root.requestFullscreen ||
      root.webkitRequestFullscreen ||
      root.mozRequestFullScreen ||
      root.msRequestFullscreen;
    if (!request) {
      setFullscreenError(
        "Browser ini belum bisa membuka layar penuh. Coba lewat Chrome, Edge, atau Firefox versi terbaru.",
      );
      return;
    }

    fullscreenButton.disabled = true;
    fullscreenButton.setAttribute("aria-busy", "true");
    try {
      await Promise.resolve(request.call(root));
      checkRestrictions();
    } catch (error) {
      setFullscreenError(
        "Layar penuh belum aktif. Izinkan permintaannya, lalu coba sekali lagi.",
      );
    } finally {
      fullscreenButton.disabled = false;
      fullscreenButton.removeAttribute("aria-busy");
    }
  }

  async function enterLibrary({
    waitForPreparation = true,
    prepareLibrary = true,
    holdTransition = false,
  } = {}) {
    if (libraryTransitionStarted || endingStarted || scope.disposed) return;
    libraryTransitionStarted = true;
    setTransitionPhase("library-blend-preparing");
    const libraryPreparation = prepareLibrary
      ? Promise.resolve()
          .then(() => onPrepareLibrary?.())
          .catch((error) => {
            console.warn("Perpustakaan Awan gagal dipanaskan:", error);
          })
      : Promise.resolve();

    const blendStartedAt = performance.now();
    effects.stopFireplaceSparks();
    document.getElementById("home-fireplace-glow")?.classList.remove("visible");
    void audio.fadeOutScene1(2400);
    audio.playWindTransition(LIBRARY_BLEND_DURATION_MS);
    setTransitionPhase("library-paper-blend");
    libraryBlendPapers?.classList.add("active");
    effects.startLibraryPaperTransition(LIBRARY_BLEND_DURATION_MS);
    scene1?.classList.add("library-scene-blend-out");
    scene1?.setAttribute("aria-hidden", "true");
    if (scene1) scene1.inert = true;
    scene2?.classList.remove("hidden");
    scene2?.classList.add("active", "library-scene-blend-in");
    scene2?.setAttribute("aria-hidden", "false");
    if (scene2) scene2.inert = false;
    if (holdTransition) return;
    if (waitForPreparation) await libraryPreparation;
    if (scope.disposed) return;
    const remainingBlendTime = Math.max(
      0,
      LIBRARY_BLEND_DURATION_MS - (performance.now() - blendStartedAt),
    );
    await wait(scope, remainingBlendTime);
    if (scope.disposed) return;
    scene1?.classList.remove("active");
    scene1?.classList.add("hidden");
    scene1?.classList.remove("library-scene-blend-out");
    scene2?.classList.remove("library-scene-blend-in");
    libraryBlendPapers?.classList.remove("active");
    effects.stopLibraryPaperTransition();
    void audio.fadeInScene1(2400);

    setTransitionPhase("library-arrival");
    await Promise.resolve(onEnterLibrary?.());
    if (!scope.disposed && !endingStarted) {
      setTransitionPhase("library-puzzle");
    }
  }

  async function showEnding({ fromLibraryPassage = false } = {}) {
    if (endingStarted) return;
    endingStarted = true;
    setTransitionPhase("ending-transition");
    audio.playEndingThreshold();
    void audio.fadeOutScene1(1500);
    void audio.playEndingTheme(2200);
    effects.stopFireplaceSparks();
    document.getElementById("home-fireplace-glow")?.classList.remove("visible");
    transition.style.background = fromLibraryPassage
      ? "radial-gradient(circle at 50% 46%, #2a1a10 0%, #160e09 48%, #0c0806 100%)"
      : "#ffffff";
    transition.classList.add("active");

    await wait(scope, fromLibraryPassage ? 650 : 1000);
    scene1?.classList.remove("active");
    scene1?.classList.add("hidden");
    scene1?.setAttribute("aria-hidden", "true");
    if (scene1) scene1.inert = true;
    scene2?.classList.remove("active");
    scene2?.classList.add("hidden");
    scene2?.setAttribute("aria-hidden", "true");
    if (scene2) scene2.inert = true;
    setTransitionPhase("final-gift-message");
    await Promise.resolve(onShowFinalGift?.());
    await wait(scope, 900);
    transition.classList.remove("active");
    transition.style.background = "";
  }

  function init() {
    if (scene2) scene2.inert = true;
    scope.listen(startButton, "click", startTransition);
    scope.listen(fullscreenButton, "click", requestFullscreen);
    for (const eventName of [
      "fullscreenchange",
      "webkitfullscreenchange",
      "mozfullscreenchange",
      "MSFullscreenChange",
    ]) {
      scope.listen(document, eventName, checkRestrictions);
    }
    scope.listen(window, "resize", checkRestrictions);
    checkRestrictions();
  }

  function dispose() {
    libraryBlendPapers?.classList.remove("active");
    openingPlayer.dispose();
    releaseOpeningFrameAssets();
    effects.stopOpeningAmbient();
    effects.stopTransitionStorm();
    scope.dispose();
  }

  return {
    init,
    prepare,
    prepareHomeComposite,
    startProlog,
    startTransition,
    enterLibrary,
    showEnding,
    dispose,
  };
}
