const FINAL_GIFT = Object.freeze({
  pendant: "baseheart",
  title: "Dear Mica",
  photoLeft: "final-gift/content/photo-left.jpg",
  photoRight: "final-gift/content/photo-right.jpg",
  letter: "final-gift/content/letter.txt",
  music: "final-gift/content/music.mp3",
  musicVolume: 0.5,
  viewer: "final-gift/Locket/index.html?mode=viewer",
  model: "final-gift/Locket/KWINT.glb",
});

function absoluteUrl(path) {
  return new URL(path, window.location.href).href;
}

function cleanLetterMarkdown(value) {
  return String(value || "")
    .replace(/\*\*(.*?)\*\*/gs, "$1")
    .trim();
}

export function createFinalGiftController({ lifecycle, audio: gameAudio }) {
  const scope = lifecycle.child("final-gift");
  const root = document.getElementById("final-gift");
  const intro = document.getElementById("final-gift-message");
  const openButton = document.getElementById("final-gift-open");
  const viewer = document.getElementById("final-gift-viewer");
  const frame = document.getElementById("final-gift-frame");
  const loading = document.getElementById("final-gift-loading");
  const loadingText = document.getElementById("final-gift-loading-text");
  const retryButton = document.getElementById("final-gift-retry");
  const music = document.getElementById("final-gift-music");
  const volumeSlider = document.getElementById("final-gift-volume");
  const volumeValue = document.getElementById("final-gift-volume-value");

  let letterPromise = null;
  let payloadTimer = null;
  let visualReady = false;
  let viewerStarted = false;
  let payloadId = "";

  function applyGiftVolume(value, { syncGame = true } = {}) {
    const nextVolume = Math.min(1, Math.max(0, Number(value) || 0));
    if (music) music.volume = nextVolume;
    if (volumeSlider) {
      volumeSlider.value = String(nextVolume);
      volumeSlider.style.setProperty(
        "--gift-volume-progress",
        `${Math.round(nextVolume * 100)}%`,
      );
    }
    if (volumeValue) {
      volumeValue.textContent = `${Math.round(nextVolume * 100)}%`;
    }
    if (syncGame) gameAudio.setVolume(nextVolume);
  }

  function setLoading(message) {
    if (loadingText && message) loadingText.textContent = message;
    loading?.classList.remove("final-gift-loading-hidden", "final-gift-loading-error");
    if (retryButton) retryButton.hidden = true;
  }

  function showError() {
    loading?.classList.remove("final-gift-loading-hidden");
    loading?.classList.add("final-gift-loading-error");
    if (loadingText) {
      loadingText.textContent =
        "Hadiahnya belum berhasil terbuka. Coba sekali lagi, ya.";
    }
    if (retryButton) retryButton.hidden = false;
  }

  function loadLetter() {
    if (!letterPromise) {
      letterPromise = fetch(absoluteUrl(FINAL_GIFT.letter), {
        // Surat adalah konten personal yang paling sering diubah menjelang
        // deploy, jadi selalu ambil versi terbaru tanpa cache browser lama.
        cache: "no-store",
      })
        .then((response) => {
          if (!response.ok) throw new Error("Surat hadiah tidak ditemukan.");
          return response.text();
        })
        .then(cleanLetterMarkdown)
        .catch(() =>
          "Mica, kamu sudah sampai di ujung perjalanan kecil ini. Buka locket-nya; ada sesuatu yang kusimpan khusus untukmu.",
        );
    }
    return letterPromise;
  }

  async function buildPayload() {
    return {
      type: "l4u:locket-page-data",
      pageId: payloadId,
      locketPendant: FINAL_GIFT.pendant,
      slot1: absoluteUrl(FINAL_GIFT.photoLeft),
      slot2: absoluteUrl(FINAL_GIFT.photoRight),
      locketMessage: await loadLetter(),
      title: FINAL_GIFT.title,
      date: "",
      youtubeUrl: "",
      signature: "",
    };
  }

  async function sendPayload() {
    if (!frame?.contentWindow || visualReady || !payloadId) return;
    frame.contentWindow.postMessage(await buildPayload(), window.location.origin);
  }

  function beginHandshake() {
    scope.clearInterval(payloadTimer);
    void sendPayload();
    let attempts = 0;
    payloadTimer = scope.interval(() => {
      attempts += 1;
      if (visualReady || attempts > 80) {
        scope.clearInterval(payloadTimer);
        payloadTimer = null;
        if (!visualReady) showError();
        return;
      }
      void sendPayload();
    }, 500);
  }

  function restartViewer() {
    if (!frame) return;
    visualReady = false;
    payloadId = `mica-final-gift-${Date.now()}`;
    setLoading("Menyiapkan hadiah terakhir…");
    frame.src = `${absoluteUrl(FINAL_GIFT.viewer)}&v=${Date.now()}`;
  }

  async function openGift() {
    if (viewerStarted) return;
    viewerStarted = true;
    if (openButton) {
      openButton.disabled = true;
      openButton.setAttribute("aria-busy", "true");
    }

    void gameAudio.fadeOutEndingTheme(1200);
    if (music) {
      applyGiftVolume(gameAudio.getVolume(), { syncGame: false });
      music.src = absoluteUrl(FINAL_GIFT.music);
      music.load();
      void music.play().catch(() => {});
    }

    intro?.classList.add("final-gift-message-leaving");
    viewer?.classList.add("final-gift-viewer-active");
    viewer?.setAttribute("aria-hidden", "false");
    if (viewer) viewer.inert = false;
    scope.timeout(() => {
      intro?.setAttribute("aria-hidden", "true");
      if (intro) intro.hidden = true;
    }, 900);
    restartViewer();
  }

  function show() {
    if (!root) return;
    document.body.classList.add("final-gift-active");
    root.hidden = false;
    root.inert = false;
    root.setAttribute("aria-hidden", "false");
    root.classList.add("final-gift-visible");
    applyGiftVolume(gameAudio.getVolume(), { syncGame: false });
    intro?.setAttribute("aria-hidden", "false");
    scope.animationFrame(() => openButton?.focus({ preventScroll: true }));
  }

  function prepare() {
    const warmImage = (path) =>
      new Promise((resolve) => {
        const image = new Image();
        image.onload = image.onerror = resolve;
        image.src = absoluteUrl(path);
      });
    const warmFile = (path) =>
      fetch(absoluteUrl(path), { cache: "force-cache" })
        .then((response) => {
          if (!response.ok) throw new Error("Aset hadiah tidak tersedia.");
          return response.blob();
        })
        .then(() => undefined)
        .catch(() => undefined);

    return Promise.allSettled([
      loadLetter(),
      warmImage(FINAL_GIFT.photoLeft),
      warmImage(FINAL_GIFT.photoRight),
      warmFile(FINAL_GIFT.model),
      warmFile(FINAL_GIFT.music),
    ]);
  }

  function handleMessage(event) {
    if (
      event.origin !== window.location.origin ||
      event.source !== frame?.contentWindow ||
      !event.data
    ) {
      return;
    }
    if (event.data.type === "l4u:locket-ready") {
      beginHandshake();
      return;
    }
    if (event.data.type === "l4u:locket-progress") {
      const progress = Number(event.data.progress);
      if (Number.isFinite(progress) && loadingText) {
        loadingText.textContent = `Menyiapkan locket… ${Math.round(progress)}%`;
      }
      return;
    }
    if (event.data.type === "l4u:locket-visual-ready") {
      visualReady = true;
      scope.clearInterval(payloadTimer);
      payloadTimer = null;
      loading?.classList.add("final-gift-loading-hidden");
      return;
    }
    if (event.data.type === "l4u:locket-error") showError();
  }

  function init() {
    applyGiftVolume(gameAudio.getVolume() ?? FINAL_GIFT.musicVolume, {
      syncGame: false,
    });
    scope.listen(openButton, "click", openGift);
    scope.listen(retryButton, "click", restartViewer);
    scope.listen(frame, "load", beginHandshake);
    scope.listen(window, "message", handleMessage);
    scope.listen(volumeSlider, "input", (event) => {
      applyGiftVolume(event.target.value);
    });
  }

  function dispose() {
    scope.clearInterval(payloadTimer);
    if (music) {
      music.pause();
      music.removeAttribute("src");
      music.load();
    }
    if (frame) frame.src = "about:blank";
    scope.dispose();
  }

  return { init, prepare, show, dispose };
}
