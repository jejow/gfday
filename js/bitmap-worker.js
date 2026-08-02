let maxConcurrentDecodes = 2;
const decodeQueue = [];
let activeDecodes = 0;

async function decodeRequest(request) {
  const {
    id,
    url,
    blob,
    label,
    rasterize = false,
    resizeWidth = null,
    resizeHeight = null,
  } = request;

  try {
    let sourceBlob = blob;
    if (!sourceBlob) {
      const response = await fetch(url, { cache: "force-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      sourceBlob = await response.blob();
    }
    const shouldResize =
      Number.isFinite(resizeWidth) &&
      resizeWidth > 0 &&
      Number.isFinite(resizeHeight) &&
      resizeHeight > 0;
    const resizeOptions = shouldResize
      ? {
        resizeWidth: Math.round(resizeWidth),
        resizeHeight: Math.round(resizeHeight),
        resizeQuality: "low",
      }
      : undefined;

    let bitmap = null;
    if (resizeOptions) {
      try {
        // Decode langsung ke ukuran render. Jalur lama mendekode JPG Full HD,
        // menggambarnya lagi ke OffscreenCanvas, lalu membuat bitmap kedua.
        // Resize saat decode menghindari alokasi dan rasterisasi ganda itu.
        bitmap = await createImageBitmap(sourceBlob, resizeOptions);
      } catch (resizeError) {
        const decoded = await createImageBitmap(sourceBlob);
        if ("OffscreenCanvas" in self) {
          const canvas = new OffscreenCanvas(
            resizeOptions.resizeWidth,
            resizeOptions.resizeHeight,
          );
          const context = canvas.getContext("2d", {
            alpha: true,
            desynchronized: true,
          });
          if (context) {
            context.imageSmoothingEnabled = false;
            context.drawImage(decoded, 0, 0, canvas.width, canvas.height);
            bitmap = canvas.transferToImageBitmap();
          }
        }
        if (!bitmap) bitmap = decoded;
        else decoded.close();
      }
    } else {
      const decoded = await createImageBitmap(sourceBlob);
      bitmap = decoded;
      if (rasterize && "OffscreenCanvas" in self) {
        const canvas = new OffscreenCanvas(decoded.width, decoded.height);
        const context = canvas.getContext("2d", {
          alpha: true,
          desynchronized: true,
        });
        if (context) {
          context.imageSmoothingEnabled = false;
          context.drawImage(decoded, 0, 0);
          bitmap = canvas.transferToImageBitmap();
          decoded.close();
        }
      }
    }
    self.postMessage({ id, bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({
      id,
      error: `Gagal mendekode ${label || url}: ${error.message}`,
    });
  }
}

function pumpDecodeQueue() {
  while (
    activeDecodes < maxConcurrentDecodes &&
    decodeQueue.length > 0
  ) {
    const request = decodeQueue.shift();
    activeDecodes++;
    void decodeRequest(request).finally(() => {
      activeDecodes--;
      pumpDecodeQueue();
    });
  }
}

self.addEventListener("message", (event) => {
  const request = event.data || {};
  if (request.type === "release") {
    for (const bitmap of request.bitmaps || []) {
      bitmap?.close?.();
    }
    return;
  }
  if (request.type === "configure") {
    maxConcurrentDecodes = Math.min(
      4,
      Math.max(1, Math.floor(Number(request.maxConcurrency) || 2)),
    );
    pumpDecodeQueue();
    return;
  }
  if (!request.id || (!request.url && !request.blob)) return;
  decodeQueue.push(request);
  pumpDecodeQueue();
});
