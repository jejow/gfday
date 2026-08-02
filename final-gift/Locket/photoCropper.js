/**
 * photoCropper.js
 * ────────────────────────────────────────────────────────────────
 * Opens a full-screen photo adjuster where the user can pan, zoom,
 * and rotate their photo.  An SVG overlay shows the exact UV shape
 * of the target frame so they can see exactly what will be visible.
 *
 * Usage:
 *   import { openCropper } from './photoCropper.js';
 *   const dataUrl = await openCropper(file, 'baseheart');  // resolves with cropped dataURL
 *
 * pendantKey → one of: 'baseclock' | 'baseheart' | 'basemetal'
 * ────────────────────────────────────────────────────────────────
 */

// ── Frame shape definitions ─────────────────────────────────────
// Each shape is described as an SVG viewBox + path to draw the
// visible "hole" of the locket. Coordinates are in a 0-1024 space
// so the overlay scales to any size.

const FRAME_SHAPES = {
  baseclock: {
    label: 'Clock',
    viewBox: '0 0 1024 1024',
    // Exact UV layout from frame1
    path: 'M 987.122,709.079 L 1016.441,612.600 L 1026.375,512.255 L 1016.541,411.901 L 987.318,315.393 L 939.829,226.441 L 875.898,148.463 L 797.984,84.455 L 709.079,36.878 L 612.600,7.559 L 512.255,-2.374 L 411.901,7.459 L 315.393,36.682 L 226.441,84.171 L 148.463,148.102 L 84.455,226.016 L 36.878,314.921 L 7.559,411.400 L -2.374,511.745 L 7.459,612.099 L 36.682,708.607 L 84.172,797.559 L 148.102,875.537 L 226.017,939.545 L 314.922,987.122 L 411.400,1016.441 L 511.745,1026.374 L 612.099,1016.541 L 708.607,987.318 L 797.559,939.829 L 875.537,875.898 L 939.545,797.984 Z',
    aspect: 1,
  },
  baseheart: {
    label: 'Heart',
    viewBox: '0 0 1024 1024',
    // Exact UV outline exported from the GLB's primary Heart photo mesh. This
    // fills the real pendant area instead of leaving the wide transparent
    // margin produced by the former generic heart path.
    path: 'M 695.822,829.161 L 734.074,779.814 L 774.122,726.442 L 807.364,679.251 L 839.661,624.931 L 876.878,550.170 L 910.271,464.403 L 931.098,377.062 L 940.271,295.226 L 938.700,225.968 L 925.763,163.000 L 900.836,100.032 L 859.559,46.628 L 797.569,12.355 L 726.392,0.000 L 657.547,12.355 L 597.455,43.775 L 552.531,88.618 L 515.191,114.395 L 477.852,88.618 L 432.928,43.775 L 372.835,12.355 L 303.991,0.000 L 232.813,12.355 L 170.825,46.629 L 129.547,100.032 L 104.620,163.000 L 91.683,225.968 L 91.434,259.209 L 110.052,380.861 L 119.775,464.088 L 153.505,550.170 L 190.721,624.931 L 223.019,679.251 L 256.261,726.442 L 296.309,779.814 L 334.561,829.160 L 362.412,864.273 L 385.444,891.990 L 409.236,919.149 L 437.588,952.305 L 474.300,998.010 L 515.191,1024.000 L 556.083,998.010 L 592.795,952.305 L 621.147,919.149 L 644.939,891.990 L 667.970,864.273 Z',
    aspect: 1,
  },
  basemetal: {
    label: 'Metal',
    viewBox: '0 0 1024 1024',
    // Exact UV layout from frame5
    path: 'M 940.103,947.745 L 1002.416,855.964 L 1008.424,176.766 L 855.965,21.584 L 176.766,15.576 L 21.584,168.036 L 15.575,847.234 L 168.036,1002.416 L 847.235,1008.424 Z',
    aspect: 1,
  },
};

// ── Public API ──────────────────────────────────────────────────

/**
 * Opens the cropper modal for the given image file and pendant type.
 * Resolves with a transparent WebP dataURL of the cropped result, or null if
 * the user cancelled.
 *
 * @param {File|string} source   A File object or an existing dataURL
 * @param {string}      pendantKey  'baseclock' | 'baseheart' | 'basemetal'
 * @returns {Promise<string|null>}
 */
function readCropSource(source) {
  if (typeof source === 'string') return Promise.resolve(source);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => resolve(event.target?.result || '');
    reader.onerror = reject;
    reader.readAsDataURL(source);
  });
}

function loadCropImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = dataUrl;
  });
}

function shapePathForCanvas(shape, size) {
  const scaled = shape.path.replace(/[\d.-]+/g, (value) => ((parseFloat(value) / 1024) * size).toFixed(3));
  return new Path2D(scaled);
}

/** Reframes an existing source without opening the interactive editor. */
export async function autoCropToPendant(source, pendantKey) {
  const shape = FRAME_SHAPES[pendantKey] || FRAME_SHAPES.baseclock;
  const dataUrl = await readCropSource(source);
  const image = await loadCropImage(dataUrl);
  const size = 1024;
  const output = document.createElement('canvas');
  output.width = size;
  output.height = size;
  const context = output.getContext('2d');
  const scale = Math.max(size / image.naturalWidth, size / image.naturalHeight);

  context.save();
  context.beginPath();
  context.clip(shapePathForCanvas(shape, size));
  context.translate(size / 2, size / 2);
  context.scale(scale, scale);
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  context.restore();

  return output.toDataURL('image/webp', 0.82);
}

export function openCropper(source, pendantKey) {
  return new Promise((resolve) => {
    const shapeInfo = FRAME_SHAPES[pendantKey] || FRAME_SHAPES.baseclock;

    // ── Build overlay DOM ──────────────────────────────────────
    const overlay = document.createElement('div');
    overlay.className = 'pc-overlay';
    overlay.innerHTML = `
      <div class="pc-modal">
        <header class="pc-header">
          <span class="pc-title">Adjust Photo</span>
          <span class="pc-hint">Drag · Pinch · Scroll to zoom · Use buttons to rotate</span>
        </header>

        <div class="pc-stage-wrap">
          <div class="pc-stage" id="pc-stage">
            <!-- The photo lives on a canvas -->
            <canvas class="pc-canvas" id="pc-canvas"></canvas>
            <!-- SVG shape overlay (the "hole" mask guide) -->
            <svg class="pc-shape-svg" viewBox="${shapeInfo.viewBox}" preserveAspectRatio="none" aria-hidden="true">
              <!-- Darken everything OUTSIDE the shape using evenodd fill rule -->
              <defs>
                <mask id="pc-hole-mask">
                  <rect width="1024" height="1024" fill="white"/>
                  <path d="${shapeInfo.path}" fill="black"/>
                </mask>
              </defs>
              <!-- Dark vignette outside shape -->
              <rect width="1024" height="1024" fill="rgba(0,0,0,0.62)" mask="url(#pc-hole-mask)"/>
              <!-- Glowing border around the shape -->
              <path class="pc-shape-border" d="${shapeInfo.path}" fill="none" stroke="rgba(216,180,93,0.9)" stroke-width="8"/>
            </svg>
          </div>
        </div>

        <div class="pc-controls">
          <button type="button" class="pc-ctrl-btn" id="pc-rot-left"  title="Rotate left">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.7"/>
            </svg>
          </button>
          <button type="button" class="pc-ctrl-btn" id="pc-rot-right" title="Rotate right">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-.49-4.7"/>
            </svg>
          </button>
          <button type="button" class="pc-ctrl-btn" id="pc-zoom-out" title="Zoom out">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>
            </svg>
          </button>
          <button type="button" class="pc-ctrl-btn" id="pc-zoom-in" title="Zoom in">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>
            </svg>
          </button>
          <button type="button" class="pc-ctrl-btn pc-ctrl-btn-text" id="pc-flip-horizontal" title="Flip horizontally" aria-label="Flip horizontally">Flip H</button>
          <button type="button" class="pc-ctrl-btn pc-ctrl-btn-text" id="pc-flip-vertical" title="Flip vertically" aria-label="Flip vertically">Flip V</button>
          <button type="button" class="pc-ctrl-btn" id="pc-reset" title="Reset">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.7"/><path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48 2.83 2.83"/>
            </svg>
          </button>
        </div>

        <div class="pc-actions">
          <button type="button" class="pc-btn pc-cancel" id="pc-cancel">Cancel</button>
          <button type="button" class="pc-btn pc-confirm" id="pc-confirm">Use this crop</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('pc-visible'));

    // ── Elements ───────────────────────────────────────────────
    const stageEl = overlay.querySelector('#pc-stage');
    const canvasEl = overlay.querySelector('#pc-canvas');
    const ctx = canvasEl.getContext('2d');
    const cancelBtn = overlay.querySelector('#pc-cancel');
    const confirmBtn = overlay.querySelector('#pc-confirm');

    // ── State ──────────────────────────────────────────────────
    let img = null;
    let transform = { x: 0, y: 0, scale: 1, rotation: 0, flipX: 1, flipY: 1 };
    let stageSize = 0;   // stage is square; we read this after mount

    // ── Load image ─────────────────────────────────────────────
    function loadSource(src) {
      return new Promise((res, rej) => {
        const image = new Image();
        image.onload = () => res(image);
        image.onerror = rej;
        image.src = src;
      });
    }

    async function init() {
      let dataUrl;
      if (typeof source === 'string') {
        dataUrl = source;
      } else {
        dataUrl = await readFileAsDataUrl(source);
      }
      img = await loadSource(dataUrl);
      stageSize = stageEl.offsetWidth;

      canvasEl.width = stageSize;
      canvasEl.height = stageSize;

      fitImageToStage();
      render();
    }

    function readFileAsDataUrl(file) {
      return new Promise((res, rej) => {
        const reader = new FileReader();
        reader.onload = e => res(e.target.result);
        reader.onerror = rej;
        reader.readAsDataURL(file);
      });
    }

    /** Scale image to fill stage, centered */
    function fitImageToStage() {
      if (!img) return;
      const scale = Math.max(stageSize / img.naturalWidth, stageSize / img.naturalHeight);
      transform = { x: 0, y: 0, scale, rotation: 0, flipX: 1, flipY: 1 };
    }

    // ── Render ─────────────────────────────────────────────────
    function render() {
      if (!img) return;
      ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
      ctx.save();
      ctx.translate(canvasEl.width / 2 + transform.x, canvasEl.height / 2 + transform.y);
      ctx.rotate(transform.rotation);
      ctx.scale(transform.scale * transform.flipX, transform.scale * transform.flipY);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
    }

    // ── Pointer drag (pan) ─────────────────────────────────────
    let pointerDown = false;
    let lastPointer = { x: 0, y: 0 };
    let lastPinchDist = 0;

    stageEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return; // handled by touch events
      pointerDown = true;
      lastPointer = { x: e.clientX, y: e.clientY };
      stageEl.setPointerCapture(e.pointerId);
    });

    stageEl.addEventListener('pointermove', (e) => {
      if (!pointerDown || e.pointerType === 'touch') return;
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      transform.x += dx;
      transform.y += dy;
      lastPointer = { x: e.clientX, y: e.clientY };
      render();
    });

    stageEl.addEventListener('pointerup', () => { pointerDown = false; });
    stageEl.addEventListener('pointercancel', () => { pointerDown = false; });

    // ── Touch (pan + pinch-zoom) ───────────────────────────────
    stageEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (e.touches.length === 2) {
        lastPinchDist = pinchDist(e.touches);
      } else {
        lastPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    }, { passive: false });

    stageEl.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (e.touches.length === 2) {
        const dist = pinchDist(e.touches);
        const delta = dist / lastPinchDist;
        transform.scale = clampScale(transform.scale * delta);
        lastPinchDist = dist;
      } else {
        const dx = e.touches[0].clientX - lastPointer.x;
        const dy = e.touches[0].clientY - lastPointer.y;
        transform.x += dx;
        transform.y += dy;
        lastPointer = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
      render();
    }, { passive: false });

    // ── Scroll / wheel zoom ────────────────────────────────────
    stageEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.08 : 0.93;
      transform.scale = clampScale(transform.scale * factor);
      render();
    }, { passive: false });

    // ── Control buttons ────────────────────────────────────────
    function bindControl(id, action) {
      const button = overlay.querySelector(id);
      if (!button) return;
      button.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        action();
        render();
      });
    }

    bindControl('#pc-rot-left', () => {
      transform.rotation -= Math.PI / 8;
    });
    bindControl('#pc-rot-right', () => {
      transform.rotation += Math.PI / 8;
    });
    bindControl('#pc-zoom-in', () => {
      transform.scale = clampScale(transform.scale * 1.22);
    });
    bindControl('#pc-zoom-out', () => {
      transform.scale = clampScale(transform.scale * 0.8);
    });
    bindControl('#pc-flip-horizontal', () => {
      transform.flipX *= -1;
    });
    bindControl('#pc-flip-vertical', () => {
      transform.flipY *= -1;
    });
    bindControl('#pc-reset', () => {
      fitImageToStage();
    });

    // ── Confirm: bake the canvas to a transparent WebP dataURL ──
    confirmBtn.addEventListener('click', () => {
      const output = bakeOutput(shapeInfo);
      dismiss();
      resolve(output);
    });

    cancelBtn.addEventListener('click', () => {
      dismiss();
      resolve(null);
    });

    // ── Bake final image ───────────────────────────────────────
    /**
     * Renders the current view into an output canvas clipped to the
     * frame shape, then returns a transparent WebP dataURL.
     */
    function bakeOutput(shape) {
      const size = 1024; // output resolution
      const out = document.createElement('canvas');
      out.width = size;
      out.height = size;
      const octx = out.getContext('2d');

      // Clip to the frame shape
      const path2d = shapeToPath2D(shape.path, size);
      octx.save();
      octx.beginPath();
      octx.clip(path2d);

      // Draw the photo with the same transform (scaled to output size)
      const ratio = size / stageSize;
      octx.translate(size / 2 + transform.x * ratio, size / 2 + transform.y * ratio);
      octx.rotate(transform.rotation);
      octx.scale(transform.scale * transform.flipX * ratio, transform.scale * transform.flipY * ratio);
      octx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      octx.restore();

      return out.toDataURL('image/webp', 0.82);
    }

    /**
     * Converts our SVG path string (0-100 space) to a Path2D at the
     * given pixel size.
     */
    function shapeToPath2D(svgPath, size) {
      // Scale each number in the path from 0-1024 → 0-size
      const scaled = svgPath.replace(/[\d.-]+/g, (n) =>
        ((parseFloat(n) / 1024) * size).toFixed(3),
      );
      return new Path2D(scaled);
    }

    // ── Helpers ────────────────────────────────────────────────
    function pinchDist(touches) {
      const dx = touches[0].clientX - touches[1].clientX;
      const dy = touches[0].clientY - touches[1].clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }

    function clampScale(s) {
      return Math.min(Math.max(s, 0.1), 10);
    }

    function dismiss() {
      overlay.classList.remove('pc-visible');
      setTimeout(() => overlay.remove(), 380);
    }

    // ── Start ──────────────────────────────────────────────────
    init().catch((err) => {
      console.error('[photoCropper] init failed:', err);
      dismiss();
      resolve(null);
    });
  });
}
