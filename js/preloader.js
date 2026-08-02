export const ASSETS = Object.freeze({
  openingFrames: Object.freeze(
    Array.from(
      { length: 110 },
      (_, index) =>
        `asset/opening_runtime/frame_${String(index).padStart(3, "0")}.jpg`,
    ),
  ),
  micaSourceFrameCounts: Object.freeze({
    idle: 240,
    talk: 240,
  }),
  micaBridgeFrameCounts: Object.freeze({
    idle: 8,
    talk: 6,
  }),
  micaPacks: Object.freeze({
    idle: Object.freeze({
      frameCount: 248,
      chunkSize: 32,
      urls: Object.freeze(
        Array.from(
          { length: 8 },
          (_, index) =>
            `asset/animation_sequence/mica_idle_chunk_${String(index).padStart(2, "0")}.pack?v=hd11-240ff97d`,
        ),
      ),
    }),
    talk: Object.freeze({
      frameCount: 246,
      chunkSize: 32,
      urls: Object.freeze(
        Array.from(
          { length: 8 },
          (_, index) =>
            `asset/animation_sequence/mica_talk_chunk_${String(index).padStart(2, "0")}.pack?v=hd11-240ff97d`,
        ),
      ),
    }),
  }),
  audioPack: "asset/sound/runtime_audio.pack?v=audio-3",
  libraryStatic: Object.freeze([
    "asset/scene2_library_manual_v1/background/library_clean_plate_aligned.png",
    "asset/scene2_library_manual_v1/background/library_clean_plate_passage_open_v3.png",
    "asset/scene2_library_modular_v2/runtime/table/catalog_desk_empty.png",
    "asset/scene2_library_modular_v2/runtime/table/catalog_letter_upright.png",
    "asset/scene2_library_manual_v1/editor_objects/pressed_flower_table.png",
    "asset/scene2_library_manual_v1/editor_objects/reading_chair.png",
    "asset/scene2_library_manual_v1/editor_objects/reading_lamp_table.png",
    "asset/scene2_library_manual_v1/editor_objects/return_book_cart.png",
    "asset/scene2_library_manual_v1/editor_objects/rolling_ladder.png",
    "asset/scene2_library_modular_v2/runtime/shelves/shelf_center_empty_left.png",
    "asset/scene2_library_modular_v2/runtime/shelves/shelf_center_empty_right.png",
    ...Object.entries({ top: 13, middle: 9, bottom: 13 }).flatMap(
      ([row, count]) =>
        Array.from(
          { length: count },
          (_, index) =>
            `asset/scene2_library_modular_v2/runtime/books/book_${row}_${String(index + 1).padStart(2, "0")}.png`,
        ),
    ),
    "asset/scene2_library_manual_v1/editor_objects/shelf_left.png",
    "asset/scene2_library_manual_v1/editor_objects/shelf_right.png",
    "asset/scene2_library_manual_v1/editor_objects/silent_wall_clock.png",
    "asset/scene2_library_manual_v1/editor_objects/window_fern.png",
    "asset/scene2_library_manual_v1/editor_objects/wooden_bird.png",
    "asset/scene2_library/effects/loose_page_04.png",
    "asset/scene2_library/effects/loose_page_05.png",
    "asset/scene2_library/puzzle/catalog_card_popup.png",
    "asset/scene2_library/puzzle/spine_arrangement_panel.png",
    "asset/scene2_library/puzzle/spine_panorama_opening_v3.jpg",
    "asset/scene2_library/puzzle/spine_solution_glow.png",
    ...Array.from(
      { length: 3 },
      (_, index) =>
        `asset/scene2_library/effects/loose_page_${String(index + 1).padStart(2, "0")}.png`,
    ),
    "asset/scene2_library/ui/chapter_title_frame.png",
  ]),
});

const binaryAssetCache = new Map();
export const CHARACTER_CHUNK_CACHE_PREFIX =
  "mica-character-chunks-release-";
export const AUDIO_PACK_CACHE_PREFIX = "mica-audio-pack-release-";
const BINARY_ASSET_TIMEOUT_MS = 30000;
const BINARY_ASSET_RETRY_COUNT = 1;
const persistentCacheStats = {
  hits: 0,
  misses: 0,
  fallbacks: 0,
  puts: 0,
  putFailures: 0,
  deletedOldCaches: 0,
};

function absoluteAssetUrl(url) {
  const base =
    typeof document !== "undefined" && document.baseURI
      ? document.baseURI
      : globalThis.location?.href;
  return base ? new URL(url, base).href : url;
}

function compactBaseHash(value) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function getReleaseCacheName(prefix) {
  const base = absoluteAssetUrl(".");
  const release = base.match(/\/static\/(sha256-[a-f0-9]{64})\//i)?.[1];
  return prefix + (release || `base-${compactBaseHash(base)}`);
}

export function getCharacterChunkCacheName() {
  return getReleaseCacheName(CHARACTER_CHUNK_CACHE_PREFIX);
}

export function getAudioPackCacheName() {
  return getReleaseCacheName(AUDIO_PACK_CACHE_PREFIX);
}

function canUsePersistentCache() {
  return (
    typeof globalThis.caches?.open === "function" &&
    typeof globalThis.Request === "function"
  );
}

async function matchPersistentResponse(url, cacheName) {
  if (!cacheName || !canUsePersistentCache()) {
    if (cacheName) persistentCacheStats.fallbacks++;
    return null;
  }
  try {
    const cache = await globalThis.caches.open(cacheName);
    const response = await cache.match(
      new Request(absoluteAssetUrl(url), { method: "GET" }),
    );
    if (response) persistentCacheStats.hits++;
    else persistentCacheStats.misses++;
    return response || null;
  } catch {
    persistentCacheStats.fallbacks++;
    return null;
  }
}

async function putPersistentResponse(url, response, cacheName) {
  if (!cacheName || !canUsePersistentCache()) {
    if (cacheName) persistentCacheStats.fallbacks++;
    return false;
  }
  try {
    const cache = await globalThis.caches.open(cacheName);
    await cache.put(
      new Request(absoluteAssetUrl(url), { method: "GET" }),
      response,
    );
    persistentCacheStats.puts++;
    return true;
  } catch {
    persistentCacheStats.putFailures++;
    persistentCacheStats.fallbacks++;
    return false;
  }
}

async function cleanupOldCharacterChunkCaches(currentName) {
  if (!canUsePersistentCache()) {
    persistentCacheStats.fallbacks++;
    return;
  }
  try {
    const names = await globalThis.caches.keys();
    await Promise.all(
      names
        .filter(
          (name) =>
            name.startsWith(CHARACTER_CHUNK_CACHE_PREFIX) &&
            name !== currentName,
        )
        .map(async (name) => {
          if (await globalThis.caches.delete(name)) {
            persistentCacheStats.deletedOldCaches++;
          }
        }),
    );
  } catch {
    persistentCacheStats.fallbacks++;
  }
}

async function cleanupOldAudioPackCaches(currentName) {
  if (!canUsePersistentCache()) {
    persistentCacheStats.fallbacks++;
    return;
  }
  try {
    const names = await globalThis.caches.keys();
    await Promise.all(
      names
        .filter(
          (name) =>
            name.startsWith(AUDIO_PACK_CACHE_PREFIX) &&
            name !== currentName,
        )
        .map(async (name) => {
          if (await globalThis.caches.delete(name)) {
            persistentCacheStats.deletedOldCaches++;
          }
        }),
    );
  } catch {
    persistentCacheStats.fallbacks++;
  }
}

function publishBinaryProgress(entry) {
  const fraction =
    entry.totalBytes > 0
      ? Math.min(1, entry.loadedBytes / entry.totalBytes)
      : 0;
  entry.progressObservers.forEach((observer) => {
    observer({
      loaded: entry.loadedBytes,
      total: entry.totalBytes,
      fraction,
    });
  });
}

async function responseToBlob(response, entry, touchTimeout) {
  const totalBytes = Number(response.headers?.get?.("content-length"));
  entry.totalBytes = Number.isFinite(totalBytes) && totalBytes > 0
    ? totalBytes
    : 0;
  entry.loadedBytes = 0;
  publishBinaryProgress(entry);

  if (!response.body || typeof TransformStream !== "function") {
    const blob = await response.blob();
    entry.loadedBytes = blob.size;
    entry.totalBytes = entry.totalBytes || blob.size;
    publishBinaryProgress(entry);
    return blob;
  }

  const progressStream = response.body.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        entry.loadedBytes += chunk.byteLength;
        touchTimeout();
        publishBinaryProgress(entry);
        controller.enqueue(chunk);
      },
    }),
  );
  const blob = await new Response(progressStream, {
    headers: {
      "content-type":
        response.headers?.get?.("content-type") ||
        "application/octet-stream",
    },
  }).blob();
  entry.loadedBytes = blob.size;
  entry.totalBytes = entry.totalBytes || blob.size;
  publishBinaryProgress(entry);
  return blob;
}

async function fetchBinaryAsset(entry, retriesRemaining) {
  if (entry.released) throw new Error(`Paket ${entry.url} dibatalkan.`);

  const controller = new AbortController();
  entry.controller = controller;
  let timeoutId = null;
  let timedOut = false;
  const touchTimeout = () => {
    globalThis.clearTimeout(timeoutId);
    timeoutId = globalThis.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, BINARY_ASSET_TIMEOUT_MS);
  };
  touchTimeout();

  try {
    const cachedResponse = await matchPersistentResponse(
      entry.url,
      entry.persistentCacheName,
    );
    if (entry.released) throw new Error(`Paket ${entry.url} dibatalkan.`);
    const response =
      cachedResponse ||
      await fetch(entry.url, {
        cache: entry.persistentCacheName ? "no-store" : "force-cache",
        signal: controller.signal,
      });
    if (!response.ok) throw new Error(`Gagal memuat ${entry.url}`);
    const cacheWrite =
      !cachedResponse && entry.persistentCacheName
        ? putPersistentResponse(
            entry.url,
            response.clone(),
            entry.persistentCacheName,
          )
        : Promise.resolve(true);
    // TransformStream hanya mengamati byte yang lewat. Response.blob() tetap
    // merakit Blob di luar heap JS tanpa menahan salinan ArrayBuffer pack.
    const [blob] = await Promise.all([
      responseToBlob(response, entry, touchTimeout),
      cacheWrite,
    ]);
    if (entry.released) throw new Error(`Paket ${entry.url} dibatalkan.`);
    entry.blob = blob;
    return blob;
  } catch (error) {
    if (!entry.released && retriesRemaining > 0) {
      entry.loadedBytes = 0;
      entry.totalBytes = 0;
      publishBinaryProgress(entry);
      return fetchBinaryAsset(entry, retriesRemaining - 1);
    }
    if (entry.released) {
      throw new Error(`Paket ${entry.url} dibatalkan.`);
    }
    if (timedOut || error.name === "AbortError") {
      throw new Error(
        `Paket ${entry.url} tidak mengirim data selama ` +
          `${BINARY_ASSET_TIMEOUT_MS / 1000} detik.`,
      );
    }
    throw error;
  } finally {
    globalThis.clearTimeout(timeoutId);
    if (entry.controller === controller) entry.controller = null;
  }
}

export function loadBinaryAsset(
  url,
  { onProgress, persistentCacheName = null } = {},
) {
  const existing = binaryAssetCache.get(url);
  if (existing) {
    if (typeof onProgress === "function") {
      existing.progressObservers.add(onProgress);
      publishBinaryProgress(existing);
      existing.promise.then(
        () => existing.progressObservers.delete(onProgress),
        () => existing.progressObservers.delete(onProgress),
      );
    }
    return existing.promise;
  }

  const entry = {
    url,
    controller: null,
    released: false,
    loadedBytes: 0,
    totalBytes: 0,
    blob: null,
    persistentCacheName,
    progressObservers: new Set(),
    promise: null,
  };
  if (typeof onProgress === "function") {
    entry.progressObservers.add(onProgress);
  }
  entry.promise = fetchBinaryAsset(entry, BINARY_ASSET_RETRY_COUNT)
    .catch((error) => {
      if (binaryAssetCache.get(url) === entry) binaryAssetCache.delete(url);
      throw error;
    })
    .finally(() => entry.progressObservers.clear());
  binaryAssetCache.set(url, entry);
  return entry.promise;
}

export function releaseBinaryAsset(url) {
  const entry = binaryAssetCache.get(url);
  if (!entry) return false;
  entry.released = true;
  entry.controller?.abort();
  entry.progressObservers.clear();
  entry.blob = null;
  binaryAssetCache.delete(url);
  return true;
}

export function getOpeningFrameSource(url) {
  return binaryAssetCache.get(url)?.blob || url;
}

export function releaseOpeningFrameAssets({
  gradual = false,
  batchSize = 4,
} = {}) {
  if (!gradual) {
    ASSETS.openingFrames.forEach(releaseBinaryAsset);
    return Promise.resolve();
  }
  const safeBatchSize = Math.max(1, Math.floor(Number(batchSize) || 4));
  return (async () => {
    for (
      let offset = 0;
      offset < ASSETS.openingFrames.length;
      offset += safeBatchSize
    ) {
      ASSETS.openingFrames
        .slice(offset, offset + safeBatchSize)
        .forEach(releaseBinaryAsset);
      if (offset + safeBatchSize < ASSETS.openingFrames.length) {
        await waitForReleasePaint();
      }
    }
  })();
}

export function getBinaryAssetStats() {
  let activeRequests = 0;
  let loadedBytes = 0;
  let totalBytes = 0;
  binaryAssetCache.forEach((entry) => {
    if (entry.controller) activeRequests++;
    loadedBytes += entry.loadedBytes;
    totalBytes += entry.totalBytes;
  });
  return {
    cachedEntries: binaryAssetCache.size,
    activeRequests,
    loadedBytes,
    totalBytes,
    persistentCacheHits: persistentCacheStats.hits,
    persistentCacheMisses: persistentCacheStats.misses,
    persistentCacheFallbacks: persistentCacheStats.fallbacks,
    persistentCachePuts: persistentCacheStats.puts,
    persistentCachePutFailures: persistentCacheStats.putFailures,
    deletedOldPersistentCaches: persistentCacheStats.deletedOldCaches,
  };
}

let audioPackPromise = null;

async function parseAudioPack(blob) {
  if (!(blob instanceof Blob) || blob.size < 4) {
    throw new Error("Paket audio terlalu pendek.");
  }
  const headerSize = new DataView(
    await blob.slice(0, 4).arrayBuffer(),
  ).getUint32(0, true);
  const payloadOffset = 4 + headerSize;
  if (payloadOffset > blob.size) {
    throw new Error("Header paket audio rusak.");
  }
  const header = JSON.parse(
    new TextDecoder().decode(
      await blob.slice(4, payloadOffset).arrayBuffer(),
    ),
  );
  if (
    header.format !== "mica-audio-pack-v1" ||
    !Array.isArray(header.entries)
  ) {
    throw new Error("Format paket audio tidak sah.");
  }

  const entries = new Map();
  for (const entry of header.entries) {
    const start = payloadOffset + Number(entry.offset);
    const end = start + Number(entry.length);
    if (
      typeof entry.key !== "string" ||
      typeof entry.mime !== "string" ||
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < payloadOffset ||
      end > blob.size
    ) {
      throw new Error(`Entri paket audio rusak: ${entry.key || "?"}`);
    }
    entries.set(entry.key, {
      start,
      end,
      mime: entry.mime,
    });
  }
  return { blob, entries };
}

function loadAudioPack() {
  if (!audioPackPromise) {
    audioPackPromise = loadBinaryAsset(ASSETS.audioPack, {
      persistentCacheName: getAudioPackCacheName(),
    })
      .then(parseAudioPack)
      .catch((error) => {
        audioPackPromise = null;
        throw error;
      });
  }
  return audioPackPromise;
}

export async function loadPackedAudioAsset(key) {
  const pack = await loadAudioPack();
  const entry = pack.entries.get(key);
  if (!entry) throw new Error(`Audio tidak ada di paket: ${key}`);
  return pack.blob.slice(entry.start, entry.end, entry.mime);
}

const EXTRA_RUNTIME_IMAGES = [
  "asset/scene1_home/home_non_interior.jpg",
  "asset/scene1_home/segmented_in_home_objek/obj_2.png",
  "asset/custom/cozy_pixel_parchment.png",
  ...Array.from(
    { length: 10 },
    (_, index) => `asset/effect/processed_leaves/leaf_${index}.png`,
  ),
];
const COLD_RUNTIME_IMAGES = Object.freeze([
  ...ASSETS.libraryStatic,
]);
const FIRST_INTERACTION_IMAGES = Object.freeze([
  "asset/custom/cozy_pixel_envelope.png",
  "asset/custom/cozy_pixel_parchment.png",
  "asset/scene1_home/key_runtime.png",
]);

function waitForReleasePaint() {
  if (
    typeof globalThis.requestAnimationFrame === "function" &&
    globalThis.document?.visibilityState !== "hidden"
  ) {
    return new Promise((resolve) => {
      globalThis.requestAnimationFrame(() => resolve());
    });
  }
  return new Promise((resolve) => globalThis.setTimeout(resolve, 0));
}

export function createPreloader({ lifecycle }) {
  const scope = lifecycle.child("preloader");
  const RESOURCE_LOAD_TIMEOUT_MS = 15000;
  const FONT_LOAD_TIMEOUT_MS = 5000;
  const MEDIA_LOAD_TIMEOUT_MS = 5000;
  const DEFAULT_RESOURCE_WEIGHT_MIB = 0.25;
  const FONT_WEIGHT_MIB = 0.4;
  const MEDIA_PRIME_WEIGHT_MIB = 0.75;
  const OPENING_TOTAL_WEIGHT_MIB = 40209699 / 1024 / 1024;
  const CHARACTER_CHUNK_WEIGHTS_MIB = Object.freeze({
    idle: 48361025 / 1024 / 1024,
    talk: 39548063 / 1024 / 1024,
  });
  const AUDIO_PACK_WEIGHT_MIB = 9191035 / 1024 / 1024;
  const ready = new Set();
  const pending = new Map();
  const resourceControllers = new Set();
  const preparationControllers = new Set();
  const mediaResources = new Map();
  const retainedStaticImages = new Map();
  const decodedStaticImages = new Set();
  let loadingScreen = document.getElementById("loading-screen");
  let loadingBar = document.getElementById("loading-bar-fill");
  let loadingStatus = document.getElementById("loading-status");
  let progressFrame = null;
  let pendingProgress = null;
  let loadGeneration = 0;
  let pendingStaticDecodes = 0;
  let staticDecodeAttempts = 0;
  let staticDecodeFailures = 0;
  let disposed = false;

  function createAbortError(label) {
    const error = new Error(label);
    error.name = "AbortError";
    return error;
  }

  function withTimeout(
    promise,
    timeoutMs,
    label,
    { signal = null } = {},
  ) {
    return new Promise((resolve, reject) => {
      let settled = false;
      let timeoutId = null;
      const abort = () =>
        finish(createAbortError(`${label} dibatalkan.`));
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        scope.clearTimeout(timeoutId);
        signal?.removeEventListener("abort", abort);
        if (error) reject(error);
        else resolve(value);
      };
      if (signal?.aborted) {
        finish(createAbortError(`${label} dibatalkan.`));
        return;
      }
      signal?.addEventListener("abort", abort, { once: true });
      timeoutId = scope.timeout(
        () => finish(new Error(`${label} melewati batas waktu.`)),
        timeoutMs,
      );
      Promise.resolve(promise).then(
        (value) => finish(null, value),
        (error) => finish(error),
      );
    });
  }

  async function waitForImageElement(image, url, { signal = null } = {}) {
    if (!image.complete) {
      await new Promise((resolve, reject) => {
        let settled = false;
        let timeoutId = null;
        let removeLoad = () => {};
        let removeError = () => {};
        const abort = () =>
          finish(createAbortError(`Pemuatan gambar ${url} dibatalkan.`));
        const finish = (error = null) => {
          if (settled) return;
          settled = true;
          removeLoad();
          removeError();
          scope.clearTimeout(timeoutId);
          signal?.removeEventListener("abort", abort);
          if (error) reject(error);
          else resolve();
        };
        if (signal?.aborted) {
          finish(createAbortError(`Pemuatan gambar ${url} dibatalkan.`));
          return;
        }
        removeLoad = scope.listen(image, "load", () => finish(), {
          once: true,
        });
        removeError = scope.listen(
          image,
          "error",
          () => finish(new Error(`Gagal memuat ${url}`)),
          { once: true },
        );
        timeoutId = scope.timeout(
          () =>
            finish(
              new Error(
                `Gambar ${url} melewati batas ` +
                  `${RESOURCE_LOAD_TIMEOUT_MS / 1000} detik.`,
              ),
            ),
          RESOURCE_LOAD_TIMEOUT_MS,
        );
        signal?.addEventListener("abort", abort, { once: true });
      });
    }
    if (!image.naturalWidth) throw new Error(`Gagal memuat ${url}`);
    ready.add(url);
    return url;
  }

  function loadDomImage(image, url) {
    if (ready.has(url)) return Promise.resolve(url);
    if (pending.has(url)) return pending.get(url);
    const promise = waitForImageElement(image, url).finally(() =>
      pending.delete(url),
    );
    pending.set(url, promise);
    return promise;
  }

  async function consumeResponse(
    response,
    { onProgress = null, touchTimeout = () => {} } = {},
  ) {
    const total = Number(response.headers?.get?.("content-length"));
    const totalBytes = Number.isFinite(total) && total > 0 ? total : 0;
    let loadedBytes = 0;
    const report = () => {
      if (typeof onProgress !== "function") return;
      onProgress(
        totalBytes > 0 ? Math.min(1, loadedBytes / totalBytes) : 0,
      );
    };
    report();

    if (!response.body) {
      const blob = await response.blob();
      loadedBytes = blob.size;
      onProgress?.(1);
      return;
    }

    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        onProgress?.(1);
        return;
      }
      loadedBytes += value?.byteLength || 0;
      touchTimeout();
      report();
    }
  }

  function warmBinaryResource(
    url,
    onProgress,
    { persistentCacheName = null } = {},
  ) {
    if (ready.has(url)) {
      onProgress?.(1);
      return Promise.resolve(url);
    }
    return loadBinaryAsset(url, {
      onProgress: ({ fraction }) => onProgress?.(fraction),
      persistentCacheName,
    }).then(() => {
      ready.add(url);
      onProgress?.(1);
      return url;
    });
  }

  function warmResource(
    url,
    onProgress,
    { retryCount = 1, persistentCacheName = null } = {},
  ) {
    if (ready.has(url)) {
      onProgress?.(1);
      return Promise.resolve(url);
    }
    if (pending.has(url)) return pending.get(url);
    const safeRetryCount = Math.max(
      0,
      Math.min(2, Math.floor(Number(retryCount) || 0)),
    );
    const promise = (async () => {
      let finalError = null;
      for (let attempt = 0; attempt <= safeRetryCount; attempt++) {
        const controller = new AbortController();
        resourceControllers.add(controller);
        let timeoutId = null;
        let timedOut = false;
        const touchTimeout = () => {
          scope.clearTimeout(timeoutId);
          timeoutId = scope.timeout(() => {
            timedOut = true;
            controller.abort();
          }, RESOURCE_LOAD_TIMEOUT_MS);
        };
        touchTimeout();

        try {
          const cachedResponse = await matchPersistentResponse(
            url,
            persistentCacheName,
          );
          if (disposed) {
            throw new Error(`Pemuatan ${url} dibatalkan.`);
          }
          if (cachedResponse) {
            if (!cachedResponse.ok) throw new Error(`Gagal memuat ${url}`);
            // Cache Storage sudah berisi response lengkap yang divalidasi saat
            // cold load. Membaca ulang seluruh body 88 MiB pada warm reload
            // hanya menambah long task; decoder mengambil chunk yang diperlukan
            // langsung dari cache ketika runway karakter disiapkan.
            ready.add(url);
            onProgress?.(1);
            return url;
          }
          const response = await fetch(url, {
              // Chunk karakter sudah ditulis dan divalidasi melalui Cache
              // Storage. Jangan menggandakan 88 MiB yang sama ke HTTP cache,
              // karena itu dapat mengusir 110 JPG opening dan audio pada
              // reload hangat.
              cache: persistentCacheName ? "no-store" : "force-cache",
              signal: controller.signal,
            });
          if (!response.ok) throw new Error(`Gagal memuat ${url}`);
          const cacheWrite =
            persistentCacheName
              ? putPersistentResponse(
                  url,
                  response.clone(),
                  persistentCacheName,
                )
              : Promise.resolve(true);
          await Promise.all([
            consumeResponse(response, { onProgress, touchTimeout }),
            cacheWrite,
          ]);
          if (disposed) {
            throw new Error(`Pemuatan ${url} dibatalkan.`);
          }
          ready.add(url);
          onProgress?.(1);
          return url;
        } catch (error) {
          if (
            disposed ||
            (controller.signal.aborted && !timedOut)
          ) {
            throw new Error(`Pemuatan ${url} dibatalkan.`);
          }
          finalError =
            timedOut || error.name === "AbortError"
              ? new Error(
                  `Aset ${url} tidak mengirim data selama ` +
                    `${RESOURCE_LOAD_TIMEOUT_MS / 1000} detik.`,
                )
              : error;
          if (attempt < safeRetryCount) onProgress?.(0);
        } finally {
          scope.clearTimeout(timeoutId);
          resourceControllers.delete(controller);
        }
      }
      throw finalError || new Error(`Gagal memuat ${url}`);
    })().finally(() => {
      pending.delete(url);
    });
    pending.set(url, promise);
    return promise;
  }

  function loadAudio(audio) {
    if (!audio) return Promise.resolve();
    if (audio.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      let settled = false;
      let timeoutId = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        audio.removeEventListener("canplaythrough", finish);
        audio.removeEventListener("error", finish);
        scope.clearTimeout(timeoutId);
        resolve();
      };

      audio.addEventListener("canplaythrough", finish, { once: true });
      audio.addEventListener("error", finish, { once: true });
      timeoutId = scope.timeout(finish, MEDIA_LOAD_TIMEOUT_MS);
      audio.preload = "auto";
      audio.load();
    });
  }

  async function loadPackedMedia(audio) {
    const key = audio?.dataset.audioKey;
    if (!audio || !key) return;
    let resource = mediaResources.get(key);
    if (!resource) {
      const generation = loadGeneration;
      resource = {
        users: new Set(),
        objectUrl: null,
        promise: null,
      };
      resource.promise = loadPackedAudioAsset(key)
        .then((mediaBlob) => {
          if (disposed || generation !== loadGeneration) {
            throw new Error(`Audio ${key} tidak lagi diperlukan.`);
          }
          resource.objectUrl = URL.createObjectURL(mediaBlob);
          return resource.objectUrl;
        })
        .catch((error) => {
          if (mediaResources.get(key) === resource) {
            mediaResources.delete(key);
          }
          throw error;
        });
      mediaResources.set(key, resource);
    }
    resource.users.add(audio);
    const objectUrl = resource.objectUrl || await resource.promise;
    if (disposed) return;
    if (audio.src !== objectUrl) audio.src = objectUrl;
    await loadAudio(audio);
  }

  function collectJobs() {
    const jobs = [];
    const domImageUrls = new Set();
    const addJob = (
      weight,
      run,
      { critical = true, label = "aset runtime" } = {},
    ) => {
      jobs.push({
        weight: Math.max(
          0.01,
          Number(weight) || DEFAULT_RESOURCE_WEIGHT_MIB,
        ),
        run,
        critical,
        label,
      });
    };

    document.querySelectorAll("img[src]").forEach((image) => {
      image.loading = "eager";
      image.decoding = "async";
      const url = image.getAttribute("src");
      if (!url || domImageUrls.has(url)) return;
      domImageUrls.add(url);
      addJob(DEFAULT_RESOURCE_WEIGHT_MIB, (report) =>
        loadDomImage(image, url).then((value) => {
          report(1);
          return value;
        }),
        { label: url },
      );
    });

    EXTRA_RUNTIME_IMAGES.forEach((url) => {
      // Semua byte tetap dimuat di awal, tetapi gambar yang belum berada di
      // layar tidak dipaksa decode serentak pada main thread.
      if (!domImageUrls.has(url)) {
        addJob(DEFAULT_RESOURCE_WEIGHT_MIB, (report) =>
          warmResource(url, report),
          { label: url },
        );
      }
    });

    COLD_RUNTIME_IMAGES.forEach((url) => {
      // Seluruh byte Scene 2 tersedia sejak loading pertama, tetapi tidak
      // didecode di sini. Decode dilakukan setelah bitmap opening dilepas dan
      // hanya untuk layer/jendela frame yang akan segera dipakai.
      if (!domImageUrls.has(url)) {
        addJob(
          0.32,
          (report) => warmResource(url, report),
          { label: url },
        );
      }
    });

    // Semua 16 chunk tetap diunduh pada loading awal. Response dikonsumsi
    // sebagai stream agar cache HTTP yang menahan byte, bukan Blob runtime.
    // Chunk nol dimuat terakhir supaya runway idle/talk paling hangat.
    const characterWeight = Object.values(
      CHARACTER_CHUNK_WEIGHTS_MIB,
    ).reduce((sum, weight) => sum + weight, 0);
    addJob(characterWeight, async (report) => {
      let completedWeight = 0;
      const persistentCacheName = getCharacterChunkCacheName();
      await cleanupOldCharacterChunkCaches(persistentCacheName);
      const modes = Object.entries(ASSETS.micaPacks);
      const ordered = [
        ...modes.flatMap(([mode, pack]) =>
          pack.urls.slice(1).map((url) => [mode, pack, url]),
        ),
        ...modes.map(([mode, pack]) => [mode, pack, pack.urls[0]]),
      ];
      for (const [mode, pack, url] of ordered) {
        const modeWeight = CHARACTER_CHUNK_WEIGHTS_MIB[mode];
        const weight = modeWeight / pack.urls.length;
        await warmResource(
          url,
          (fraction) => {
            report(
              (completedWeight + weight * fraction) / characterWeight,
            );
          },
          { persistentCacheName },
        );
        completedWeight += weight;
        report(completedWeight / characterWeight);
      }
    }, { label: "16 chunk animasi Mica" });

    const openingFrameWeight =
      OPENING_TOTAL_WEIGHT_MIB / ASSETS.openingFrames.length;
    ASSETS.openingFrames.forEach((url) => {
      addJob(openingFrameWeight, (report) =>
        warmBinaryResource(url, report),
        { label: url },
      );
    });
    addJob(
      AUDIO_PACK_WEIGHT_MIB,
      async (report) => {
        const persistentCacheName = getAudioPackCacheName();
        await cleanupOldAudioPackCaches(persistentCacheName);
        return warmBinaryResource(ASSETS.audioPack, report, {
          persistentCacheName,
        });
      },
      { label: "paket audio" },
    );
    const media = Array.from(
      document.querySelectorAll("audio[data-audio-key]"),
    );
    if (media.length) {
      // Elemen musik berbagi satu pack, tetapi decoder media tetap terpisah.
      // Siapkan maksimal dua sekaligus, bukan tujuh decoder dalam satu burst.
      addJob(MEDIA_PRIME_WEIGHT_MIB, async (report) => {
        for (let index = 0; index < media.length; index += 2) {
          await Promise.all(
            media.slice(index, index + 2).map(loadPackedMedia),
          );
          report(Math.min(1, (index + 2) / media.length));
        }
      }, {
        critical: false,
        label: "decoder musik",
      });
    }
    return jobs;
  }

  function paintProgress(done, total, detail = "") {
    const percent = Math.min(100, Math.round((done / total) * 100));
    if (loadingBar) loadingBar.style.width = `${percent}%`;
    if (loadingStatus) {
      loadingStatus.textContent = detail
        ? `${detail} ${percent}%`
        : `Menyusun jalan menuju dunia mimpi... ${percent}%`;
    }
  }

  function flushProgress() {
    scope.cancelAnimationFrame(progressFrame);
    progressFrame = null;
    if (!pendingProgress) return;
    const progress = pendingProgress;
    pendingProgress = null;
    paintProgress(progress.done, progress.total, progress.detail);
  }

  function updateProgress(done, total, detail = "") {
    pendingProgress = { done, total, detail };
    if (progressFrame !== null) return;
    progressFrame = scope.animationFrame(() => {
      progressFrame = null;
      flushProgress();
    });
  }

  function yieldToBrowser() {
    if (typeof globalThis.scheduler?.yield === "function") {
      return globalThis.scheduler.yield();
    }
    return new Promise((resolve) => scope.timeout(resolve, 0));
  }

  function collectStaticDecodeUrls() {
    const urls = new Set(EXTRA_RUNTIME_IMAGES);
    document.querySelectorAll("img[src]").forEach((image) => {
      const url = image.getAttribute("src");
      if (url) urls.add(url);
    });
    return [...urls];
  }

  function findDomImage(absoluteUrl) {
    for (const image of document.images) {
      const source = image.currentSrc || image.getAttribute("src");
      if (source && absoluteAssetUrl(source) === absoluteUrl) return image;
    }
    return null;
  }

  function assertStaticDecodeActive(signal, generation) {
    if (
      disposed ||
      signal?.aborted ||
      generation !== loadGeneration
    ) {
      throw createAbortError("Decode gambar statis dibatalkan.");
    }
  }

  async function decodeStaticImage(
    url,
    { signal, generation, force = false },
  ) {
    const absoluteUrl = absoluteAssetUrl(url);
    if (!force && decodedStaticImages.has(absoluteUrl)) return;
    assertStaticDecodeActive(signal, generation);

    let image =
      findDomImage(absoluteUrl) ||
      retainedStaticImages.get(absoluteUrl);
    const detached = !image;
    if (!image) {
      image = new Image();
      image.decoding = "async";
      image.loading = "eager";
      image.src = url;
      retainedStaticImages.set(absoluteUrl, image);
    }

    staticDecodeAttempts++;
    pendingStaticDecodes++;
    try {
      await waitForImageElement(image, url, { signal });
      assertStaticDecodeActive(signal, generation);
      if (typeof image.decode === "function") {
        await withTimeout(
          image.decode(),
          RESOURCE_LOAD_TIMEOUT_MS,
          `Decode gambar ${url}`,
          { signal },
        );
      }
      assertStaticDecodeActive(signal, generation);
      if (!image.naturalWidth) throw new Error(`Gagal mendekode ${url}`);
      decodedStaticImages.add(absoluteUrl);
    } catch (error) {
      if (error.name === "AbortError") {
        if (detached) {
          retainedStaticImages.delete(absoluteUrl);
          image.removeAttribute("src");
        }
        throw error;
      }
      staticDecodeFailures++;
      console.warn(`Decode awal ${url}: ${error.message}`);
    } finally {
      pendingStaticDecodes = Math.max(0, pendingStaticDecodes - 1);
    }
  }

  async function prepareStaticImages(
    report = () => {},
    { signal = null, generation = loadGeneration } = {},
  ) {
    const urls = collectStaticDecodeUrls();
    for (let index = 0; index < urls.length; index++) {
      assertStaticDecodeActive(signal, generation);
      await decodeStaticImage(urls[index], { signal, generation });
      report(
        (index + 1) / urls.length,
        `Menjernihkan gambar kamar ${index + 1}/${urls.length}...`,
      );
      // Decode tetap serial dan diberi paint boundary supaya upload tekstur
      // tidak menumpuk menjadi satu long task pada akhir loading.
      await yieldToBrowser();
    }
  }

  async function refreshInteractionImages({ signal = null } = {}) {
    const generation = loadGeneration;
    for (const url of FIRST_INTERACTION_IMAGES) {
      assertStaticDecodeActive(signal, generation);
      await decodeStaticImage(url, {
        signal,
        generation,
        force: true,
      });
      // Opening baru saja melepas resource besar. Pisahkan decode ulang agar
      // first-use amplop tidak menahan paint setelah pemain mengeklik buku.
      await yieldToBrowser();
    }
  }

  function runPreparationStep(step, report, generation) {
    const timeoutMs = Math.max(1000, Number(step.timeoutMs) || 30000);
    return new Promise((resolve) => {
      let settled = false;
      let timeoutId = null;
      let timedOut = false;
      const controller = new AbortController();
      preparationControllers.add(controller);
      const finish = (completed, error = null) => {
        if (settled) return;
        settled = true;
        scope.clearTimeout(timeoutId);
        preparationControllers.delete(controller);
        if (!controller.signal.aborted) controller.abort();
        if (error) console.warn(`${step.label}: ${error.message}`);
        if (!completed && timedOut) {
          console.warn(
            `${step.label} melewati batas ${Math.round(timeoutMs / 1000)} detik; game dilanjutkan dengan fallback.`,
          );
        }
        resolve(completed);
      };

      controller.signal.addEventListener(
        "abort",
        () => finish(false),
        { once: true },
      );
      timeoutId = scope.timeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const safeReport = (...args) => {
        if (!controller.signal.aborted) report(...args);
      };
      Promise.resolve()
        .then(() =>
          step.run(safeReport, {
            signal: controller.signal,
            generation,
          }),
        )
        .then(
          () => finish(true),
          (error) => finish(true, error),
        );
    });
  }

  async function runPool(jobs, concurrency, onProgress) {
    let cursor = 0;
    const criticalFailures = [];
    const fractions = new Float64Array(jobs.length);
    const weights = jobs.map((job) => job.weight);
    const publish = (index, fraction) => {
      fractions[index] = Math.max(
        fractions[index],
        Math.min(1, Math.max(0, Number(fraction) || 0)),
      );
      let completedWeight = 0;
      for (let item = 0; item < fractions.length; item++) {
        completedWeight += weights[item] * fractions[item];
      }
      onProgress(completedWeight);
    };
    async function worker() {
      let settledSinceYield = 0;
      while (cursor < jobs.length) {
        const index = cursor++;
        try {
          await jobs[index].run((fraction) => publish(index, fraction));
        } catch (error) {
          if (!disposed) {
            console.warn(`${jobs[index].label}: ${error.message}`);
            if (jobs[index].critical) {
              criticalFailures.push(error);
            }
          }
        } finally {
          publish(index, 1);
        }
        settledSinceYield++;
        if (settledSinceYield >= 3 && cursor < jobs.length) {
          settledSinceYield = 0;
          await yieldToBrowser();
        }
      }
    }

    await Promise.all(
      Array.from(
        { length: Math.min(concurrency, jobs.length) },
        () => worker(),
      ),
    );
    if (criticalFailures.length) {
      throw new AggregateError(
        criticalFailures,
        `${criticalFailures.length} aset penting gagal dimuat.`,
      );
    }
  }

  async function loadAll({ prepare, prepareSteps = [] } = {}) {
    if (disposed) return;
    const generation = ++loadGeneration;
    const jobs = collectJobs();
    const steps = prepareSteps.length
      ? prepareSteps
      : prepare
        ? [{ label: "Menyiapkan dunia mimpi...", weight: 1, run: prepare }]
        : [];
    const preparationWeight = steps.reduce(
      (sum, step) => sum + Math.max(1, Number(step.weight) || 1),
      0,
    );
    const resourceWeight = jobs.reduce(
      (sum, job) => sum + job.weight,
      0,
    );
    const total = resourceWeight + FONT_WEIGHT_MIB + preparationWeight;
    let done = 0;
    const reportCurrent = (nextDone, detail = "") => {
      if (disposed || generation !== loadGeneration) return;
      done = Math.max(done, nextDone);
      updateProgress(done, total, detail);
    };

    updateProgress(0, total);
    await runPool(jobs, 4, (completedWeight) =>
      reportCurrent(completedWeight),
    );
    if (disposed || generation !== loadGeneration) return;
    done = resourceWeight;
    if (document.fonts?.ready) {
      try {
        await withTimeout(
          document.fonts.ready,
          FONT_LOAD_TIMEOUT_MS,
          "Font web",
        );
      } catch (error) {
        console.warn(`${error.message} Game memakai font fallback.`);
      }
    }
    reportCurrent(resourceWeight + FONT_WEIGHT_MIB);

    for (const step of steps) {
      if (disposed || generation !== loadGeneration) return;
      const weight = Math.max(1, Number(step.weight) || 1);
      const startedAt = done;
      const report = (fraction, detail = step.label) => {
        if (disposed || generation !== loadGeneration) return;
        const progress = Math.min(1, Math.max(0, Number(fraction) || 0));
        reportCurrent(startedAt + weight * progress, detail);
      };
      report(0);
      await runPreparationStep(step, report, generation);
      if (disposed || generation !== loadGeneration) return;
      done = startedAt + weight;
      report(1);
    }

    flushProgress();
    if (loadingStatus) {
      loadingStatus.textContent = "Jalannya sudah terbuka.";
    }
    await new Promise((resolve) => scope.timeout(resolve, 350));
    loadingScreen?.classList.add("loading-hidden");
    await new Promise((resolve) => scope.timeout(resolve, 1100));
    loadingScreen?.remove();
    loadingScreen = null;
    loadingBar = null;
    loadingStatus = null;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    loadGeneration++;
    resourceControllers.forEach((controller) => controller.abort());
    preparationControllers.forEach((controller) => controller.abort());
    resourceControllers.clear();
    preparationControllers.clear();
    scope.cancelAnimationFrame(progressFrame);
    progressFrame = null;
    pendingProgress = null;
    pending.clear();
    mediaResources.forEach((resource) => {
      if (resource.objectUrl) URL.revokeObjectURL(resource.objectUrl);
      resource.users.clear();
    });
    mediaResources.clear();
    retainedStaticImages.forEach((image) => {
      image.removeAttribute("src");
    });
    retainedStaticImages.clear();
    decodedStaticImages.clear();
    pendingStaticDecodes = 0;
    audioPackPromise = null;
    releaseOpeningFrameAssets();
    releaseBinaryAsset(ASSETS.audioPack);
    Object.values(ASSETS.micaPacks).forEach((pack) => {
      pack.urls.forEach(releaseBinaryAsset);
    });
    scope.dispose();
  }

  function getStats() {
    let mediaReferences = 0;
    let mediaObjectUrls = 0;
    mediaResources.forEach((resource) => {
      mediaReferences += resource.users.size;
      if (resource.objectUrl) mediaObjectUrls++;
    });
    return {
      ...getBinaryAssetStats(),
      pendingResources: pending.size,
      activeResourceFetches: resourceControllers.size,
      activePreparationSteps: preparationControllers.size,
      decodedStaticImages: decodedStaticImages.size,
      retainedStaticImages: retainedStaticImages.size,
      pendingStaticDecodes,
      staticDecodeAttempts,
      staticDecodeFailures,
      mediaObjectUrls,
      mediaReferences,
      disposed,
    };
  }

  return {
    loadAll,
    prepareStaticImages,
    refreshInteractionImages,
    getStats,
    dispose,
  };
}
