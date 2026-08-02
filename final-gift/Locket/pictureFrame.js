import * as THREE from 'three';

export const STORAGE_KEY = 'tangna-frame-v1';

const FRAME_MAP = {
  baseclock: ['frame1', 'frame2'],
  baseheart: ['frame4', 'frame3'],
  basemetal: ['frame5', 'frame6'],
};

const FRAME_TEXTURE_FIXES = {
  // frame1 and frame5 have mirrored UV winding in the source mesh —
  // a photo facing right comes out facing left on these two. flipX
  // mirrors the texture horizontally to compensate.
  frame1: { slot: 'slot1', rotation: 0, flipX: true },
  frame2: { slot: 'slot2', rotation: 0 },
  // The final gift uses ordinary portrait photos, so preserve their aspect
  // ratio and cover-fit them into the two Heart frame surfaces.
  frame3: { slot: 'slot2', rotation: 0 },
  frame4: { slot: 'slot1', rotation: 0 },
  frame5: { slot: 'slot1', rotation: 0, flipX: true },
  frame6: { slot: 'slot2', rotation: 0 },
};

export function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        canvas.getContext('2d').drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.75));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
  });
}

/**
 * Same resize/compress logic as compressImage but accepts a dataURL
 * string (e.g. the output of the photo cropper) rather than a File.
 */
export function compressDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1200;
      let { width, height } = img;

      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.75));
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export function savePendantPhotos(pendantKey, photos) {
  try {
    const all = loadSaved();
    all[pendantKey] = photos;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch (err) {
    console.warn('[PictureFrame] localStorage save failed:', err);
  }
}

export function initPictureFrame({ gltfScene, pendantKey, photos = null }) {
  const frameNames = FRAME_MAP[pendantKey];
  if (!frameNames) {
    console.warn('[PictureFrame] Unknown pendantKey:', pendantKey);
    return { dispose: () => { } };
  }

  const frameEntries = collectFrameEntries(gltfScene, frameNames);
  if (frameEntries.length === 0) {
    console.warn('[PictureFrame] No meshes found for:', frameNames);
    return { dispose: () => { } };
  }



  const saved = photos || loadSaved()[pendantKey];
  const textureLoads = [];
  const materials = frameEntries.map((entry, index) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffdca8),
      side: THREE.DoubleSide,
      transparent: false,
      // The frame insert plane sits flush against the locket's inner shell
      // geometry, which causes z-fighting: whichever face "wins" the depth
      // test at render time is random per-frame, so one photo can flicker
      // out or render as the plain shell material behind it. Push this
      // material's fragments slightly toward the camera so the photo always
      // wins.
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });

    entry.mesh.material = material;
    entry.mesh.userData.isPhotoFrame = true;
    entry.mesh.renderOrder = 10;
    const uvInfo = normalizeFrameUvs(entry.mesh);

    const textureFix = FRAME_TEXTURE_FIXES[entry.frameName] || {};
    const frameSlotIndex = Math.max(0, frameNames.indexOf(entry.frameName));
    const slotKey = textureFix.slot || (frameSlotIndex % 2 === 0 ? 'slot1' : 'slot2');
    const imageData =
      typeof saved === 'string'
        ? saved
        : saved?.[entry.frameName] || saved?.[slotKey] || saved?.slot1 || saved?.slot2 || null;

    console.log(`[PictureFrame] "${entry.frameName}" -> slot="${slotKey}", hasImage=${!!imageData}, aspect=${(uvInfo?.aspect || 1).toFixed(2)}`);

    // Expose the decode work to the viewer so its loading layer does not fade
    // before the published photo textures can actually be drawn.
    textureLoads.push(applyImage(material, imageData, textureFix, uvInfo?.aspect || 1));
    return material;
  });

  console.log(`[PictureFrame] Applied photos for [${frameNames.join(', ')}]`);

  return {
    ready: Promise.allSettled(textureLoads),
    dispose() {
      materials.forEach((material) => {
        if (material.map) material.map.dispose();
        material.dispose();
      });
    },
  };
}

function collectFrameEntries(gltfScene, frameNames) {
  const entries = [];
  const seenMeshes = new Set();

  frameNames.forEach((frameName) => {
    const node = gltfScene.getObjectByName(frameName);
    if (!node) return;

    const addMesh = (mesh) => {
      if (!mesh?.isMesh || seenMeshes.has(mesh.uuid)) return;
      seenMeshes.add(mesh.uuid);
      entries.push({ mesh, frameName });
    };

    if (node.isMesh) addMesh(node);
    else node.traverse(addMesh);
  });

  return entries;
}

function normalizeFrameUvs(mesh) {
  const geometry = mesh.geometry;
  const position = geometry?.attributes?.position;
  if (!geometry || !position) return null;

  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const size = box.getSize(new THREE.Vector3());

  const axes = [
    { axis: 'x', size: Math.abs(size.x) },
    { axis: 'y', size: Math.abs(size.y) },
    { axis: 'z', size: Math.abs(size.z) },
  ].sort((a, b) => b.size - a.size);

  const uAxis = axes[0].axis;
  const vAxis = axes[1].axis;
  const uSize = Math.max(axes[0].size, 0.000001);
  const vSize = Math.max(axes[1].size, 0.000001);

  // If the mesh already has valid UVs from Blender, we use them directly
  // to preserve custom mapping, scaling, and rotation.
  if (geometry.attributes.uv) {
    console.log(`[PictureFrame] Using original Blender UVs for: ${mesh.name}`);
    return { aspect: uSize / vSize, uAxis, vAxis };
  }

  const uv = new Float32Array(position.count * 2);
  const vertex = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i);
    uv[i * 2] = (vertex[uAxis] - box.min[uAxis]) / uSize;
    uv[i * 2 + 1] = (vertex[vAxis] - box.min[vAxis]) / vSize;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.attributes.uv.needsUpdate = true;

  // Real shape of the frame face (u/v axis lengths), so the photo canvas can
  // match it instead of being forced into a square.
  return { aspect: uSize / vSize, uAxis, vAxis };
}

async function applyImage(material, imageDataUrl, textureFix = {}, aspect = 1) {
  if (!imageDataUrl) {
    if (material.map) material.map.dispose();
    material.map = dummyTexture();
    material.needsUpdate = true;
    return;
  }

  const source = await loadUprightImage(imageDataUrl);
  const canvas = createFittedCanvas(source, aspect, textureFix);

  if (material.map) material.map.dispose();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.center.set(0.5, 0.5);
  tex.repeat.set(textureFix.flipX ? -1 : 1, 1);
  tex.rotation = textureFix.rotation || 0;
  tex.needsUpdate = true;

  material.map = tex;
  material.needsUpdate = true;
}

// Decodes the image with EXIF orientation applied (createImageBitmap), so a
// portrait phone photo doesn't come out rotated/sideways on the frame.
// Falls back to a plain <img> on browsers without imageOrientation support.
async function loadUprightImage(imageDataUrl) {
  if (typeof createImageBitmap === 'function') {
    try {
      const blob = await (await fetch(imageDataUrl)).blob();
      return await createImageBitmap(blob, { imageOrientation: 'from-image' });
    } catch (err) {
      console.warn('[PictureFrame] createImageBitmap failed, falling back to <img>:', err);
    }
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = imageDataUrl;
  });
}

// True "cover" fit: canvas matches the frame's real aspect ratio, the photo
// is scaled up until it fully fills that canvas, then centered/cropped —
// no black bars, no squeezing.
function createFittedCanvas(source, aspect = 1, options = {}) {
  const srcW = source.width || source.naturalWidth || 512;
  const srcH = source.height || source.naturalHeight || 512;

  if (options.preserveCrop) {
    const preservedCanvas = document.createElement('canvas');
    preservedCanvas.width = srcW;
    preservedCanvas.height = srcH;
    preservedCanvas.getContext('2d').drawImage(source, 0, 0, srcW, srcH);
    return preservedCanvas;
  }

  const sourceRect = options.trimTransparent
    ? getOpaqueSourceRect(source, srcW, srcH)
    : { x: 0, y: 0, width: srcW, height: srcH };
  const overscan = Math.min(1.25, Math.max(1, Number(options.overscan) || 1));

  const targetLong = 1024;
  const canvasW = aspect >= 1 ? targetLong : Math.round(targetLong * aspect);
  const canvasH = aspect >= 1 ? Math.round(targetLong / aspect) : targetLong;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;

  const ctx = canvas.getContext('2d');
  const scale = Math.max(canvasW / sourceRect.width, canvasH / sourceRect.height) * overscan;
  const width = sourceRect.width * scale;
  const height = sourceRect.height * scale;
  const x = (canvasW - width) * 0.5;
  const y = (canvasH - height) * 0.5;
  ctx.drawImage(
    source,
    sourceRect.x,
    sourceRect.y,
    sourceRect.width,
    sourceRect.height,
    x,
    y,
    width,
    height,
  );

  return canvas;
}

// Published Locket crops are transparent WebP files. Older Heart crops used a
// smaller guide than the GLB mesh, leaving transparent padding visible inside
// the pendant. Detect the actual painted bounds so those existing uploads can
// be fitted like a cover image without needing users to upload them again.
function getOpaqueSourceRect(source, width, height) {
  const analysis = document.createElement('canvas');
  analysis.width = width;
  analysis.height = height;
  const context = analysis.getContext('2d', { willReadFrequently: true });

  try {
    context.drawImage(source, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (pixels[((y * width + x) * 4) + 3] <= 16) continue;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }

    if (maxX >= minX && maxY >= minY) {
      return {
        x: minX,
        y: minY,
        width: Math.max(1, maxX - minX + 1),
        height: Math.max(1, maxY - minY + 1),
      };
    }
  } catch (_error) {
    // A normal full-image cover remains safe if pixel inspection is blocked.
  }

  return { x: 0, y: 0, width, height };
}

function dummyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a2218';
  ctx.fillRect(0, 0, 1, 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  return texture;
}

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}
