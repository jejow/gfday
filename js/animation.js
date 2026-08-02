async function decodeBitmapOnMain(source, bitmapOptions = undefined) {
  if ("createImageBitmap" in window) {
    if (source instanceof Blob) {
      return createImageBitmap(source, bitmapOptions);
    }
    const response = await fetch(source, { cache: "force-cache" });
    if (!response.ok) throw new Error(`Gagal membaca frame: ${source}`);
    return createImageBitmap(await response.blob(), bitmapOptions);
  }

  return new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl =
      source instanceof Blob ? URL.createObjectURL(source) : null;
    image.decoding = "async";
    image.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(image);
    };
    image.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error("Gagal membaca frame bitmap."));
    };
    image.src = objectUrl || source;
  });
}

const OPENING_RENDER_MAX_WIDTH = 1280;
const OPENING_RENDER_MAX_HEIGHT = 720;
const BITMAP_DECODE_TIMEOUT_MS = 15000;
const OPENING_TELEMETRY_INTERVAL_MS = 250;

export function yieldToMainThread() {
  if (typeof globalThis.scheduler?.yield === "function") {
    return globalThis.scheduler.yield();
  }
  if ("MessageChannel" in globalThis) {
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        channel.port2.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function closeBitmap(bitmap) {
  bitmap?.close?.();
}

export function nextFrameDeadline(timestamp, scheduledAt, frameDuration) {
  const lateness = Math.max(0, timestamp - scheduledAt);
  return lateness > frameDuration * 0.5
    ? timestamp + frameDuration
    : scheduledAt + frameDuration;
}

export function nextSequentialFrame(currentFrame, frameCount) {
  return (currentFrame + 1) % frameCount;
}

export function createBitmapDecoder({
  rasterize = false,
  resizeWidth = null,
  resizeHeight = null,
  maxConcurrency = 2,
} = {}) {
  const pending = new Map();
  let worker = null;
  let nextId = 1;
  const safeMaxConcurrency = Math.min(
    4,
    Math.max(1, Math.floor(Number(maxConcurrency) || 2)),
  );
  const canResize =
    Number.isFinite(resizeWidth) &&
    resizeWidth > 0 &&
    Number.isFinite(resizeHeight) &&
    resizeHeight > 0;
  const bitmapOptions = canResize
    ? {
        resizeWidth: Math.round(resizeWidth),
        resizeHeight: Math.round(resizeHeight),
        resizeQuality: "low",
      }
    : undefined;

  function rejectPending(message) {
    pending.forEach(({ reject, timeoutId }) => {
      globalThis.clearTimeout(timeoutId);
      reject(new Error(message));
    });
    pending.clear();
  }

  function ensureWorker() {
    if (worker || !("Worker" in window) || !("createImageBitmap" in window)) {
      return worker;
    }
    worker = new Worker(
      new URL("./bitmap-worker.js?v=modular-105", import.meta.url),
      {
      type: "module",
      },
    );
    worker.postMessage({
      type: "configure",
      maxConcurrency: safeMaxConcurrency,
    });
    worker.addEventListener("message", (event) => {
      const { id, bitmap, error } = event.data || {};
      const request = pending.get(id);
      if (!request) {
        closeBitmap(bitmap);
        return;
      }
      pending.delete(id);
      globalThis.clearTimeout(request.timeoutId);
      if (error) request.reject(new Error(error));
      else request.resolve(bitmap);
    });
    worker.addEventListener("error", () => {
      rejectPending("Worker decode gambar berhenti.");
      worker?.terminate();
      worker = null;
    });
    return worker;
  }

  function decode(source, { label = "" } = {}) {
    const activeWorker = ensureWorker();
    if (!activeWorker) {
      return decodeBitmapOnMain(source, bitmapOptions);
    }
    return new Promise((resolve, reject) => {
      const id = nextId++;
      const timeoutId = globalThis.setTimeout(() => {
        if (!pending.has(id)) return;
        rejectPending(
          `Decode gambar melewati ${BITMAP_DECODE_TIMEOUT_MS / 1000} detik.`,
        );
        worker?.terminate();
        worker = null;
      }, BITMAP_DECODE_TIMEOUT_MS);
      timeoutId?.unref?.();
      pending.set(id, { resolve, reject, timeoutId });
      const request = {
        id,
        label,
        rasterize,
        resizeWidth: bitmapOptions?.resizeWidth,
        resizeHeight: bitmapOptions?.resizeHeight,
      };
      if (source instanceof Blob) {
        request.blob = source;
      } else {
        request.url = new URL(source, document.baseURI).href;
      }
      activeWorker.postMessage(request);
    });
  }

  function release(bitmapOrBitmaps) {
    const bitmaps = (
      Array.isArray(bitmapOrBitmaps)
        ? bitmapOrBitmaps
        : [bitmapOrBitmaps]
    ).filter(Boolean);
    if (!bitmaps.length) return "none";
    if (worker) {
      try {
        // Transfer kepemilikan kembali ke worker. close() dan cleanup resource
        // GPU tidak lagi menahan paint utama ketika sequence dipangkas.
        worker.postMessage(
          { type: "release", bitmaps },
          bitmaps,
        );
        return "worker-transfer";
      } catch {
        // Fallback untuk browser yang menolak transfer ImageBitmap.
      }
    }
    bitmaps.forEach(closeBitmap);
    return "main-thread";
  }

  function reset() {
    worker?.terminate();
    worker = null;
    rejectPending("Decode gambar dibatalkan.");
  }

  return { decode, release, reset, dispose: reset };
}

function createBitmapCache({
  decoder,
  maxEntries,
  pinned = () => false,
}) {
  const entries = new Map();
  const closingBitmaps = new Set();
  let generation = 0;

  function load(key, url) {
    const existing = entries.get(key);
    if (existing) {
      existing.usedAt = performance.now();
      return existing.promise;
    }

    const requestedGeneration = generation;
    const entry = {
      bitmap: null,
      usedAt: performance.now(),
      promise: null,
    };
    entry.promise = decoder.decode(url)
      .then((bitmap) => {
        if (requestedGeneration !== generation) {
          decoder.release(bitmap);
          return null;
        }
        entry.bitmap = bitmap;
        prune();
        return bitmap;
      })
      .catch((error) => {
        entries.delete(key);
        if (error.message !== "Decode gambar dibatalkan.") {
          console.warn(error.message);
        }
        return null;
      });
    entries.set(key, entry);
    return entry.promise;
  }

  function get(key) {
    const entry = entries.get(key);
    if (!entry?.bitmap) return null;
    entry.usedAt = performance.now();
    return entry.bitmap;
  }

  function prune() {
    let decodedCount = 0;
    entries.forEach((entry) => {
      if (entry.bitmap) decodedCount++;
    });
    while (decodedCount > maxEntries) {
      let oldestKey = null;
      let oldestEntry = null;
      entries.forEach((entry, key) => {
        if (
          !entry.bitmap ||
          pinned(key) ||
          (oldestEntry && entry.usedAt >= oldestEntry.usedAt)
        ) {
          return;
        }
        oldestKey = key;
        oldestEntry = entry;
      });
      if (!oldestEntry) break;
      decoder.release(oldestEntry.bitmap);
      entries.delete(oldestKey);
      decodedCount--;
    }
  }

  function clear() {
    generation++;
    entries.forEach((entry) => {
      if (entry.bitmap) closingBitmaps.add(entry.bitmap);
    });
    entries.clear();
    decoder.release([...closingBitmaps]);
    closingBitmaps.clear();
    decoder.reset();
  }

  async function clearGradually(batchSize = 2) {
    generation++;
    entries.forEach((entry) => {
      if (entry.bitmap) closingBitmaps.add(entry.bitmap);
    });
    entries.clear();
    const safeBatchSize = Math.max(1, Math.floor(batchSize));
    while (closingBitmaps.size) {
      const batch = [];
      for (const bitmap of closingBitmaps) {
        closingBitmaps.delete(bitmap);
        batch.push(bitmap);
        if (batch.length >= safeBatchSize) break;
      }
      decoder.release(batch);
      if (closingBitmaps.size) {
        await yieldToMainThread();
      }
    }
    decoder.reset();
  }

  function retain(key) {
    generation++;
    const released = [];
    entries.forEach((entry, entryKey) => {
      if (entryKey !== key) {
        if (entry.bitmap) released.push(entry.bitmap);
        entries.delete(entryKey);
      }
    });
    decoder.release(released);
    decoder.reset();
  }

  function cancelPending() {
    generation++;
    entries.forEach((entry, key) => {
      if (!entry.bitmap) entries.delete(key);
    });
    decoder.reset();
  }

  function stats() {
    let cached = 0;
    let pending = 0;
    entries.forEach((entry) => {
      if (entry.bitmap) cached++;
      else pending++;
    });
    return { cached, pending };
  }

  return {
    load,
    get,
    clear,
    clearGradually,
    retain,
    cancelPending,
    stats,
  };
}

export function createOpeningSequencePlayer({
  lifecycle,
  canvas,
  frames,
  fps = 11,
  decodeAhead = 6,
  maxLoops = 1,
  cacheAllFrames = false,
  preSizedFrames = false,
  resolveFrameSource = (_index, source) => source,
  onFirstFrameDrawn = () => {},
}) {
  const scope = lifecycle.child("opening-sequence");
  const context = canvas?.getContext("2d", { alpha: false });
  const requiresRuntimeResize = !preSizedFrames;
  const decoder = createBitmapDecoder({
    rasterize: requiresRuntimeResize,
    resizeWidth: requiresRuntimeResize ? OPENING_RENDER_MAX_WIDTH : null,
    resizeHeight: requiresRuntimeResize ? OPENING_RENDER_MAX_HEIGHT : null,
    // Dua worker slot tersedia untuk mode runway. Pada opening produksi,
    // prepare() tetap menunggu setiap frame secara berurutan dan caller dapat
    // memilih cache penuh agar tidak ada decode selama playback.
    maxConcurrency: 2,
  });
  const cache = createBitmapCache({
    decoder,
    // Dalam mode runway, frame 0-1 dipin agar seam kembali ke awal siap.
    // Mode cache penuh menahan semua frame sampai transisi selesai.
    maxEntries: cacheAllFrames ? frames.length : decodeAhead + 4,
    pinned: (key) => !cacheAllFrames && (key === 0 || key === 1),
  });
  const frameDuration = 1000 / fps;
  let running = false;
  let nextFrameAt = 0;
  let displayedFrameCount = 0;
  let renderedFrame = -1;
  let heldFrame = -1;
  let frameRequest = null;
  let fullyPrepared = false;
  let firstFramePresented = false;
  let lastTelemetryAt = Number.NEGATIVE_INFINITY;
  let successfulDrawTimestamps = [];
  let lateFrameCount = 0;
  let maxFrameLateness = 0;
  let waitingFrame = -1;
  let waitingFrameStartedAt = 0;
  let decodeStallCount = 0;
  let maxDecodeStallMs = 0;
  let totalDecodeStallMs = 0;
  let frameReleasePromise = null;

  function publishRuntimeStats(
    timestamp = performance.now(),
    { force = false } = {},
  ) {
    if (!canvas) return;
    if (
      !force &&
      timestamp - lastTelemetryAt < OPENING_TELEMETRY_INTERVAL_MS
    ) {
      return;
    }
    lastTelemetryAt = timestamp;
    const { cached, pending } = cache.stats();
    canvas.dataset.cachedFrames = String(cached);
    canvas.dataset.pendingFrames = String(pending);
    if (renderedFrame >= 0) {
      canvas.dataset.renderedFrame = String(renderedFrame);
    }
    const firstDrawAt = successfulDrawTimestamps[0];
    const lastDrawAt = successfulDrawTimestamps.at(-1);
    const effectiveFps =
      successfulDrawTimestamps.length > 1 && lastDrawAt > firstDrawAt
        ? ((successfulDrawTimestamps.length - 1) * 1000) /
          (lastDrawAt - firstDrawAt)
        : 0;
    canvas.dataset.renderedFrames = String(displayedFrameCount);
    canvas.dataset.lateFrames = String(lateFrameCount);
    canvas.dataset.maxFrameLatenessMs = maxFrameLateness.toFixed(1);
    canvas.dataset.effectiveFps = effectiveFps.toFixed(2);
    canvas.dataset.decodeStallCount = String(decodeStallCount);
    canvas.dataset.maxDecodeStallMs = maxDecodeStallMs.toFixed(1);
    canvas.dataset.totalDecodeStallMs = totalDecodeStallMs.toFixed(1);
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const frameToRestore = heldFrame >= 0 ? heldFrame : renderedFrame;
    const scale = Math.min(
      1,
      OPENING_RENDER_MAX_WIDTH / rect.width,
      OPENING_RENDER_MAX_HEIGHT / rect.height,
    );
    const width = Math.max(1, Math.round(rect.width * scale));
    const height = Math.max(1, Math.round(rect.height * scale));
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    if (context) context.imageSmoothingEnabled = false;
    renderedFrame = -1;
    if (frameToRestore >= 0) {
      drawCover(cache.get(frameToRestore));
      renderedFrame = frameToRestore;
    }
  }

  function drawCover(bitmap) {
    if (!context || !canvas || !bitmap) return false;
    const scale = Math.max(
      canvas.width / bitmap.width,
      canvas.height / bitmap.height,
    );
    const width = bitmap.width * scale;
    const height = bitmap.height * scale;
    context.drawImage(
      bitmap,
      (canvas.width - width) / 2,
      (canvas.height - height) / 2,
      width,
      height,
    );
    if (!firstFramePresented) {
      firstFramePresented = true;
      onFirstFrameDrawn();
    }
    return true;
  }

  function loadAround(frameIndex) {
    if (!frames.length) return;
    for (let offset = 0; offset <= decodeAhead; offset++) {
      const index = (frameIndex + offset) % frames.length;
      void cache.load(index, resolveFrameSource(index, frames[index]));
    }
  }

  function hold() {
    running = false;
    frameRequest = null;
    heldFrame = renderedFrame;
    if (canvas) {
      canvas.dataset.playing = "false";
      canvas.dataset.animationState = "held";
    }
    if (heldFrame >= 0) cache.retain(heldFrame);
    else cache.clear();
    publishRuntimeStats(performance.now(), { force: true });
  }

  function freeze() {
    if (!canvas) return;
    running = false;
    scope.cancelAnimationFrame(frameRequest);
    frameRequest = null;
    heldFrame = renderedFrame;
    canvas.dataset.playing = "false";
    canvas.dataset.animationState = "held";
    // Pertahankan bitmap dan piksel terakhir di canvas. Hanya batalkan hasil
    // decode yang belum selesai agar tidak bertabrakan dengan raster scene 1.
    cache.cancelPending();
    publishRuntimeStats(performance.now(), { force: true });
  }

  function releaseFrozenFrames({
    gradual = true,
    batchSize = 1,
  } = {}) {
    if (frameReleasePromise) return frameReleasePromise;
    if (running) freeze();
    const release = gradual
      ? cache.clearGradually(batchSize)
      : Promise.resolve(cache.clear());
    fullyPrepared = false;
    if (canvas) canvas.dataset.animationState = "frozen-released";
    publishRuntimeStats(performance.now(), { force: true });
    frameReleasePromise = Promise.resolve(release).finally(() => {
      frameReleasePromise = null;
      publishRuntimeStats(performance.now(), { force: true });
    });
    return frameReleasePromise;
  }

  function tick(timestamp) {
    frameRequest = null;
    if (!running || !context) return;
    if (timestamp >= nextFrameAt) {
      if (displayedFrameCount >= frames.length * maxLoops) {
        hold();
        return;
      }

      const frameIndex = nextSequentialFrame(renderedFrame, frames.length);
      if (!fullyPrepared) loadAround(frameIndex);
      const bitmap = cache.get(frameIndex);
      if (bitmap) {
        const lateness = Math.max(0, timestamp - nextFrameAt);
        if (lateness > frameDuration * 0.5) {
          lateFrameCount++;
          maxFrameLateness = Math.max(maxFrameLateness, lateness);
        }
        if (waitingFrame === frameIndex) {
          const stallDuration = timestamp - waitingFrameStartedAt;
          decodeStallCount++;
          maxDecodeStallMs = Math.max(maxDecodeStallMs, stallDuration);
          totalDecodeStallMs += stallDuration;
        }
        waitingFrame = -1;
        waitingFrameStartedAt = 0;
        drawCover(bitmap);
        renderedFrame = frameIndex;
        displayedFrameCount++;
        successfulDrawTimestamps.push(timestamp);
        const cutoff = timestamp - 3000;
        while (
          successfulDrawTimestamps.length > 2 &&
          successfulDrawTimestamps[0] < cutoff
        ) {
          successfulDrawTimestamps.shift();
        }
        nextFrameAt = nextFrameDeadline(
          timestamp,
          nextFrameAt,
          frameDuration,
        );
      } else {
        if (waitingFrame !== frameIndex) {
          waitingFrame = frameIndex;
          waitingFrameStartedAt = timestamp;
        }
        nextFrameAt = timestamp + Math.min(16, frameDuration);
      }
      publishRuntimeStats(timestamp);
    }
    frameRequest = scope.animationFrame(tick);
  }

  async function prepare({
    onProgress = () => {},
    signal = null,
  } = {}) {
    const throwIfAborted = () => {
      if (!signal?.aborted) return;
      const error = new Error("Persiapan opening dibatalkan.");
      error.name = "AbortError";
      throw error;
    };
    const cancelPending = () => cache.cancelPending();
    signal?.addEventListener("abort", cancelPending, { once: true });
    resize();
    try {
      throwIfAborted();
      const prepareCount = cacheAllFrames
        ? frames.length
        : Math.min(decodeAhead + 1, frames.length);
      let loadedEveryFrame = true;
      if (cacheAllFrames) {
        for (let index = 0; index < prepareCount; index++) {
          throwIfAborted();
          if (
            !(
              await cache.load(
                index,
                resolveFrameSource(index, frames[index]),
              )
            )
          ) {
            loadedEveryFrame = false;
          }
          throwIfAborted();
          onProgress({
            done: index + 1,
            total: prepareCount,
          });
        }
      } else {
        const preparedFrames = await Promise.all(
          Array.from(
            { length: prepareCount },
            (_, index) =>
              cache.load(
                index,
                resolveFrameSource(index, frames[index]),
              ),
          ),
        );
        throwIfAborted();
        loadedEveryFrame = preparedFrames.every(Boolean);
        onProgress({
          done: preparedFrames.length,
          total: prepareCount,
        });
      }
      fullyPrepared = cacheAllFrames && loadedEveryFrame;
      const firstFrame = cache.get(0);
      if (firstFrame) drawCover(firstFrame);
      publishRuntimeStats(performance.now(), { force: true });
    } finally {
      signal?.removeEventListener("abort", cancelPending);
    }
  }

  function start() {
    if (!canvas || !context || running) return;
    resize();
    running = true;
    const startedAt = performance.now();
    const firstFrame = cache.get(0);
    if (firstFrame) drawCover(firstFrame);
    renderedFrame = firstFrame ? 0 : -1;
    displayedFrameCount = firstFrame ? 1 : 0;
    nextFrameAt = startedAt + frameDuration;
    heldFrame = -1;
    successfulDrawTimestamps = firstFrame ? [startedAt] : [];
    lateFrameCount = 0;
    maxFrameLateness = 0;
    waitingFrame = -1;
    waitingFrameStartedAt = 0;
    decodeStallCount = 0;
    maxDecodeStallMs = 0;
    totalDecodeStallMs = 0;
    canvas.dataset.playing = "true";
    canvas.dataset.animationSrc = "jpg-sequence";
    canvas.dataset.animationState = "playing";
    canvas.dataset.framePacing = "sequential-no-skip";
    canvas.dataset.fps = String(fps);
    canvas.dataset.totalFrames = String(frames.length);
    publishRuntimeStats(performance.now(), { force: true });
    frameRequest = scope.animationFrame(tick);
  }

  function stop({ release = true, gradualRelease = false } = {}) {
    running = false;
    scope.cancelAnimationFrame(frameRequest);
    frameRequest = null;
    renderedFrame = -1;
    displayedFrameCount = 0;
    nextFrameAt = 0;
    heldFrame = -1;
    lastTelemetryAt = Number.NEGATIVE_INFINITY;
    successfulDrawTimestamps = [];
    lateFrameCount = 0;
    maxFrameLateness = 0;
    waitingFrame = -1;
    waitingFrameStartedAt = 0;
    decodeStallCount = 0;
    maxDecodeStallMs = 0;
    totalDecodeStallMs = 0;
    if (canvas) {
      canvas.dataset.playing = "false";
      delete canvas.dataset.animationSrc;
      delete canvas.dataset.animationState;
      delete canvas.dataset.framePacing;
      delete canvas.dataset.renderedFrame;
      delete canvas.dataset.renderedFrames;
      delete canvas.dataset.lateFrames;
      delete canvas.dataset.maxFrameLatenessMs;
      delete canvas.dataset.effectiveFps;
      delete canvas.dataset.decodeStallCount;
      delete canvas.dataset.maxDecodeStallMs;
      delete canvas.dataset.totalDecodeStallMs;
      delete canvas.dataset.totalFrames;
      canvas.dataset.cachedFrames = "0";
      canvas.dataset.pendingFrames = "0";
      context?.clearRect(0, 0, canvas.width, canvas.height);
    }
    const releasePromise =
      release && gradualRelease
        ? cache.clearGradually()
        : Promise.resolve(release ? cache.clear() : undefined);
    fullyPrepared = false;
    return releasePromise;
  }

  scope.listen(window, "resize", resize);

  function dispose() {
    stop();
    decoder.dispose();
    scope.dispose();
  }

  return {
    prepare,
    start,
    freeze,
    releaseFrozenFrames,
    stop,
    dispose,
  };
}
