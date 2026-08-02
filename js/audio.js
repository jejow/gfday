import { loadPackedAudioAsset } from "./preloader.js?v=modular-105";

const ICONS = Object.freeze({
  mute:
    '<svg class="volume-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"></path><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>',
  low:
    '<svg class="volume-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"></path></svg>',
  medium:
    '<svg class="volume-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"></path><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>',
  high:
    '<svg class="volume-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"></path><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>',
});

const SFX = Object.freeze({
  doorUnlock: Object.freeze({
    key: "doorUnlock",
    gain: 0.45,
  }),
  endingThreshold: Object.freeze({
    key: "endingThreshold",
    gain: 1.4,
  }),
  envelopeFly: Object.freeze({
    key: "envelopeFly",
    gain: 2.5,
  }),
  envelopeOpen: Object.freeze({
    key: "envelopeOpen",
    gain: 5,
    offset: 0.18,
  }),
  keyReveal: Object.freeze({
    key: "keyReveal",
    gain: 0.95,
  }),
  letterBurn: Object.freeze({
    key: "letterBurn",
    gain: 0.85,
  }),
  plantGrowth: Object.freeze({
    key: "plantGrowth",
    gain: 0.8,
  }),
  potionTake: Object.freeze({
    key: "potionTake",
    gain: 0.65,
  }),
});
const SFX_LOAD_TIMEOUT_MS = 4500;
const MEDIA_FADE_UPDATE_INTERVAL_MS = 32;
const SFX_PRELOAD_ORDER = Object.freeze([
  "envelopeFly",
  "envelopeOpen",
  "letterBurn",
  "potionTake",
  "plantGrowth",
  "keyReveal",
  "doorUnlock",
  "endingThreshold",
]);

function clampVolume(value) {
  return Math.min(1, Math.max(0, Number(value) || 0));
}

export function createAudioController({ lifecycle }) {
  const scope = lifecycle.child("audio");
  const audioPrologue = document.getElementById("audio-prologue");
  const audio0 = document.getElementById("audio-scen0");
  const audio0Loop = document.getElementById("audio-scen0-loop");
  const audioTransition = document.getElementById("audio-transition");
  const audio1 = document.getElementById("audio-scen1");
  const audio1Loop = document.getElementById("audio-scen1-loop");
  const audioEnding = document.getElementById("audio-ending");
  const volumeSlider = document.getElementById("volume-slider");
  const volumeButton = document.getElementById("volume-btn");
  const volumePercent = document.getElementById("volume-percent");

  let volume = clampVolume(volumeSlider?.value || 0.5);
  let savedVolume = volume || 0.5;
  let muted = false;
  let context = null;
  let masterGain = null;
  let sfxBus = null;
  let mediaUnlocked = false;
  let unlockPromise = null;
  let transitionStopTimer = null;
  let renderedVolumeIcon = null;
  const sfxBuffers = new Map();
  const sfxLoads = new Map();
  const activeSfx = new Map();

  const mediaTracks = [
    audioPrologue,
    audio0,
    audio0Loop,
    audioTransition,
    audio1,
    audio1Loop,
    audioEnding,
  ].filter(Boolean);
  const mediaFactors = new Map(mediaTracks.map((media) => [media, 0]));
  const mediaFadeFrames = new Map();
  const pendingMediaStarts = new Map();

  function effectiveVolume() {
    return muted ? 0 : volume;
  }

  function ensureContext({ resume = true } = {}) {
    if (!context) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;

      context = new AudioContextClass();
      masterGain = context.createGain();
      sfxBus = context.createGain();

      sfxBus.gain.value = 0.9;
      sfxBus.connect(masterGain);
      masterGain.connect(context.destination);
      masterGain.gain.value = effectiveVolume();
    }

    if (resume && context.state === "suspended") {
      context.resume().catch(() => {});
    }
    return context;
  }

  function loadSfx(name) {
    if (sfxBuffers.has(name)) return Promise.resolve(sfxBuffers.get(name));
    if (sfxLoads.has(name)) return sfxLoads.get(name);

    const definition = SFX[name];
    const ctx = ensureContext({ resume: false });
    if (!definition || !ctx) return Promise.resolve(null);

    let timeoutId = null;
    const decodeRequest = loadPackedAudioAsset(definition.key)
      .then((blob) => blob.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data));
    const timeoutRequest = new Promise((_, reject) => {
      timeoutId = scope.timeout(() => {
        reject(
          new Error(
            `Efek suara ${definition.key} melewati ${SFX_LOAD_TIMEOUT_MS / 1000} detik`,
          ),
        );
      }, SFX_LOAD_TIMEOUT_MS);
    });

    const request = Promise.race([decodeRequest, timeoutRequest])
      .then((buffer) => {
        sfxBuffers.set(name, buffer);
        return buffer;
      })
      .catch((error) => {
        console.warn(error.message);
        return null;
      })
      .finally(() => {
        scope.clearTimeout(timeoutId);
        sfxLoads.delete(name);
      });

    sfxLoads.set(name, request);
    return request;
  }

  async function prepare() {
    const results = [];
    for (const name of SFX_PRELOAD_ORDER) {
      const buffer = await loadSfx(name);
      results.push(buffer);
      // decodeAudioData may finish on the audio thread, but resolving several
      // buffers at once can still produce a main-thread spike. Give rendering
      // one task between files.
      await new Promise((resolve) => globalThis.setTimeout(resolve, 0));
    }
    return results;
  }

  function startSfx(name) {
    const definition = SFX[name];
    const ctx = ensureContext();
    const buffer = sfxBuffers.get(name);
    if (!definition || !ctx || !sfxBus) return false;

    // Never fetch/decode inside a puzzle pointer event. Packed MP3 bytes are
    // already warmed by the preloader and prepare() decodes them sequentially
    // during the prolog. If a browser rejects one file, that interaction stays
    // silent instead of risking a freeze or delayed duplicate sound.
    if (!buffer) return false;

    // Puzzle events are state transitions, so a second copy of the same sound
    // would always be accidental bubbling or a repeated activation.
    if (activeSfx.has(name)) return false;

    const source = ctx.createBufferSource();
    const gainNode = ctx.createGain();
    source.buffer = buffer;
    gainNode.gain.value = definition.gain;
    source.connect(gainNode);
    gainNode.connect(sfxBus);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      if (activeSfx.get(name)?.source === source) activeSfx.delete(name);
      source.disconnect();
      gainNode.disconnect();
    };
    source.addEventListener("ended", cleanup, { once: true });
    activeSfx.set(name, { source, cleanup });
    source.start(0, definition.offset || 0);
    return true;
  }

  function applyMediaVolume(media) {
    if (!media) return;
    const factor = mediaFactors.get(media) ?? 0;
    const nextVolume = clampVolume(effectiveVolume() * factor);
    if (Math.abs(media.volume - nextVolume) > 0.001) {
      media.volume = nextVolume;
    }
  }

  function applyVolume() {
    const output = effectiveVolume();
    if (context && masterGain) {
      const now = context.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(output, now, 0.025);
    }

    mediaFactors.forEach((_, media) => applyMediaVolume(media));

    if (volumePercent) {
      const label = `${Math.round(output * 100)}%`;
      if (volumePercent.textContent !== label) {
        volumePercent.textContent = label;
      }
    }
    if (volumeSlider) {
      const value = String(output);
      if (volumeSlider.value !== value) volumeSlider.value = value;
    }
    if (volumeButton) {
      const iconName =
        output === 0
          ? "mute"
          : output < 0.4
            ? "low"
            : output < 0.7
              ? "medium"
              : "high";
      if (renderedVolumeIcon !== iconName) {
        volumeButton.innerHTML = ICONS[iconName];
        renderedVolumeIcon = iconName;
      }
      const label =
        output === 0
          ? "Nyalakan suara dunia mimpi"
          : "Bisukan suara dunia mimpi";
      if (volumeButton.getAttribute("aria-label") !== label) {
        volumeButton.setAttribute("aria-label", label);
      }
      const pressed = String(output === 0);
      if (volumeButton.getAttribute("aria-pressed") !== pressed) {
        volumeButton.setAttribute("aria-pressed", pressed);
      }
    }
  }

  function setVolume(nextVolume) {
    volume = clampVolume(nextVolume);
    muted = volume === 0;
    if (volume > 0) savedVolume = volume;
    applyVolume();
  }

  function getVolume() {
    return effectiveVolume();
  }

  function toggleMute() {
    if (muted || volume === 0) {
      muted = false;
      volume = savedVolume || 0.5;
    } else {
      savedVolume = volume;
      muted = true;
    }
    applyVolume();
  }

  function unlock() {
    ensureContext();
    if (mediaUnlocked) return Promise.resolve();
    if (unlockPromise) return unlockPromise;

    // Hanya sentuh track yang benar-benar pernah meminta playback. Memutar
    // tujuh elemen media secara serentak untuk "unlock" memaksa browser
    // menyalakan banyak decoder pada satu klik dan dapat membuat transisi macet.
    const entries = [...pendingMediaStarts.keys()].map((media) => ({
      media,
      originalVolume: media.volume,
      originalTime: media.currentTime,
      wasPaused: media.paused,
    }));
    if (!entries.length) {
      mediaUnlocked = true;
      return Promise.resolve();
    }
    const attempts = entries.map(({ media }) => {
      media.volume = 0;
      try {
        return Promise.resolve(media.play());
      } catch (error) {
        return Promise.reject(error);
      }
    });

    unlockPromise = Promise.allSettled(attempts)
      .then((results) => {
        mediaUnlocked = results.some(
          (result) => result.status === "fulfilled",
        );
        entries.forEach(
          ({ media, originalVolume, originalTime, wasPaused }, index) => {
            if (wasPaused) {
              media.pause();
              media.currentTime = originalTime;
            }
            media.volume = originalVolume;
            if (
              results[index]?.status === "fulfilled" &&
              pendingMediaStarts.has(media)
            ) {
              const pending = pendingMediaStarts.get(media);
              pendingMediaStarts.delete(media);
              const elapsed = (performance.now() - pending.requestedAt) / 1000;
              if (Number.isFinite(media.duration) && media.duration > 0) {
                media.currentTime = media.loop
                  ? elapsed % media.duration
                  : Math.min(elapsed, Math.max(0, media.duration - 0.1));
              }
              void startMedia(media, pending.target, pending.duration, {
                restart: false,
                rememberIfBlocked: false,
              });
            }
          },
        );
        applyVolume();
      })
      .finally(() => {
        unlockPromise = null;
      });
    return unlockPromise;
  }

  function stopMediaFade(media) {
    const activeFade = mediaFadeFrames.get(media);
    if (activeFade) {
      scope.cancelAnimationFrame(activeFade.frameId);
      mediaFadeFrames.delete(media);
      activeFade.resolve();
    }
  }

  function fadeMedia(
    media,
    targetFactor,
    duration,
    { pause = false, curve = "easeOut" } = {},
  ) {
    if (!media) return Promise.resolve();
    stopMediaFade(media);

    const target = clampVolume(targetFactor);
    const start = mediaFactors.get(media) ?? 0;
    const startedAt = performance.now();

    return new Promise((resolve) => {
      const activeFade = {
        frameId: null,
        resolve,
        lastAppliedAt: Number.NEGATIVE_INFINITY,
      };
      const step = (timestamp) => {
        const progress =
          duration <= 0 ? 1 : Math.min(1, (timestamp - startedAt) / duration);
        const eased =
          curve === "equalPower"
            ? target >= start
              ? Math.sin((progress * Math.PI) / 2)
              : 1 - Math.cos((progress * Math.PI) / 2)
            : 1 - (1 - progress) ** 2;
        if (
          progress >= 1 ||
          timestamp - activeFade.lastAppliedAt >=
            MEDIA_FADE_UPDATE_INTERVAL_MS
        ) {
          activeFade.lastAppliedAt = timestamp;
          mediaFactors.set(media, start + (target - start) * eased);
          // Fade hanya menyentuh track ini. UI volume dan Web Audio gain tidak
          // berubah, jadi tidak perlu dirender ulang 60 kali per detik.
          applyMediaVolume(media);
        }

        if (progress >= 1) {
          mediaFadeFrames.delete(media);
          if (pause && target === 0) {
            media.pause();
            media.currentTime = 0;
          }
          resolve();
          return;
        }

        activeFade.frameId = scope.animationFrame(step);
      };

      activeFade.frameId = scope.animationFrame(step);
      mediaFadeFrames.set(media, activeFade);
    });
  }

  async function startMedia(
    media,
    target,
    duration,
    { restart = true, rememberIfBlocked = true } = {},
  ) {
    if (!media) return false;
    const requestedAt = performance.now();
    stopMediaFade(media);
    if (restart) {
      media.pause();
      media.currentTime = 0;
    }
    mediaFactors.set(media, 0);
    applyMediaVolume(media);
    try {
      await media.play();
    } catch (error) {
      if (rememberIfBlocked && error?.name === "NotAllowedError") {
        pendingMediaStarts.set(media, {
          target,
          duration,
          requestedAt,
        });
      }
      return false;
    }
    await fadeMedia(media, target, duration);
    return true;
  }

  function createCrossfadeLoop({
    primary,
    secondary,
    loopStart,
    loopEnd,
    crossfadeMs,
    targetFactor,
  }) {
    let active = primary;
    let standby = secondary;
    let running = false;
    let crossfading = false;
    let generation = 0;
    const crossfadeSeconds = crossfadeMs / 1000;

    async function crossfadeToLoop(expectedGeneration = generation) {
      if (
        !running ||
        crossfading ||
        expectedGeneration !== generation ||
        !active ||
        !standby
      ) {
        return;
      }

      crossfading = true;
      pendingMediaStarts.delete(standby);
      stopMediaFade(standby);
      standby.pause();
      standby.currentTime = loopStart;
      mediaFactors.set(standby, 0);
      applyMediaVolume(standby);

      try {
        await standby.play();
      } catch {
        crossfading = false;
        return;
      }

      await Promise.all([
        fadeMedia(active, 0, crossfadeMs, {
          pause: true,
          curve: "equalPower",
        }),
        fadeMedia(standby, targetFactor, crossfadeMs, {
          curve: "equalPower",
        }),
      ]);

      if (!running || expectedGeneration !== generation) {
        crossfading = false;
        return;
      }

      const previous = active;
      active = standby;
      standby = previous;
      crossfading = false;
    }

    function considerCrossfade(event) {
      const media = event.currentTarget;
      if (
        !running ||
        crossfading ||
        media !== active ||
        media.currentTime < loopEnd - crossfadeSeconds
      ) {
        return;
      }
      void crossfadeToLoop();
    }

    function recoverAtEnd(event) {
      if (running && !crossfading && event.currentTarget === active) {
        void crossfadeToLoop();
      }
    }

    if (primary && secondary) {
      primary.loop = false;
      secondary.loop = false;
      scope.listen(primary, "timeupdate", considerCrossfade);
      scope.listen(secondary, "timeupdate", considerCrossfade);
      scope.listen(primary, "ended", recoverAtEnd);
      scope.listen(secondary, "ended", recoverAtEnd);
    }

    async function start(duration) {
      generation += 1;
      running = true;
      crossfading = false;
      active = primary;
      standby = secondary;

      [primary, secondary].filter(Boolean).forEach((media) => {
        pendingMediaStarts.delete(media);
        stopMediaFade(media);
        media.pause();
        media.currentTime = 0;
        mediaFactors.set(media, 0);
        applyMediaVolume(media);
      });

      if (!secondary) {
        if (primary) primary.loop = true;
        return startMedia(primary, targetFactor, duration);
      }
      return startMedia(active, targetFactor, duration);
    }

    function stop(duration) {
      generation += 1;
      running = false;
      crossfading = false;
      const tracks = [primary, secondary].filter(Boolean);
      tracks.forEach((media) => pendingMediaStarts.delete(media));
      return Promise.all(
        tracks.map((media) =>
          fadeMedia(media, 0, duration, { pause: true }),
        ),
      );
    }

    return { start, stop };
  }

  const openingLoop = createCrossfadeLoop({
    primary: audio0,
    secondary: audio0Loop,
    loopStart: 30,
    loopEnd: 150,
    crossfadeMs: 6000,
    targetFactor: 0.58,
  });
  const roomLoop = createCrossfadeLoop({
    primary: audio1,
    secondary: audio1Loop,
    loopStart: 36,
    loopEnd: 168,
    crossfadeMs: 8000,
    targetFactor: 0.44,
  });

  async function playScene0(duration = 2600) {
    return openingLoop.start(duration);
  }

  function fadeOutScene0(duration = 1500) {
    return openingLoop.stop(duration);
  }

  async function fadeInScene1(duration = 3200) {
    return roomLoop.start(duration);
  }

  function fadeOutScene1(duration = 1500) {
    return roomLoop.stop(duration);
  }

  function startSleepTransition(duration = 1600) {
    return startMedia(audioPrologue, 0.52, duration);
  }

  function stopSleepTransition(duration = 1800) {
    pendingMediaStarts.delete(audioPrologue);
    return fadeMedia(audioPrologue, 0, duration, { pause: true });
  }

  function playPlantGrowth() {
    return startSfx("plantGrowth");
  }

  function playEnvelopeFly() {
    return startSfx("envelopeFly");
  }

  function playEnvelopeOpen() {
    return startSfx("envelopeOpen");
  }

  function playLetterBurn() {
    return startSfx("letterBurn");
  }

  function playPotionTake() {
    return startSfx("potionTake");
  }

  function playKeyReveal() {
    return startSfx("keyReveal");
  }

  function playDoorUnlock() {
    return startSfx("doorUnlock");
  }

  function playEndingThreshold() {
    return startSfx("endingThreshold");
  }

  function playWindTransition(duration = 3100) {
    scope.clearTimeout(transitionStopTimer);
    const playback = startMedia(audioTransition, 0.46, 90);
    transitionStopTimer = scope.timeout(() => {
      transitionStopTimer = null;
      pendingMediaStarts.delete(audioTransition);
      void fadeMedia(audioTransition, 0, 520, { pause: true });
    }, Math.max(900, duration - 420));
    return playback;
  }

  function playEndingTheme(duration = 2200) {
    return startMedia(audioEnding, 0.5, duration);
  }

  function fadeOutEndingTheme(duration = 1200) {
    pendingMediaStarts.delete(audioEnding);
    return fadeMedia(audioEnding, 0, duration, { pause: true });
  }

  function init() {
    mediaTracks.forEach((media) => {
      media.volume = 0;
    });
    applyVolume();

    if (volumeSlider) {
      scope.listen(volumeSlider, "input", (event) => {
        setVolume(event.target.value);
      });
    }
    if (volumeButton) {
      scope.listen(volumeButton, "click", toggleMute);
    }

    let removeClickUnlock = () => {};
    let removeTouchUnlock = () => {};
    const unlockOnce = () => {
      removeClickUnlock();
      removeTouchUnlock();
      void unlock();
    };
    removeClickUnlock = scope.listen(document, "click", unlockOnce, {
      once: true,
    });
    removeTouchUnlock = scope.listen(document, "touchstart", unlockOnce, {
      once: true,
    });
  }

  function dispose() {
    scope.clearTimeout(transitionStopTimer);
    transitionStopTimer = null;
    pendingMediaStarts.clear();
    mediaFadeFrames.forEach(({ frameId, resolve }) => {
      scope.cancelAnimationFrame(frameId);
      resolve();
    });
    mediaFadeFrames.clear();
    mediaTracks.forEach((media) => {
      media.pause();
      media.currentTime = 0;
    });
    activeSfx.forEach(({ source, cleanup }) => {
      try {
        source.stop();
      } catch {
        // The source may already have reached its natural end.
      }
      cleanup();
    });
    activeSfx.clear();
    sfxLoads.clear();
    sfxBuffers.clear();
    if (context && context.state !== "closed") {
      context.close().catch(() => {});
    }
    scope.dispose();
  }

  return {
    init,
    prepare,
    unlock,
    setVolume,
    getVolume,
    toggleMute,
    playScene0,
    fadeOutScene0,
    fadeInScene1,
    fadeOutScene1,
    startSleepTransition,
    stopSleepTransition,
    playPlantGrowth,
    playEnvelopeFly,
    playEnvelopeOpen,
    playLetterBurn,
    playPotionTake,
    playKeyReveal,
    playDoorUnlock,
    playEndingThreshold,
    playWindTransition,
    playEndingTheme,
    fadeOutEndingTheme,
    dispose,
  };
}
