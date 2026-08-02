import {
  createBitmapDecoder,
  nextSequentialFrame,
  yieldToMainThread,
} from "./animation.js?v=modular-105";
import {
  getCharacterChunkCacheName,
  loadBinaryAsset,
  releaseBinaryAsset,
} from "./preloader.js?v=modular-105";

const CHARACTER_RESTART_RUNWAY_MAX_FRAMES = 8;
const CHARACTER_CACHE_HEADROOM_FRAMES = 4;
const CHARACTER_TELEMETRY_INTERVAL_MS = 250;
const CHARACTER_CHUNK_FORMAT = "mica-png-sequence-chunk-v1";
export const CHARACTER_FRAME_EARLY_TOLERANCE_MS = 1.5;
const CHARACTER_RECOVERY_BACKLOG_FRAMES = 2.5;
const CHARACTER_HARD_STALL_RESET_FRAMES = 4;

export function getCharacterCachePlan({
  decodeAhead = 18,
  maxCachedFramesPerMode = 32,
} = {}) {
  const requestedDecodeAhead = Number(decodeAhead);
  const requestedCacheLimit = Number(maxCachedFramesPerMode);
  const safeDecodeAhead = Math.max(
    2,
    Math.floor(
      Number.isFinite(requestedDecodeAhead) ? requestedDecodeAhead : 18,
    ),
  );
  const activeWindowFrames = safeDecodeAhead + 1;
  const restartRunwayFrames = Math.min(
    CHARACTER_RESTART_RUNWAY_MAX_FRAMES,
    activeWindowFrames,
  );
  const minimumCacheLimit =
    restartRunwayFrames +
    activeWindowFrames +
    CHARACTER_CACHE_HEADROOM_FRAMES;
  const safeCacheLimit = Math.max(
    minimumCacheLimit,
    Math.floor(
      Number.isFinite(requestedCacheLimit) ? requestedCacheLimit : 32,
    ),
  );
  return {
    safeDecodeAhead,
    activeWindowFrames,
    restartRunwayFrames,
    safeCacheLimit,
  };
}

export function accumulateCharacterFrameTime(
  accumulator,
  elapsed,
  frameDuration,
) {
  const safeDuration = Math.max(1, Number(frameDuration) || 1);
  const safeAccumulator = Math.max(
    -CHARACTER_FRAME_EARLY_TOLERANCE_MS,
    Number(accumulator) || 0,
  );
  const safeElapsed = Math.max(0, Number(elapsed) || 0);
  if (safeElapsed > safeDuration * CHARACTER_HARD_STALL_RESET_FRAMES) {
    // Setelah tab/renderer benar-benar berhenti, tampilkan tepat satu frame
    // dan mulai fase baru. Backlog ratusan frame tidak pernah dikejar.
    return safeDuration;
  }
  return Math.min(
    safeDuration * CHARACTER_RECOVERY_BACKLOG_FRAMES,
    safeAccumulator + safeElapsed,
  );
}

export function isCharacterFrameDue(accumulator, frameDuration) {
  const safeDuration = Math.max(1, Number(frameDuration) || 1);
  return (
    Number(accumulator) >=
    safeDuration - CHARACTER_FRAME_EARLY_TOLERANCE_MS
  );
}

export function consumeCharacterFrameTime(accumulator, frameDuration) {
  const safeDuration = Math.max(1, Number(frameDuration) || 1);
  return Math.max(
    -CHARACTER_FRAME_EARLY_TOLERANCE_MS,
    (Number(accumulator) || 0) - safeDuration,
  );
}

export function getRetainedCharacterChunks({
  frameIndex,
  frameCount,
  chunkSize,
}) {
  const safeFrameCount = Math.max(1, Math.floor(Number(frameCount) || 1));
  const safeChunkSize = Math.max(1, Math.floor(Number(chunkSize) || 1));
  const chunkCount = Math.ceil(safeFrameCount / safeChunkSize);
  const safeFrame =
    ((Math.floor(Number(frameIndex) || 0) % safeFrameCount) +
      safeFrameCount) %
    safeFrameCount;
  const current = Math.floor(safeFrame / safeChunkSize);
  return new Set([0, current, (current + 1) % chunkCount]);
}

async function parseChunk(blob, url, contract, mode, chunkIndex) {
  if (!(blob instanceof Blob) || blob.size < 4) {
    throw new Error(`Chunk sequence terlalu pendek: ${url}`);
  }

  const view = new DataView(await blob.slice(0, 4).arrayBuffer());
  const headerLength = view.getUint32(0, true);
  const payloadOffset = 4 + headerLength;
  if (payloadOffset > blob.size) {
    throw new Error(`Header chunk sequence rusak: ${url}`);
  }

  const header = JSON.parse(
    new TextDecoder().decode(
      await blob.slice(4, payloadOffset).arrayBuffer(),
    ),
  );
  const expectedStart = chunkIndex * contract.chunkSize;
  const expectedCount = Math.min(
    contract.chunkSize,
    contract.frameCount - expectedStart,
  );
  if (
    header.format !== CHARACTER_CHUNK_FORMAT ||
    header.mode !== mode ||
    header.chunkIndex !== chunkIndex ||
    header.chunkSize !== contract.chunkSize ||
    header.startFrame !== expectedStart ||
    header.totalFrames !== contract.frameCount ||
    !Array.isArray(header.frames) ||
    header.frames.length !== expectedCount
  ) {
    throw new Error(`Kontrak chunk sequence tidak sah: ${url}`);
  }

  let expectedOffset = 0;
  header.frames.forEach((frame, localIndex) => {
    const globalIndex = expectedStart + localIndex;
    const offset = Number(frame.offset);
    const length = Number(frame.length);
    if (
      frame.index !== globalIndex ||
      typeof frame.name !== "string" ||
      !Number.isSafeInteger(offset) ||
      !Number.isSafeInteger(length) ||
      offset !== expectedOffset ||
      length <= 0 ||
      payloadOffset + offset + length > blob.size
    ) {
      throw new Error(
        `Metadata chunk sequence tidak sah: ${url}#${globalIndex}`,
      );
    }
    expectedOffset += length;
  });
  if (payloadOffset + expectedOffset !== blob.size) {
    throw new Error(`Payload chunk tidak contiguous sampai EOF: ${url}`);
  }
  return {
    blob,
    payloadOffset,
    frames: header.frames,
    url,
    chunkIndex,
    startFrame: expectedStart,
  };
}

export function createCharacterSequencePlayer({
  lifecycle,
  target,
  packs,
  fps = 24,
  decodeConcurrency = 4,
  decodeAhead = 18,
  maxCachedFramesPerMode = 32,
}) {
  const scope = lifecycle.child("mica-image-sequence");
  const context = target?.getContext?.("2d", {
    alpha: true,
    desynchronized: true,
  });
  const decoder = createBitmapDecoder({
    // Decode tetap memakai representasi PNG yang hemat memory. Hanya cleanup
    // ImageBitmap yang ditransfer kembali ke worker agar main thread tidak
    // menanggung resource destruction.
    maxConcurrency: decodeConcurrency,
  });
  const decoded = {
    idle: new Map(),
    talk: new Map(),
  };
  const frameDuration = 1000 / fps;
  const {
    safeDecodeAhead,
    restartRunwayFrames,
    safeCacheLimit,
  } = getCharacterCachePlan({
    decodeAhead,
    maxCachedFramesPerMode,
  });
  let loadedPacks = null;
  const loadedChunks = {
    idle: new Map(),
    talk: new Map(),
  };
  const desiredChunks = {
    idle: new Set([0]),
    talk: new Set([0]),
  };
  const activeDecodeTasks = new Set();
  let decodeQueue = [];
  let activeDecodes = 0;
  let mode = "idle";
  let running = false;
  let renderedFrame = -1;
  let renderedFrameCount = 0;
  let lateFrameCount = 0;
  let maxFrameLateness = 0;
  let successfulDrawTimestamps = [];
  let waitingFrame = -1;
  let waitingFrameStartedAt = 0;
  let decodeStallCount = 0;
  let maxDecodeStallMs = 0;
  let totalDecodeStallMs = 0;
  let lastAnimationTimestamp = 0;
  let frameAccumulator = 0;
  let frameRequest = null;
  let preparePromise = null;
  let runwayWarmPromise = null;
  let prepared = false;
  let generation = 0;
  let chunkWindowKey = "";
  let lastCacheTelemetryAt = Number.NEGATIVE_INFINITY;
  let lastPlaybackTelemetryAt = Number.NEGATIVE_INFINITY;

  if (context) {
    context.imageSmoothingEnabled = true;
    // Setiap PNG adalah frame penuh dengan alpha. Mode copy mengganti seluruh
    // canvas dalam satu operasi sehingga tidak perlu clearRect + draw terpisah
    // pada setiap tick 24 FPS.
    context.globalCompositeOperation = "copy";
  }

  function setDecodeState(state, duration = null) {
    if (!target) return;
    target.dataset.decodeState = state;
    if (Number.isFinite(duration)) {
      target.dataset.prepareDurationMs = duration.toFixed(1);
    }
  }

  function frameCount(nextMode = mode) {
    return loadedPacks?.[nextMode]?.frameCount || 0;
  }

  function publishChunkStats() {
    if (!target) return;
    let residentChunks = 0;
    let pendingChunks = 0;
    let leasedChunks = 0;
    let residentChunkBytes = 0;
    for (const nextMode of ["idle", "talk"]) {
      loadedChunks[nextMode].forEach((entry) => {
        if (entry.pack) {
          residentChunks++;
          residentChunkBytes += entry.pack.blob.size;
        } else {
          pendingChunks++;
        }
        if (entry.leases > 0) leasedChunks++;
      });
    }
    target.dataset.residentChunks = String(residentChunks);
    target.dataset.pendingChunks = String(pendingChunks);
    target.dataset.leasedChunks = String(leasedChunks);
    target.dataset.residentChunkBytes = String(residentChunkBytes);
  }

  function publishCacheStats(force = false) {
    if (!target) return;
    const now = performance.now();
    if (
      !force &&
      now - lastCacheTelemetryAt < CHARACTER_TELEMETRY_INTERVAL_MS
    ) {
      return;
    }
    lastCacheTelemetryAt = now;
    let cachedFrames = 0;
    for (const nextMode of ["idle", "talk"]) {
      for (const entry of decoded[nextMode].values()) {
        if (entry.bitmap) cachedFrames++;
      }
    }
    target.dataset.cachedFrames = String(cachedFrames);
    target.dataset.pendingFrames = String(
      decodeQueue.length + activeDecodes,
    );
    publishChunkStats();
  }

  function normalizePackContracts() {
    return Object.fromEntries(
      ["idle", "talk"].map((nextMode) => {
        const candidate = packs?.[nextMode];
        const frameCountValue = Math.floor(
          Number(candidate?.frameCount),
        );
        const chunkSize = Math.floor(Number(candidate?.chunkSize));
        const urls = Array.isArray(candidate?.urls)
          ? [...candidate.urls]
          : [];
        const expectedChunks = Math.ceil(frameCountValue / chunkSize);
        if (
          !Number.isSafeInteger(frameCountValue) ||
          frameCountValue <= 0 ||
          !Number.isSafeInteger(chunkSize) ||
          chunkSize <= 0 ||
          urls.length !== expectedChunks ||
          urls.some((url) => typeof url !== "string" || !url)
        ) {
          throw new Error(
            `Konfigurasi chunk animasi ${nextMode} tidak sah.`,
          );
        }
        return [
          nextMode,
          {
            frameCount: frameCountValue,
            chunkSize,
            urls,
          },
        ];
      }),
    );
  }

  function releaseChunkEntry(nextMode, chunkIndex, entry) {
    if (
      entry.leases > 0 ||
      entry.waiters > 0 ||
      loadedChunks[nextMode].get(chunkIndex) !== entry
    ) {
      return false;
    }
    loadedChunks[nextMode].delete(chunkIndex);
    entry.pack = null;
    releaseBinaryAsset(entry.url);
    return true;
  }

  function evictChunks(nextMode, { force = false } = {}) {
    loadedChunks[nextMode].forEach((entry, chunkIndex) => {
      if (!force && desiredChunks[nextMode].has(chunkIndex)) return;
      releaseChunkEntry(nextMode, chunkIndex, entry);
    });
    publishChunkStats();
  }

  function createChunkEntry(nextMode, requestedChunkIndex) {
    const contract = loadedPacks?.[nextMode];
    if (!contract?.urls.length) return null;
    const chunkIndex =
      ((requestedChunkIndex % contract.urls.length) +
        contract.urls.length) %
      contract.urls.length;
    const existing = loadedChunks[nextMode].get(chunkIndex);
    if (existing) return existing;

    const url = contract.urls[chunkIndex];
    const activeGeneration = generation;
    const entry = {
      url,
      chunkIndex,
      pack: null,
      leases: 0,
      waiters: 0,
      promise: null,
    };
    loadedChunks[nextMode].set(chunkIndex, entry);
    entry.promise = loadBinaryAsset(url, {
      persistentCacheName: getCharacterChunkCacheName(),
    })
      .then((blob) =>
        parseChunk(blob, url, contract, nextMode, chunkIndex),
      )
      .then((pack) => {
        if (
          activeGeneration !== generation ||
          loadedChunks[nextMode].get(chunkIndex) !== entry
        ) {
          if (loadedChunks[nextMode].get(chunkIndex) === entry) {
            loadedChunks[nextMode].delete(chunkIndex);
          }
          releaseBinaryAsset(url);
          publishChunkStats();
          return null;
        }
        entry.pack = pack;
        publishChunkStats();
        return pack;
      })
      .catch((error) => {
        if (loadedChunks[nextMode].get(chunkIndex) === entry) {
          loadedChunks[nextMode].delete(chunkIndex);
        }
        releaseBinaryAsset(url);
        publishChunkStats();
        throw error;
      });
    publishChunkStats();
    return entry;
  }

  async function acquireChunk(nextMode, chunkIndex) {
    const entry = createChunkEntry(nextMode, chunkIndex);
    if (!entry) return null;
    entry.waiters++;
    publishChunkStats();
    try {
      const pack = entry.pack || await entry.promise;
      if (
        !pack ||
        loadedChunks[nextMode].get(entry.chunkIndex) !== entry
      ) {
        return null;
      }
      entry.leases++;
      let released = false;
      return {
        pack,
        release() {
          if (released) return;
          released = true;
          entry.leases = Math.max(0, entry.leases - 1);
          evictChunks(nextMode);
        },
      };
    } finally {
      entry.waiters = Math.max(0, entry.waiters - 1);
      evictChunks(nextMode);
    }
  }

  function warmChunk(nextMode, chunkIndex) {
    const entry = createChunkEntry(nextMode, chunkIndex);
    if (!entry) return Promise.resolve(null);
    return entry.promise;
  }

  function updateChunkWindow(nextMode, frameIndex) {
    const contract = loadedPacks?.[nextMode];
    if (!contract) return;
    const currentChunk = Math.floor(
      Math.max(0, frameIndex) / contract.chunkSize,
    );
    const nextKey = `${nextMode}:${currentChunk}`;
    if (chunkWindowKey === nextKey) return;
    chunkWindowKey = nextKey;
    const activeGeneration = generation;
    for (const candidateMode of ["idle", "talk"]) {
      desiredChunks[candidateMode] =
        candidateMode === nextMode
          ? getRetainedCharacterChunks({
              frameIndex,
              frameCount: frameCount(candidateMode),
              chunkSize: loadedPacks[candidateMode].chunkSize,
            })
          : new Set([0]);
      desiredChunks[candidateMode].forEach((chunkIndex) => {
        void warmChunk(candidateMode, chunkIndex).catch((error) => {
          if (activeGeneration === generation) console.warn(error.message);
        });
      });
      evictChunks(candidateMode);
    }
  }

  async function readPacks(activeGeneration) {
    const result = normalizePackContracts();
    if (activeGeneration !== generation) return null;
    loadedPacks = result;
    desiredChunks.idle = new Set([0]);
    desiredChunks.talk = new Set([0]);
    await Promise.all([
      warmChunk("idle", 0),
      warmChunk("talk", 0),
    ]);
    if (activeGeneration !== generation) return null;
    return result;
  }

  function prune(nextMode) {
    let cachedCount = 0;
    decoded[nextMode].forEach((entry) => {
      if (entry.bitmap) cachedCount++;
    });
    if (cachedCount <= safeCacheLimit) return;

    // Dialogue switches talk/idle from frame 0 on every line. Eight resident
    // frames provide a 333 ms runway at 24 FPS while leaving enough room for
    // the complete 19-frame rolling decode window. Pinning all 19 initial
    // frames made the rolling window exceed a 32-frame cache and caused
    // repeated decode/evict stalls that looked like slow motion.
    const protectedLimit = Math.min(
      restartRunwayFrames,
      frameCount(nextMode),
    );
    const currentFrame =
      nextMode === mode && renderedFrame >= 0 ? renderedFrame : -1;
    const followingFrame =
      currentFrame >= 0
        ? nextSequentialFrame(currentFrame, frameCount(nextMode))
        : -1;
    let remaining = cachedCount - safeCacheLimit;
    while (remaining > 0) {
      let oldestIndex = -1;
      let oldestEntry = null;
      decoded[nextMode].forEach((entry, index) => {
        if (
          !entry.bitmap ||
          index < protectedLimit ||
          index === currentFrame ||
          index === followingFrame ||
          (oldestEntry && entry.usedAt >= oldestEntry.usedAt)
        ) {
          return;
        }
        oldestIndex = index;
        oldestEntry = entry;
      });
      if (!oldestEntry) break;
      decoder.release(oldestEntry.bitmap);
      decoded[nextMode].delete(oldestIndex);
      remaining--;
    }
    publishCacheStats();
  }

  async function decodeJob(job) {
    const {
      nextMode,
      index,
      entry,
      activeGeneration,
    } = job;
    let chunkLease = null;
    try {
      if (activeGeneration !== generation) return null;
      const contract = loadedPacks?.[nextMode];
      if (!contract) return null;
      const chunkIndex = Math.floor(index / contract.chunkSize);
      chunkLease = await acquireChunk(nextMode, chunkIndex);
      if (!chunkLease || activeGeneration !== generation) return null;
      const frame = chunkLease.pack.frames[index - chunkLease.pack.startFrame];
      if (!frame || frame.index !== index) {
        throw new Error(
          `Frame ${nextMode}/${index} tidak ada di chunk ${chunkIndex}.`,
        );
      }
      const start = chunkLease.pack.payloadOffset + frame.offset;
      const end = start + frame.length;
      if (
        start < chunkLease.pack.payloadOffset ||
        end > chunkLease.pack.blob.size
      ) {
        throw new Error(
          `Offset frame sequence tidak sah: ${nextMode}/${frame.name}`,
        );
      }

      const blob = chunkLease.pack.blob.slice(start, end, "image/png");
      const bitmap = await decoder.decode(blob, {
        label: `${nextMode}/${frame.name}`,
      });
      if (activeGeneration !== generation) {
        decoder.release(bitmap);
        return null;
      }
      entry.bitmap = bitmap;
      entry.usedAt = performance.now();
      prune(nextMode);
      return bitmap;
    } catch (error) {
      if (activeGeneration === generation) {
        decoded[nextMode].delete(index);
        console.warn(error.message);
      }
      return null;
    } finally {
      entry.resolve?.(entry.bitmap);
      entry.resolve = null;
      chunkLease?.release();
    }
  }

  function pumpDecodeQueue() {
    while (
      activeDecodes < decodeConcurrency &&
      decodeQueue.length > 0
    ) {
      const job = decodeQueue.shift();
      if (
        job.activeGeneration !== generation ||
        decoded[job.nextMode].get(job.index) !== job.entry
      ) {
        job.entry.resolve?.(null);
        job.entry.resolve = null;
        continue;
      }

      activeDecodes++;
      const task = decodeJob(job);
      activeDecodeTasks.add(task);
      void task.finally(() => {
        activeDecodeTasks.delete(task);
        activeDecodes--;
        publishCacheStats();
        pumpDecodeQueue();
      });
    }
    publishCacheStats();
  }

  function promoteQueuedFrame(nextMode, index, entry) {
    const queuedIndex = decodeQueue.findIndex(
      (job) =>
        job.nextMode === nextMode &&
        job.index === index &&
        job.entry === entry,
    );
    if (queuedIndex <= 0) return;
    const [job] = decodeQueue.splice(queuedIndex, 1);
    decodeQueue.unshift(job);
  }

  function loadFrame(
    nextMode,
    requestedIndex,
    { priority = false } = {},
  ) {
    const pack = loadedPacks?.[nextMode];
    if (!pack?.frameCount) return Promise.resolve(null);
    const index =
      ((requestedIndex % pack.frameCount) + pack.frameCount) %
      pack.frameCount;
    const existing = decoded[nextMode].get(index);
    if (existing) {
      existing.usedAt = performance.now();
      if (priority && !existing.bitmap) {
        promoteQueuedFrame(nextMode, index, existing);
      }
      return existing.promise;
    }

    let resolveEntry = null;
    const promise = new Promise((resolve) => {
      resolveEntry = resolve;
    });
    const entry = {
      bitmap: null,
      promise,
      resolve: resolveEntry,
      usedAt: performance.now(),
    };
    decoded[nextMode].set(index, entry);
    const job = {
      nextMode,
      index,
      entry,
      activeGeneration: generation,
    };
    if (priority) decodeQueue.unshift(job);
    else decodeQueue.push(job);
    pumpDecodeQueue();
    return promise;
  }

  function loadAround(nextMode, frameIndex) {
    const total = frameCount(nextMode);
    if (!total) return;
    updateChunkWindow(nextMode, frameIndex);
    void loadFrame(nextMode, frameIndex, { priority: true });
    for (let offset = 1; offset <= safeDecodeAhead; offset++) {
      void loadFrame(nextMode, (frameIndex + offset) % total);
    }
  }

  async function warmPlaybackWindows(activeGeneration) {
    for (const nextMode of ["idle", "talk"]) {
      const total = frameCount(nextMode);
      // Isi seluruh budget 32 bitmap per mode ketika prolog masih menutup
      // scene. Rolling decoder tetap hanya melihat 18 frame ke depan saat
      // playback, tetapi runway awal yang penuh memberinya waktu lebih panjang
      // menghadapi CPU contention tanpa mengubah 24 FPS atau kualitas PNG.
      const end = Math.min(safeCacheLimit - 1, total - 1);
      for (let index = restartRunwayFrames; index <= end; index++) {
        if (activeGeneration !== generation || !loadedPacks) return;
        await yieldToMainThread();
        await loadFrame(nextMode, index);
      }
    }
    if (activeGeneration === generation) publishCacheStats(true);
  }

  function drawFrame(frameIndex) {
    if (!context || !target) return false;
    const entry = decoded[mode]?.get(frameIndex);
    if (!entry?.bitmap) return false;
    entry.usedAt = performance.now();
    if (
      entry.bitmap.width === target.width &&
      entry.bitmap.height === target.height
    ) {
      context.drawImage(entry.bitmap, 0, 0);
    } else {
      context.drawImage(entry.bitmap, 0, 0, target.width, target.height);
    }
    return true;
  }

  function publishPlaybackStats(
    timestamp = performance.now(),
    { force = false } = {},
  ) {
    if (!target) return;
    if (
      !force &&
      timestamp - lastPlaybackTelemetryAt <
        CHARACTER_TELEMETRY_INTERVAL_MS
    ) {
      return;
    }
    lastPlaybackTelemetryAt = timestamp;
    const cadenceDuration =
      successfulDrawTimestamps.length > 1
        ? successfulDrawTimestamps.at(-1) - successfulDrawTimestamps[0]
        : 0;
    const effectiveFps =
      cadenceDuration > 0
        ? ((successfulDrawTimestamps.length - 1) * 1000) / cadenceDuration
        : 0;
    target.dataset.renderedFrames = String(renderedFrameCount);
    target.dataset.lateFrames = String(lateFrameCount);
    target.dataset.maxFrameLatenessMs = maxFrameLateness.toFixed(1);
    target.dataset.effectiveFps = effectiveFps.toFixed(1);
    target.dataset.decodeStallCount = String(decodeStallCount);
    target.dataset.maxDecodeStallMs = maxDecodeStallMs.toFixed(1);
    target.dataset.totalDecodeStallMs = totalDecodeStallMs.toFixed(1);
    publishCacheStats(force);
  }

  function tick(timestamp) {
    frameRequest = null;
    if (!running || !target) return;
    if (!lastAnimationTimestamp) {
      lastAnimationTimestamp = timestamp;
      frameRequest = scope.animationFrame(tick);
      return;
    }

    const elapsed = Math.max(0, timestamp - lastAnimationTimestamp);
    lastAnimationTimestamp = timestamp;
    frameAccumulator = accumulateCharacterFrameTime(
      frameAccumulator,
      elapsed,
      frameDuration,
    );

    if (isCharacterFrameDue(frameAccumulator, frameDuration)) {
      const total = frameCount(mode);
      if (!total) {
        frameRequest = scope.animationFrame(tick);
        return;
      }
      const frameIndex = nextSequentialFrame(renderedFrame, total);
      loadAround(mode, frameIndex);
      if (drawFrame(frameIndex)) {
        if (waitingFrame === frameIndex) {
          const decodeStallDuration =
            timestamp - waitingFrameStartedAt;
          maxDecodeStallMs = Math.max(
            maxDecodeStallMs,
            decodeStallDuration,
          );
          totalDecodeStallMs += decodeStallDuration;
        }
        waitingFrame = -1;
        waitingFrameStartedAt = 0;
        const lateness = Math.max(
          0,
          frameAccumulator - frameDuration,
        );
        if (lateness > frameDuration * 0.5) lateFrameCount++;
        maxFrameLateness = Math.max(maxFrameLateness, lateness);
        renderedFrame = frameIndex;
        renderedFrameCount++;
        successfulDrawTimestamps.push(timestamp);
        if (successfulDrawTimestamps.length > 49) {
          successfulDrawTimestamps.shift();
        }
        target.dataset.renderedFrame = String(frameIndex);
        publishPlaybackStats(timestamp);
        frameAccumulator = consumeCharacterFrameTime(
          frameAccumulator,
          frameDuration,
        );
      } else {
        if (waitingFrame !== frameIndex) {
          waitingFrame = frameIndex;
          waitingFrameStartedAt = timestamp;
          decodeStallCount++;
        }
        maxDecodeStallMs = Math.max(
          maxDecodeStallMs,
          timestamp - waitingFrameStartedAt,
        );
        publishPlaybackStats(timestamp);
        frameAccumulator = Math.min(
          frameDuration,
          frameAccumulator,
        );
      }
    }
    frameRequest = scope.animationFrame(tick);
  }

  function prepare() {
    if (!preparePromise) {
      const activeGeneration = generation;
      const startedAt = performance.now();
      setDecodeState("decoding");
      preparePromise = (async () => {
        loadedPacks = await readPacks(activeGeneration);
        if (!loadedPacks || activeGeneration !== generation) return;

        const initialFrames = [];
        for (const nextMode of ["idle", "talk"]) {
          const total = frameCount(nextMode);
          for (
            let index = 0;
            index < Math.min(restartRunwayFrames, total);
            index++
          ) {
            initialFrames.push(loadFrame(nextMode, index));
          }
        }
        await Promise.all(initialFrames);
        if (activeGeneration !== generation) return;

        prepared = ["idle", "talk"].every(
          (nextMode) => decoded[nextMode].get(0)?.bitmap,
        );
        if (!prepared) {
          throw new Error("Frame awal animasi Mica gagal disiapkan.");
        }
        mode = "idle";
        drawFrame(0);
        setDecodeState("ready", performance.now() - startedAt);
        publishCacheStats(true);
        // Delapan frame awal per mode membuat Mica siap tampil segera.
        // Sisa budget 32 frame diisi satu per satu selama prolog/opening agar
        // transfer bitmap tidak datang sebagai satu burst panjang.
        runwayWarmPromise = warmPlaybackWindows(activeGeneration).catch(
          (error) => {
            if (activeGeneration === generation) {
              console.warn(error.message);
            }
          },
        );
      })().catch((error) => {
        if (activeGeneration === generation) {
          setDecodeState("error", performance.now() - startedAt);
          preparePromise = null;
        }
        throw error;
      });
    }
    return preparePromise;
  }

  async function prewarm() {
    await prepare();
    await runwayWarmPromise;
    const previousMode = mode;
    mode = "idle";
    drawFrame(0);
    mode = "talk";
    drawFrame(0);
    mode = previousMode;
    drawFrame(0);
  }

  function play(nextMode = "idle") {
    if (!target || !loadedPacks?.[nextMode] || !prepared) return;
    mode = nextMode;
    loadAround(mode, 0);
    renderedFrame = drawFrame(0) ? 0 : -1;
    renderedFrameCount = renderedFrame >= 0 ? 1 : 0;
    successfulDrawTimestamps = [];
    lateFrameCount = 0;
    maxFrameLateness = 0;
    waitingFrame = -1;
    waitingFrameStartedAt = 0;
    decodeStallCount = 0;
    maxDecodeStallMs = 0;
    totalDecodeStallMs = 0;
    lastAnimationTimestamp = 0;
    frameAccumulator = 0;
    target.dataset.playing = "true";
    target.dataset.animationSrc = `${mode}-png-sequence`;
    target.dataset.animationState = "playing";
    target.dataset.framePacing = "sequential-no-skip";
    target.dataset.fps = String(fps);
    target.dataset.totalFrames = String(frameCount(mode));
    if (renderedFrame >= 0) {
      target.dataset.renderedFrame = String(renderedFrame);
    }
    publishPlaybackStats(performance.now(), { force: true });
    if (!running) {
      running = true;
      frameRequest = scope.animationFrame(tick);
    }
  }

  function pause() {
    running = false;
    scope.cancelAnimationFrame(frameRequest);
    frameRequest = null;
    renderedFrame = -1;
    successfulDrawTimestamps = [];
    waitingFrame = -1;
    waitingFrameStartedAt = 0;
    lastAnimationTimestamp = 0;
    frameAccumulator = 0;
    if (target) {
      target.dataset.playing = "false";
      target.dataset.animationState = "paused";
      delete target.dataset.framePacing;
      delete target.dataset.renderedFrame;
      delete target.dataset.effectiveFps;
      context?.clearRect(0, 0, target.width, target.height);
    }
  }

  async function release({ gradual = false } = {}) {
    pause();
    generation++;

    const queued = decodeQueue;
    decodeQueue = [];
    queued.forEach(({ nextMode, index, entry }) => {
      if (decoded[nextMode].get(index) === entry) {
        decoded[nextMode].delete(index);
      }
      entry.resolve?.(null);
      entry.resolve = null;
    });
    for (const nextMode of ["idle", "talk"]) {
      loadedChunks[nextMode].forEach((entry, chunkIndex) => {
        if (entry.leases > 0) return;
        loadedChunks[nextMode].delete(chunkIndex);
        entry.pack = null;
        releaseBinaryAsset(entry.url);
      });
    }
    await Promise.allSettled([...activeDecodeTasks]);

    const bitmaps = [];
    for (const nextMode of ["idle", "talk"]) {
      decoded[nextMode].forEach((entry) => {
        if (entry.bitmap) bitmaps.push(entry.bitmap);
        entry.resolve?.(null);
      });
      decoded[nextMode].clear();
      loadedChunks[nextMode].forEach((entry) => {
        entry.pack = null;
        releaseBinaryAsset(entry.url);
      });
      loadedChunks[nextMode].clear();
      desiredChunks[nextMode] = new Set([0]);
    }
    loadedPacks = null;
    chunkWindowKey = "";
    prepared = false;
    preparePromise = null;
    runwayWarmPromise = null;
    if (target) {
      target.dataset.decodeState = "released";
      target.dataset.cachedFrames = "0";
      target.dataset.pendingFrames = "0";
      target.dataset.residentChunks = "0";
      target.dataset.pendingChunks = "0";
      target.dataset.leasedChunks = "0";
      target.dataset.residentChunkBytes = "0";
      delete target.dataset.animationSrc;
      delete target.dataset.totalFrames;
      delete target.dataset.decodeStallCount;
      delete target.dataset.maxDecodeStallMs;
      delete target.dataset.totalDecodeStallMs;
    }

    if (!gradual) {
      decoder.release(bitmaps);
      return;
    }
    const batchSize = 4;
    for (let offset = 0; offset < bitmaps.length; offset += batchSize) {
      decoder.release(bitmaps.slice(offset, offset + batchSize));
      if (offset + batchSize < bitmaps.length) {
        await yieldToMainThread();
      }
    }
  }

  function dispose() {
    void release().finally(() => decoder.dispose());
    scope.dispose();
  }

  return {
    get prepared() {
      return prepared;
    },
    prepare,
    prewarm,
    play,
    pause,
    release,
    dispose,
  };
}
