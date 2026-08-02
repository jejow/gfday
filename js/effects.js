const LEAF_COUNT = 10;
const MAX_AMBIENT_LEAVES = 7;
const LEAF_SPAWN_DELAY_MIN = 2200;
const LEAF_SPAWN_DELAY_MAX = 3600;

function cubicBezierProgress(x1, y1, x2, y2, progress) {
  const target = Math.min(1, Math.max(0, progress));
  const sample = (first, second, value) => {
    const inverse = 1 - value;
    return (
      3 * inverse * inverse * value * first +
      3 * inverse * value * value * second +
      value * value * value
    );
  };
  let lower = 0;
  let upper = 1;
  let parameter = target;
  for (let iteration = 0; iteration < 12; iteration++) {
    const sampledX = sample(x1, x2, parameter);
    if (Math.abs(sampledX - target) < 0.0001) break;
    if (sampledX < target) lower = parameter;
    else upper = parameter;
    parameter = (lower + upper) / 2;
  }
  return sample(y1, y2, parameter);
}

export function createEffectsController({ lifecycle }) {
  const scope = lifecycle.child("effects");
  const masks = new WeakMap();
  const idleCallbacks = new Set();
  const transientNodes = new Set();
  const openingAmbientNodes = new Set();
  const envelopeAnimations = new Set();
  const preparationCancels = new Set();
  const nodeCleanups = new Map();
  const removalTimeouts = new Map();
  let leafSpawnTimeout = null;
  let fireplaceInterval = null;
  let transitionInterval = null;
  let libraryPaperAnimation = null;
  let ambientInitialized = false;

  function createSeededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function cubicPoint(start, first, second, end, progress) {
    const inverse = 1 - progress;
    return (
      inverse * inverse * inverse * start +
      3 * inverse * inverse * progress * first +
      3 * inverse * progress * progress * second +
      progress * progress * progress * end
    );
  }

  function cubicDerivative(start, first, second, end, progress) {
    const inverse = 1 - progress;
    return (
      3 * inverse * inverse * (first - start) +
      6 * inverse * progress * (second - first) +
      3 * progress * progress * (end - second)
    );
  }

  function windTravelProgress(progress) {
    const target = Math.min(1, Math.max(0, progress));
    // Smoothstep menjaga hembusan tetap cepat di tengah, tetapi masuk dan
    // keluarnya kertas terasa ringan tanpa hentakan mekanis.
    return target * target * (3 - 2 * target);
  }

  function stopLibraryPaperTransition() {
    const animation = libraryPaperAnimation;
    libraryPaperAnimation = null;
    if (!animation) return;
    scope.cancelAnimationFrame(animation.frameId);
    animation.removeResize?.();
    animation.context.clearRect(
      0,
      0,
      animation.canvas.width,
      animation.canvas.height,
    );
    animation.canvas.classList.remove("active");
  }

  function startLibraryPaperTransition(durationMs = 3600) {
    stopLibraryPaperTransition();
    const canvas = document.getElementById("library-paper-wind-canvas");
    const sourceImages = [
      ...document.querySelectorAll("#library-blend-papers .library-blend-paper"),
    ].filter((image) => image.complete && image.naturalWidth > 0);
    const context = canvas?.getContext("2d", {
      alpha: true,
      desynchronized: true,
    });
    if (!canvas || !context || sourceImages.length === 0) return false;

    const random = createSeededRandom(0x4d494341);
    const particles = sourceImages
      .map((image, index) => {
        const distant = index < 6;
        const foreground = index >= 16;
        const lane =
          ((index * 7) % sourceImages.length) /
          Math.max(1, sourceImages.length - 1);
        const depth = distant
          ? 0.08 + random() * 0.25
          : foreground
            ? 0.78 + random() * 0.22
            : 0.34 + random() * 0.44;
        const delayRatio = foreground
          ? 0.08 + (index - 16) * 0.032 + random() * 0.018
          : distant
            ? 0.01 + (index % 3) * 0.022 +
              Math.floor(index / 3) * 0.014 + random() * 0.012
            : 0.03 + ((index - 6) % 5) * 0.026 +
              Math.floor((index - 6) / 5) * 0.018 + random() * 0.014;
        const endRatio = 0.84 + random() * 0.14;
        const delay = durationMs * delayRatio;
        const laneJitter = (random() - 0.5) * 0.07;
        const startX = -0.18 - random() * 0.08;
        const startY = Math.max(
          0.06,
          Math.min(0.94, 0.08 + lane * 0.84 + laneJitter),
        );
        const endY = Math.max(
          0.06,
          Math.min(0.94, startY + (random() - 0.5) * 0.16),
        );
        const curveBias = (random() - 0.5) * 0.19;
        return {
          image,
          index,
          delay,
          flightDuration: Math.max(
            durationMs * 0.5,
            durationMs * endRatio - delay,
          ),
          sizeRatio: foreground
            ? 0.13 + random() * 0.05
            : distant
              ? 0.045 + random() * 0.025
              : 0.075 + random() * 0.045,
          startX,
          startY,
          controlOneX: 0.18 + random() * 0.16,
          controlOneY: startY + curveBias,
          controlTwoX: 0.58 + random() * 0.17,
          controlTwoY:
            endY - curveBias * 0.55 + (random() - 0.5) * 0.05,
          endX: 1.12 + random() * 0.12,
          endY,
          swayAmplitude: 0.008 + random() * (foreground ? 0.009 : 0.014),
          flutterFrequency: 0.86 + random() * 0.64,
          flutterPhase: random() * Math.PI * 2,
          secondaryPhase: random() * Math.PI * 2,
          rotationBase: (random() - 0.5) * 0.7,
          rotationFlutter: 0.07 + random() * 0.08,
          facingFrequency: 0.6 + random() * 0.35,
          facingPhase: random() * Math.PI * 2,
          depth,
        };
      })
      .sort((first, second) => first.depth - second.depth);

    const animation = {
      canvas,
      context,
      frameId: null,
      removeResize: null,
      startedAt: null,
      width: 0,
      height: 0,
      dpr: 1,
    };

    const resize = () => {
      // Kertas bergerak cepat dan lembut; DPR 1 menjaga detailnya tetap utuh
      // sambil memangkas bandwidth canvas selama pergantian scene.
      animation.dpr = 1;
      animation.width = Math.max(1, window.innerWidth);
      animation.height = Math.max(1, window.innerHeight);
      canvas.width = Math.round(animation.width * animation.dpr);
      canvas.height = Math.round(animation.height * animation.dpr);
      canvas.style.width = `${animation.width}px`;
      canvas.style.height = `${animation.height}px`;
      context.setTransform(
        animation.dpr,
        0,
        0,
        animation.dpr,
        0,
        0,
      );
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = "high";
    };

    const getPose = (particle, rawProgress) => {
      const progress = windTravelProgress(rawProgress);
      const width = animation.width;
      const height = animation.height;
      const swayEnvelope = Math.sin(rawProgress * Math.PI);
      const primarySway = Math.sin(
        rawProgress * Math.PI * 2 * particle.flutterFrequency +
          particle.flutterPhase,
      );
      const secondarySway = Math.sin(
        rawProgress * Math.PI * 2 * (particle.flutterFrequency * 0.47) +
          particle.secondaryPhase,
      );
      const windFlutter =
        (primarySway + secondarySway * 0.38) *
        height *
        particle.swayAmplitude *
        swayEnvelope;
      const startX = width * particle.startX;
      const firstX = width * particle.controlOneX;
      const secondX = width * particle.controlTwoX;
      const endX = width * particle.endX;
      const startY = height * particle.startY;
      const firstY = height * particle.controlOneY;
      const secondY = height * particle.controlTwoY;
      const endY = height * particle.endY;
      const x = cubicPoint(
        startX,
        firstX,
        secondX,
        endX,
        progress,
      );
      const y =
        cubicPoint(
          startY,
          firstY,
          secondY,
          endY,
          progress,
        ) + windFlutter;
      const tangentX = cubicDerivative(
        startX,
        firstX,
        secondX,
        endX,
        progress,
      );
      const tangentY = cubicDerivative(
        startY,
        firstY,
        secondY,
        endY,
        progress,
      );
      const airflowAngle = Math.atan2(tangentY, tangentX);
      const facingWave = Math.sin(
        rawProgress * Math.PI * 2 * particle.facingFrequency +
          particle.facingPhase,
      );
      const facing = 0.9 + facingWave * 0.09;
      const rotation =
        airflowAngle * 0.72 +
        particle.rotationBase +
        primarySway * particle.rotationFlutter +
        secondarySway * 0.03;
      const scale =
        0.94 + particle.depth * 0.04 + Math.sin(rawProgress * Math.PI) * 0.035;
      return {
        x,
        y,
        facing,
        rotation,
        scale,
        progress: rawProgress,
      };
    };

    const drawPaper = (particle, pose, alpha) => {
      const base =
        Math.min(animation.width, animation.height) * particle.sizeRatio;
      const depthScale = 0.78 + particle.depth * 0.45;
      const size = base * depthScale * pose.scale;
      context.save();
      context.globalAlpha = alpha;
      context.translate(pose.x, pose.y);
      context.rotate(pose.rotation);
      context.scale(pose.facing, 1);
      context.drawImage(particle.image, -size / 2, -size / 2, size, size);
      context.restore();
    };

    const render = (timestamp) => {
      if (libraryPaperAnimation !== animation || scope.disposed) return;
      if (animation.startedAt === null) animation.startedAt = timestamp;
      const elapsed = timestamp - animation.startedAt;
      context.setTransform(
        animation.dpr,
        0,
        0,
        animation.dpr,
        0,
        0,
      );
      context.clearRect(0, 0, animation.width, animation.height);

      for (const particle of particles) {
        const rawProgress =
          (elapsed - particle.delay) / particle.flightDuration;
        if (rawProgress <= 0 || rawProgress >= 1) continue;
        const pose = getPose(particle, rawProgress);
        const edgeFade = Math.min(1, rawProgress / 0.08, (1 - rawProgress) / 0.12);
        const alpha = edgeFade * (0.88 + particle.depth * 0.12);
        drawPaper(particle, pose, alpha);
      }

      if (elapsed < durationMs) {
        animation.frameId = scope.animationFrame(render);
      } else {
        stopLibraryPaperTransition();
      }
    };

    resize();
    animation.removeResize = scope.listen(window, "resize", resize, {
      passive: true,
    });
    canvas.classList.add("active");
    libraryPaperAnimation = animation;
    animation.frameId = scope.animationFrame(render);
    return true;
  }

  function trackNode(element, { openingAmbient = false } = {}) {
    if (!element) return element;
    transientNodes.add(element);
    if (openingAmbient) openingAmbientNodes.add(element);
    return element;
  }

  function removeTrackedNode(element) {
    if (!element) return;
    const cleanup = nodeCleanups.get(element);
    nodeCleanups.delete(element);
    cleanup?.();
    const timeoutId = removalTimeouts.get(element);
    removalTimeouts.delete(element);
    scope.clearTimeout(timeoutId);
    transientNodes.delete(element);
    openingAmbientNodes.delete(element);
    element.remove();
  }

  function removeLater(element, delay) {
    const timeoutId = scope.timeout(() => removeTrackedNode(element), delay);
    if (timeoutId !== null) removalTimeouts.set(element, timeoutId);
  }

  function createSparkleElement(
    x,
    y,
    { spread = 50, duration = 1000, delay = 0 } = {},
  ) {
    const sparkle = document.createElement("div");
    sparkle.className = "gold-sparkle";
    const size = Math.random() * 5 + 3;
    Object.assign(sparkle.style, {
      width: `${size}px`,
      height: `${size}px`,
      left: typeof x === "number" ? `${x}px` : x,
      top: typeof y === "number" ? `${y}px` : y,
      position: "absolute",
    });
    sparkle.style.setProperty("--dx", `${Math.random() * spread - spread / 2}px`);
    sparkle.style.setProperty("--dy", `${Math.random() * spread - spread / 2}px`);
    sparkle.style.animationDelay = `${delay}ms`;
    sparkle.style.animationDuration = `${duration}ms`;
    return sparkle;
  }

  function createSparkle(x, y, options = {}) {
    const container = document.getElementById("home-sparkles-container");
    if (!container) return;
    const sparkle = createSparkleElement(x, y, options);
    container.appendChild(trackNode(sparkle));
    removeLater(
      sparkle,
      (Number(options.duration) || 1000) + (Number(options.delay) || 0),
    );
  }

  function spawnAmbientLeaf(preWarm = false) {
    const container = document.getElementById("particles-container");
    const scene = document.getElementById("scene-0");
    if (!container || scene?.classList.contains("hidden")) return;
    if (
      container.querySelectorAll(".leaf-wrapper").length >=
      MAX_AMBIENT_LEAVES
    ) {
      return;
    }

    const wrapper = document.createElement("div");
    const sprite = document.createElement("div");
    wrapper.className = "leaf-wrapper";
    sprite.className = "leaf-sprite";
    wrapper.setAttribute("aria-hidden", "true");
    wrapper.style.left = `${Math.random() * 108 - 4}vw`;
    wrapper.style.top = `${-(Math.random() * 10 + 10)}vh`;

    const depth = Math.random();
    const width =
      depth < 0.42
        ? Math.random() * 8 + 22
        : depth < 0.87
          ? Math.random() * 11 + 30
          : Math.random() * 8 + 42;
    const fallDuration =
      depth < 0.42
        ? Math.random() * 8 + 31
        : depth < 0.87
          ? Math.random() * 8 + 26
          : Math.random() * 7 + 23;
    const swayDuration =
      depth < 0.42
        ? Math.random() * 4 + 10
        : depth < 0.87
          ? Math.random() * 3 + 8
          : Math.random() * 3 + 7;
    const windDirection = Math.random() < 0.72 ? 1 : -1;
    const drift = Math.random() * 70 + 35;
    const tilt = Math.random() * 30 - 15;
    const sway = Math.random() * 7 + 5;
    const roll = Math.random() * 10 + 15;
    const saturation = (Math.random() * 0.16 + 0.98).toFixed(2);
    const brightness = (Math.random() * 0.12 + 0.96).toFixed(2);

    wrapper.style.width = `${width}px`;
    wrapper.style.height = `${width * 1.5}px`;
    wrapper.style.setProperty(
      "--leaf-drift-a",
      `${windDirection * drift * (Math.random() * 0.18 + 0.18)}px`,
    );
    wrapper.style.setProperty(
      "--leaf-drift-b",
      `${windDirection * drift * (Math.random() * 0.24 + 0.58)}px`,
    );
    wrapper.style.setProperty(
      "--leaf-drift-c",
      `${windDirection * drift * (Math.random() * 0.24 + 0.38)}px`,
    );
    wrapper.style.setProperty(
      "--leaf-drift-end",
      `${windDirection * drift * (Math.random() * 0.25 + 0.9)}px`,
    );
    wrapper.style.animationDuration = `${fallDuration}s`;
    if (preWarm) {
      wrapper.style.animationDelay =
        `${-Math.random() * fallDuration * 0.82}s`;
    }
    sprite.style.backgroundImage =
      `url('asset/effect/processed_leaves/leaf_${Math.floor(Math.random() * LEAF_COUNT)}.png')`;
    sprite.style.setProperty("--leaf-tilt", `${tilt}deg`);
    sprite.style.setProperty("--leaf-sway-a", `${-sway * 0.72}px`);
    sprite.style.setProperty("--leaf-sway-b", `${sway}px`);
    sprite.style.setProperty("--leaf-sway-c", `${-sway * 0.42}px`);
    sprite.style.setProperty("--leaf-sway-d", `${sway * 0.84}px`);
    sprite.style.setProperty("--leaf-roll", `${roll}deg`);
    sprite.style.setProperty("--leaf-roll-half", `${roll * 0.5}deg`);
    sprite.style.setProperty("--leaf-roll-soft", `${roll * 0.28}deg`);
    sprite.style.setProperty(
      "--leaf-facing",
      Math.random() < 0.5 ? "1" : "-1",
    );
    sprite.style.setProperty("--leaf-saturation", saturation);
    sprite.style.setProperty("--leaf-brightness", brightness);
    sprite.style.animationDuration = `${swayDuration}s`;
    sprite.style.animationDelay = `${-Math.random() * swayDuration}s`;

    wrapper.appendChild(sprite);
    container.appendChild(trackNode(wrapper, { openingAmbient: true }));
    const removeAnimationListener = scope.listen(
      wrapper,
      "animationend",
      () => removeTrackedNode(wrapper),
      { once: true },
    );
    nodeCleanups.set(wrapper, removeAnimationListener);
  }

  function scheduleAmbientLeaf() {
    if (leafSpawnTimeout) return;
    const delay =
      Math.random() * (LEAF_SPAWN_DELAY_MAX - LEAF_SPAWN_DELAY_MIN) +
      LEAF_SPAWN_DELAY_MIN;
    leafSpawnTimeout = scope.timeout(() => {
      leafSpawnTimeout = null;
      spawnAmbientLeaf(false);
      scheduleAmbientLeaf();
    }, delay);
  }

  function initAmbient() {
    if (ambientInitialized) return;
    ambientInitialized = true;
    const particles = document.getElementById("particles-container");
    for (let index = 0; particles && index < 12; index++) {
      const dust = document.createElement("div");
      dust.className = "dust";
      const size = Math.random() * 3 + 1.5;
      dust.style.width = `${size}px`;
      dust.style.height = `${size}px`;
      dust.style.left = `${Math.random() * 100}vw`;
      dust.style.animationDelay = `${Math.random() * 12}s`;
      dust.style.animationDuration = `${Math.random() * 8 + 8}s`;
      particles.appendChild(trackNode(dust, { openingAmbient: true }));
    }
    for (let index = 0; particles && index < 4; index++) spawnAmbientLeaf(true);
    if (particles) scheduleAmbientLeaf();

    const fireflies = document.getElementById("fireflies-container");
    for (let index = 0; fireflies && index < 8; index++) {
      const firefly = document.createElement("div");
      const delay = Math.random() * 8;
      firefly.className = `firefly path-${Math.floor(Math.random() * 3) + 1}`;
      const size = Math.random() * 3 + 3;
      firefly.style.width = `${size}px`;
      firefly.style.height = `${size}px`;
      firefly.style.left = `${Math.random() * 90 + 5}vw`;
      firefly.style.top = `${Math.random() * 55 + 30}vh`;
      firefly.style.animationDelay = `${delay}s, ${delay}s`;
      fireflies.appendChild(trackNode(firefly, { openingAmbient: true }));
    }

    const homeDust = document.getElementById("home-dust-container");
    for (let index = 0; homeDust && index < 4; index++) {
      const dust = document.createElement("div");
      dust.className = "home-dust";
      const size = Math.random() * 2 + 1.5;
      dust.style.width = `${size}px`;
      dust.style.height = `${size}px`;
      dust.style.left = `${Math.random() * 100}vw`;
      dust.style.animationDelay = `${Math.random() * 18}s`;
      dust.style.animationDuration = `${Math.random() * 8 + 12}s`;
      homeDust.appendChild(trackNode(dust));
    }
  }

  function stopOpeningAmbient() {
    scope.clearTimeout(leafSpawnTimeout);
    leafSpawnTimeout = null;
    [...openingAmbientNodes].forEach(removeTrackedNode);
  }

  function spawnTransitionParticle() {
    const container = document.getElementById("transition-leaves-container");
    if (!container) return;
    const particle = document.createElement("div");
    particle.className =
      `transition-leaf path-wind-${Math.floor(Math.random() * 3) + 1}`;
    particle.style.backgroundImage =
      `url('asset/effect/processed_leaves/leaf_${Math.floor(Math.random() * LEAF_COUNT)}.png')`;

    const tier = Math.random();
    const size =
      tier < 0.25
        ? Math.random() * 12 + 34
        : tier < 0.75
          ? Math.random() * 10 + 20
          : Math.random() * 6 + 10;
    const duration =
      tier < 0.25
        ? Math.random() * 0.6 + 1.5
        : tier < 0.75
          ? Math.random() * 0.8 + 2
          : Math.random() + 2.8;
    particle.style.width = `${size}px`;
    particle.style.height = `${size * 1.5}px`;
    particle.style.setProperty("--start-y", `${Math.random() * 90 + 5}vh`);
    particle.style.setProperty("--end-y", `${Math.random() * 90 + 5}vh`);
    particle.style.setProperty("--scale", String(tier < 0.25 ? 1.3 : tier < 0.75 ? 1 : 0.6));
    particle.style.setProperty("--duration", `${duration}s`);
    container.appendChild(trackNode(particle));
    removeLater(particle, duration * 1000);
  }

  function startTransitionStorm() {
    stopTransitionStorm();
    transitionInterval = scope.interval(spawnTransitionParticle, 110);
  }

  function stopTransitionStorm() {
    scope.clearInterval(transitionInterval);
    transitionInterval = null;
  }

  function spawnGoldSparkles(count = 20) {
    const container = document.getElementById("home-sparkles-container");
    if (!container) return;
    const safeCount = Math.max(1, Math.min(28, Math.floor(count)));
    const duration = 1250;
    const stagger = 24;
    const burst = document.createElement("div");
    burst.className = "gold-sparkle-burst";
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < safeCount; index++) {
      fragment.appendChild(
        createSparkleElement(
          `${Math.random() * 70 + 15}vw`,
          `${Math.random() * 50 + 35}vh`,
          {
            spread: 120,
            duration,
            delay: index * stagger,
          },
        ),
      );
    }

    burst.appendChild(fragment);
    container.appendChild(trackNode(burst));
    removeLater(burst, duration + (safeCount - 1) * stagger + 40);
  }

  function startFireplaceSparks() {
    const scene = document.getElementById("scene-1");
    if (!scene || fireplaceInterval) return;
    fireplaceInterval = scope.interval(() => {
      if (!scene.classList.contains("active")) return;
      const spark = document.createElement("div");
      const duration = Math.random() * 0.8 + 1;
      const size = Math.random() * 4 + 2;
      spark.className = "fireplace-spark";
      spark.style.width = `${size}px`;
      spark.style.height = `${size}px`;
      spark.style.left = `${Math.random() * 6 + 74}vw`;
      spark.style.top = `${Math.random() * 4 + 70}vh`;
      spark.style.setProperty("--dx", `${Math.random() * 40 - 20}px`);
      spark.style.setProperty("--duration", `${duration}s`);
      scene.appendChild(trackNode(spark));
      removeLater(spark, duration * 1000);
    }, 600);
  }

  function stopFireplaceSparks() {
    scope.clearInterval(fireplaceInterval);
    fireplaceInterval = null;
    [...transientNodes]
      .filter((node) => node.classList.contains("fireplace-spark"))
      .forEach(removeTrackedNode);
  }

  function cacheMask(image) {
    if (!(image instanceof HTMLImageElement)) return;
    if (!image.complete || image.naturalWidth === 0) return;
    const source = image.currentSrc || image.src;
    const existing = masks.get(image);
    if (
      existing?.source === source &&
      existing?.naturalWidth === image.naturalWidth &&
      existing?.naturalHeight === image.naturalHeight
    ) {
      return;
    }
    // 256 px tetap jauh lebih rapat daripada ukuran objek interaktif di layar,
    // tetapi hanya memproses seperempat jumlah piksel mask 512 px.
    const maxMaskDimension = 256;
    const scale = Math.min(
      1,
      maxMaskDimension / image.naturalWidth,
      maxMaskDimension / image.naturalHeight,
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    try {
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const alpha = new Uint8Array(canvas.width * canvas.height);
      for (let source = 3, target = 0; source < rgba.length; source += 4) {
        alpha[target++] = rgba[source];
      }
      masks.set(image, {
        alpha,
        width: canvas.width,
        height: canvas.height,
        source,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
      });
    } catch (error) {
      // Bounding-box hit testing remains available if canvas access is blocked.
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  async function waitForImage(image, signal = null) {
    if (!(image instanceof HTMLImageElement)) return;
    // `complete` juga bernilai true ketika gambar sudah gagal. Menunggu event
    // error setelah itu akan menggantung selamanya karena event-nya telah lewat.
    if (image.complete || signal?.aborted) return;
    await new Promise((resolve) => {
      let timeoutId = null;
      let removeAbort = () => {};
      const onDone = () => {
        removeLoad();
        removeError();
        removeAbort();
        scope.clearTimeout(timeoutId);
        resolve();
      };
      const removeLoad = scope.listen(image, "load", onDone, { once: true });
      const removeError = scope.listen(image, "error", onDone, { once: true });
      if (signal) {
        const abort = () => onDone();
        signal.addEventListener("abort", abort, { once: true });
        removeAbort = () => signal.removeEventListener("abort", abort);
      }
      timeoutId = scope.timeout(onDone, 10000);
    });
  }

  async function preparePixelMasks(items, { signal = null } = {}) {
    await Promise.all(items.map((image) => waitForImage(image, signal)));
    if (signal?.aborted) return;
    return new Promise((resolve) => {
      let index = 0;
      let settled = false;
      let scheduledId = null;
      let scheduledWithIdleCallback = false;
      const cancelScheduled = () => {
        if (scheduledId === null) return;
        if (scheduledWithIdleCallback) {
          window.cancelIdleCallback?.(scheduledId);
          idleCallbacks.delete(scheduledId);
        } else {
          scope.clearTimeout(scheduledId);
        }
        scheduledId = null;
      };
      const finish = () => {
        if (settled) return;
        settled = true;
        cancelScheduled();
        signal?.removeEventListener("abort", finish);
        preparationCancels.delete(finish);
        resolve();
      };
      const run = (deadline) => {
        scheduledId = null;
        if (settled || signal?.aborted) return finish();
        if (
          index < items.length &&
          (!deadline || deadline.didTimeout || deadline.timeRemaining() > 2)
        ) {
          cacheMask(items[index++]);
        }
        if (index >= items.length) {
          return finish();
        }
        schedule(run);
      };
      const schedule = (callback) => {
        if (settled || signal?.aborted) return finish();
        if ("requestIdleCallback" in window) {
          const id = window.requestIdleCallback(
            (deadline) => {
              idleCallbacks.delete(id);
              scheduledId = null;
              callback(deadline);
            },
            { timeout: 500 },
          );
          idleCallbacks.add(id);
          scheduledId = id;
          scheduledWithIdleCallback = true;
        } else {
          scheduledWithIdleCallback = false;
          scheduledId = scope.timeout(() => {
            scheduledId = null;
            callback(null);
          }, 16);
        }
      };
      preparationCancels.add(finish);
      signal?.addEventListener("abort", finish, { once: true });
      schedule(run);
    });
  }

  async function refreshPixelMask(image) {
    await waitForImage(image);
    masks.delete(image);
    cacheMask(image);
  }

  function isPixelTransparent(image, clientX, clientY, knownRect) {
    if (!(image instanceof HTMLImageElement)) return false;
    const rect = knownRect || image.getBoundingClientRect();
    const mask = masks.get(image);
    if (!mask || rect.width <= 0 || rect.height <= 0) return false;
    const x = Math.min(
      mask.width - 1,
      Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * mask.width)),
    );
    const y = Math.min(
      mask.height - 1,
      Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * mask.height)),
    );
    return mask.alpha[y * mask.width + x] < 20;
  }

  function animateEnvelope() {
    const scene = document.getElementById("scene-1");
    const books = document.getElementById("item-books");
    const inventory = document.getElementById("draggable-letter");
    if (!scene || !books || !inventory) return Promise.resolve();

    const envelope = document.createElement("div");
    const sceneRect = scene.getBoundingClientRect();
    const booksRect = books.getBoundingClientRect();
    const startX = booksRect.left - sceneRect.left + booksRect.width / 2;
    const startY = booksRect.top - sceneRect.top + booksRect.height / 2;
    const centerX = sceneRect.width * 0.5;
    const centerY = sceneRect.height * 0.4;
    const verticalLayer = document.createElement("div");
    const visualLayer = document.createElement("div");
    envelope.style.cssText =
      `position:absolute;left:${startX}px;top:${startY}px;z-index:999;pointer-events:none;` +
      "transform:translate3d(0,0,0);will-change:transform,opacity;";
    verticalLayer.style.cssText =
      "transform:translate3d(0,0,0);will-change:transform;";
    visualLayer.style.cssText =
      "transform:translate(-50%,-50%) scale(0) rotate(-15deg);" +
      "transform-origin:center;will-change:transform;";
    visualLayer.innerHTML =
      '<img src="asset/custom/cozy_pixel_envelope.png" alt="" width="914" height="757" style="width:88px;height:auto;image-rendering:pixelated;display:block;filter:drop-shadow(0 0 15px rgba(255,215,0,.8)) drop-shadow(0 8px 16px rgba(0,0,0,.4))">';
    verticalLayer.appendChild(visualLayer);
    envelope.appendChild(verticalLayer);
    scene.appendChild(trackNode(envelope));

    return new Promise((resolve) => {
      let settled = false;
      let trail = null;
      let phase = 0;
      let phaseStartedAt = 0;
      let inventoryX = centerX;
      let inventoryY = centerY;
      const timeoutIds = new Set();
      const schedule = (callback, delay) => {
        const id = scope.timeout(() => {
          timeoutIds.delete(id);
          if (!settled) callback();
        }, delay);
        if (id !== null) timeoutIds.add(id);
      };
      const operation = {
        cancel({ revealInventory = false } = {}) {
          if (settled) return;
          settled = true;
          timeoutIds.forEach((id) => scope.clearTimeout(id));
          timeoutIds.clear();
          scope.clearInterval(trail);
          trail = null;
          removeTrackedNode(envelope);
          envelopeAnimations.delete(operation);
          if (revealInventory) {
            inventory.classList.remove("draggable-letter-hidden");
            inventory.tabIndex = -1;
            inventory.setAttribute("aria-hidden", "false");
          }
          resolve();
        },
      };
      envelopeAnimations.add(operation);

      trail = scope.interval(() => {
        const now = performance.now();
        let x = startX;
        let y = startY;
        if (phase === 1) {
          const progress = Math.min(1, (now - phaseStartedAt) / 1300);
          const eased = cubicBezierProgress(
            0.25,
            1,
            0.5,
            1,
            progress,
          );
          x = startX + (centerX - startX) * eased;
          y = startY + (centerY - startY) * eased;
        } else if (phase === 2) {
          const progress = Math.min(1, (now - phaseStartedAt) / 900);
          const easedX = cubicBezierProgress(
            0.25,
            1,
            0.5,
            1,
            progress,
          );
          const easedY = cubicBezierProgress(
            0.55,
            0.055,
            0.675,
            0.19,
            progress,
          );
          x = centerX + (inventoryX - centerX) * easedX;
          y = centerY + (inventoryY - centerY) * easedY;
        }
        createSparkle(x, y);
        createSparkle(
          x + Math.random() * 16 - 8,
          y + Math.random() * 16 - 8,
        );
      }, 55);

      schedule(() => {
        phase = 1;
        phaseStartedAt = performance.now();
        envelope.style.transition =
          "transform 1.3s cubic-bezier(.25,1,.5,1)";
        verticalLayer.style.transition =
          "transform 1.3s cubic-bezier(.25,1,.5,1)";
        visualLayer.style.transition =
          "transform 1.3s cubic-bezier(.175,.885,.32,1.275)";
        envelope.style.transform =
          `translate3d(${centerX - startX}px,0,0)`;
        verticalLayer.style.transform =
          `translate3d(0,${centerY - startY}px,0)`;
        visualLayer.style.transform =
          "translate(-50%,-50%) scale(1.75) rotateY(360deg) rotate(15deg)";
      }, 50);
      schedule(() => {
        const rect = inventory.getBoundingClientRect();
        inventoryX = rect.left - sceneRect.left + rect.width / 2;
        inventoryY = rect.top - sceneRect.top + rect.height / 2;
        phase = 2;
        phaseStartedAt = performance.now();
        envelope.style.transition =
          "transform .9s cubic-bezier(.25,1,.5,1),opacity .9s";
        verticalLayer.style.transition =
          "transform .9s cubic-bezier(.55,.055,.675,.19)";
        visualLayer.style.transition = "transform .9s ease-in-out";
        envelope.style.transform =
          `translate3d(${inventoryX - startX}px,0,0)`;
        verticalLayer.style.transform =
          `translate3d(0,${inventoryY - startY}px,0)`;
        visualLayer.style.transform =
          "translate(-50%,-50%) scale(.78) rotateY(720deg) rotate(-10deg)";
        envelope.style.opacity = "0.4";
      }, 1600);
      schedule(() => operation.cancel({ revealInventory: true }), 2550);
    });
  }

  function spawnDragSparkle(x, y) {
    createSparkle(x, y, { spread: 30, duration: 700 });
  }

  function dispose() {
    [...preparationCancels].forEach((cancel) => cancel());
    preparationCancels.clear();
    [...envelopeAnimations].forEach((operation) => operation.cancel());
    stopOpeningAmbient();
    stopTransitionStorm();
    stopLibraryPaperTransition();
    stopFireplaceSparks();
    idleCallbacks.forEach((id) => window.cancelIdleCallback?.(id));
    idleCallbacks.clear();
    [...transientNodes].forEach(removeTrackedNode);
    transientNodes.clear();
    openingAmbientNodes.clear();
    nodeCleanups.clear();
    removalTimeouts.clear();
    scope.dispose();
  }

  return {
    initAmbient,
    stopOpeningAmbient,
    startTransitionStorm,
    stopTransitionStorm,
    startLibraryPaperTransition,
    stopLibraryPaperTransition,
    spawnGoldSparkles,
    startFireplaceSparks,
    stopFireplaceSparks,
    preparePixelMasks,
    refreshPixelMask,
    isPixelTransparent,
    animateEnvelope,
    spawnDragSparkle,
    getStats() {
      return {
        transientNodes: transientNodes.size,
        openingAmbientNodes: openingAmbientNodes.size,
        envelopeAnimations: envelopeAnimations.size,
        pendingPreparations: preparationCancels.size,
        libraryPaperAnimationActive: Boolean(libraryPaperAnimation),
      };
    },
    dispose,
  };
}
