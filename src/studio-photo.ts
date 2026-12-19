type Rect = { x: number; y: number; w: number; h: number };
type RGB = [number, number, number];
type StudioSide = 'front' | 'back' | 'left' | 'right';

interface LogoLayer {
  id: number;
  name: string;
  canvas: HTMLCanvasElement;
  thumb: string;
  x: number;
  y: number;
  width: number;
  rotation: number;
}

interface SideBuffer {
  original: ImageData;
  tinted: ImageData;
  garment: { midpoint: number; bounds: Rect };
}

const SIDE_ORDER: StudioSide[] = ['front', 'left', 'back', 'right'];
const SIDE_LABELS: Record<StudioSide, string> = {
  front: 'Depan',
  back: 'Belakang',
  left: 'Samping Kiri',
  right: 'Samping Kanan',
};

const SIDE_ANGLES: Record<StudioSide, number> = {
  front: 0,
  left: 90,
  back: 180,
  right: 270,
};
const luminance = (r: number, g: number, b: number) => Math.round(.2126 * r + .7152 * g + .0722 * b);
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export const MAX_YAW = 38;
export const MAX_PITCH = 14;
const MIN_LOGO_W = 28;
const MAX_LOGO_W = 540;

export function clampRotation(yaw: number, pitch: number) {
  const clean = (value: number) => (Object.is(value, -0) ? 0 : value);
  return {
    yaw: clean(clamp(Math.round(yaw * 10) / 10, -MAX_YAW, MAX_YAW)),
    pitch: clean(clamp(Math.round(pitch * 10) / 10, -MAX_PITCH, MAX_PITCH)),
  };
}

export function recolor(source: Uint8ClampedArray, target: Uint8ClampedArray, color: RGB, midpoint: number) {
  target.set(source);
  for (let i = 0; i < source.length; i += 4) {
    if (!source[i + 3]) continue;
    const delta = luminance(source[i], source[i + 1], source[i + 2]) - midpoint;
    const shade = delta / (delta < 0 ? Math.max(48, midpoint) : Math.max(64, 255 - midpoint));
    for (let c = 0; c < 3; c++) target[i + c] = color[c] + shade * (shade < 0 ? color[c] : 255 - color[c]);
  }
}

function garmentPixels(image: ImageData) {
  const { data, width, height } = image;
  const histogram = new Uint32Array(256);
  let left = width, top = height, right = 0, bottom = 0, count = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      left = Math.min(left, x);
      right = Math.max(right, x + 1);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y + 1);
      histogram[luminance(data[i], data[i + 1], data[i + 2])]++;
      count++;
    }
  }
  if (!count) throw new Error();
  let midpoint = 0;
  for (let remaining = count / 2; remaining > histogram[midpoint]; midpoint++) remaining -= histogram[midpoint];
  const bounds: Rect = { x: left, y: top, w: right - left, h: bottom - top };
  return { midpoint, bounds };
}

function imageHeader(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = (offset: number, text: string) => [...text].every((char, i) => bytes[offset + i] === char.charCodeAt(0));
  if (bytes.length >= 33 && signature(0, '\x89PNG\r\n\x1a\n') && view.getUint32(8) === 13 && signature(12, 'IHDR')) {
    return { type: 'image/png', width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let i = 2; i + 4 <= bytes.length && bytes[i++] === 0xff;) {
      while (bytes[i] === 0xff) i++;
      const marker = bytes[i++];
      if (marker === undefined || marker === 0xda || marker === 0xd9 || i + 2 > bytes.length) break;
      const length = view.getUint16(i);
      if (length < 2 || i + length > bytes.length) break;
      if (length >= 8 && marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { type: 'image/jpeg', width: view.getUint16(i + 5), height: view.getUint16(i + 3) };
      }
      i += length;
    }
  }
  if (bytes.length >= 25 && signature(0, 'RIFF') && signature(8, 'WEBP')) {
    const type = 'image/webp';
    const chunk = view.getUint32(16, true);
    const read24 = (i: number) => bytes[i] | bytes[i + 1] << 8 | bytes[i + 2] << 16;
    if (chunk > bytes.length - 20) return;
    if (chunk === 10 && signature(12, 'VP8X')) return { type, width: 1 + read24(24), height: 1 + read24(27) };
    if (chunk >= 5 && signature(12, 'VP8L') && bytes[20] === 0x2f) {
      const dims = view.getUint32(21, true);
      return { type, width: 1 + (dims & 0x3fff), height: 1 + ((dims >>> 14) & 0x3fff) };
    }
    if (chunk >= 10 && signature(12, 'VP8 ') && signature(23, '\x9d\x01\x2a')) {
      return { type, width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    }
  }
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

async function readLogo(file: File) {
  if (!file.size || file.size > 5_000_000) throw new Error('Pilih file hingga 5 MB.');
  const bytes = await file.arrayBuffer();
  const header = imageHeader(new Uint8Array(bytes));
  if (!header) throw new Error('Pilih file PNG, JPEG, atau WebP yang valid.');
  const fits = (w: number, h: number) => w > 0 && h > 0 && w <= 4096 && h <= 4096;
  if (!fits(header.width, header.height)) throw new Error('Dimensi logo maksimal 4.096 px per sisi.');
  const url = URL.createObjectURL(new Blob([bytes], { type: header.type }));
  try {
    const image = await loadImage(url).catch(() => { throw new Error('File logo tidak dapat dibaca.'); });
    if (!fits(image.naturalWidth, image.naturalHeight)) throw new Error('Dimensi logo maksimal 4.096 px per sisi.');
    const still = document.createElement('canvas');
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    still.width = Math.max(1, Math.round(image.naturalWidth * scale));
    still.height = Math.max(1, Math.round(image.naturalHeight * scale));
    still.getContext('2d')!.drawImage(image, 0, 0, still.width, still.height);
    const thumbCanvas = document.createElement('canvas');
    const tScale = Math.min(1, 72 / Math.max(still.width, still.height));
    thumbCanvas.width = Math.max(1, Math.round(still.width * tScale));
    thumbCanvas.height = Math.max(1, Math.round(still.height * tScale));
    thumbCanvas.getContext('2d')!.drawImage(still, 0, 0, thumbCanvas.width, thumbCanvas.height);
    return { canvas: still, thumb: thumbCanvas.toDataURL('image/png') };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function trimTransparentCanvas(image: HTMLImageElement) {
  const c = document.createElement('canvas');
  c.width = image.naturalWidth;
  c.height = image.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(image, 0, 0);
  const { data, width, height } = g.getImageData(0, 0, c.width, c.height);
  let left = width, top = height, right = 0, bottom = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 16) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right <= left || bottom <= top) return c;
  const trimmed = document.createElement('canvas');
  trimmed.width = right - left + 1;
  trimmed.height = bottom - top + 1;
  trimmed.getContext('2d')!.drawImage(c, left, top, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
  return trimmed;
}

export function initStudio(root: HTMLElement) {
  const get = <T extends HTMLElement>(key: string) => root.querySelector<T>(`[data-${key}]`)!;
  const canvas = get<HTMLCanvasElement>('canvas');
  const ghost = root.querySelector<HTMLCanvasElement>('[data-ghost]');
  const ghostCtx = ghost?.getContext('2d') ?? null;
  const base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const ctx = canvas.getContext('2d');
  const layer = base.getContext('2d', { willReadFrequently: true });
  if (!ctx || !layer) return;

  const stage = get('stage');
  const pivot = get('pivot');
  const stageLabel = root.querySelector<HTMLElement>('[data-stage-label]');
  const angleBadge = root.querySelector<HTMLElement>('[data-angle]');
  const autoSpinBtn = root.querySelector<HTMLButtonElement>('[data-auto-spin]');
  const rotateActions = get('rotate-actions');
  const sideButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-side]'));
  const turnButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-turn]'));
  const fallback = get<HTMLImageElement>('fallback');
  const controls = get('controls');
  const category = get<HTMLSelectElement>('category');
  const model = get<HTMLSelectElement>('model');
  const models = Array.from(model.options);
  const modelStatus = get('model-status');
  const swatches = Array.from(root.querySelectorAll<HTMLInputElement>('[name="studio-color"]'));
  const colorName = root.querySelector<HTMLElement>('[data-color-name]');
  const picker = get<HTMLInputElement>('custom-color');
  const hexInput = get<HTMLInputElement>('hex');
  const file = get<HTMLInputElement>('file');
  const fileStatus = get('file-status');
  const clearAll = get<HTMLButtonElement>('clear');
  const logoListEl = get('logo-list');
  const logoOverlay = get('logo-overlay');
  const placement = get<HTMLFieldSetElement>('placement');
  const activeLogoLabel = root.querySelector<HTMLElement>('[data-active-logo-name]');
  const activeSideLabel = root.querySelector<HTMLElement>('[data-active-side-label]');
  const snapButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-snap]'));
  const sizeSlider = root.querySelector<HTMLInputElement>('[data-slider="size"]')!;
  const rotateSlider = root.querySelector<HTMLInputElement>('[data-slider="rotation"]')!;
  const downloadBtn = root.querySelector<HTMLButtonElement>('[data-download]');
  const downloadAllBtn = root.querySelector<HTMLButtonElement>('[data-download-all]');
  const downloadStatus = root.querySelector<HTMLElement>('[data-download-status]');
  const toastEl = root.querySelector<HTMLElement>('[data-toast]');
  const toastTextEl = root.querySelector<HTMLElement>('[data-toast-text]');
  const quote = get<HTMLAnchorElement>('quote');

  let toastTimer = 0;
  let hex = '', loadRequest = 0, nextLogoId = 1;
  let activeSide: StudioSide = 'front';
  const sideCache = new Map<string, SideBuffer>();
  const tintedCanvasCache = new Map<string, HTMLCanvasElement>();
  let currentBuffer: SideBuffer | undefined;

  const logosBySide: Record<StudioSide, LogoLayer[]> = {
    front: [],
    back: [],
    left: [],
    right: [],
  };
  let selectedId: number | null = null;
  let yaw = 0, pitch = 0;

  let logoDrag: {
    id: number;
    pointerId: number;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origWidth: number;
    origDist: number;
  } | undefined;

  let rotateDrag: { id: number; lastX: number; lastY: number; accumX: number } | undefined;
  let spinTimer = 0;

  function stopAutoSpin() {
    if (!spinTimer) return;
    window.clearInterval(spinTimer);
    spinTimer = 0;
    if (autoSpinBtn) autoSpinBtn.setAttribute('aria-pressed', 'false');
  }

  function getTintedCanvas(modelSlug: string, side: StudioSide, buf: SideBuffer): HTMLCanvasElement {
    const key = `${modelSlug}:${side}:${hex || 'orig'}`;
    const existing = tintedCanvasCache.get(key);
    if (existing) return existing;
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    const g = c.getContext('2d')!;
    if (hex) {
      const color: RGB = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
      recolor(buf.original.data, buf.tinted.data, color, buf.garment.midpoint);
      g.putImageData(buf.tinted, 0, 0);
    } else {
      g.putImageData(buf.original, 0, 0);
    }
    if (tintedCanvasCache.size > 48) {
      const firstKey = tintedCanvasCache.keys().next().value;
      if (firstKey) tintedCanvasCache.delete(firstKey);
    }
    tintedCanvasCache.set(key, c);
    return c;
  }

  function stepSide(dir: number, fromDrag = false) {
    const idx = SIDE_ORDER.indexOf(activeSide);
    activeSide = SIDE_ORDER[(idx + dir + SIDE_ORDER.length) % SIDE_ORDER.length];
    void showCurrentSide(dir, fromDrag);
  }

  function showToast(message: string) {
    if (!toastEl || !toastTextEl) return;
    toastTextEl.textContent = message;
    toastEl.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.hidden = true;
    }, 3800);
  }

  function currentLogos() {
    return logosBySide[activeSide];
  }

  function activeLogo() {
    return currentLogos().find((item) => item.id === selectedId);
  }

  function logoHeight(item: LogoLayer) {
    return item.width * (item.canvas.height / item.canvas.width);
  }

  function getSideSrc(option: HTMLOptionElement, side: StudioSide) {
    const map: Record<StudioSide, string | undefined> = {
      front: option.dataset.srcFront,
      back: option.dataset.srcBack,
      left: option.dataset.srcLeft,
      right: option.dataset.srcRight,
    };
    return map[side] || option.dataset.srcFront || '';
  }

  function defaultSpot(index: number) {
    const b = currentBuffer?.garment.bounds ?? { x: 160, y: 120, w: 400, h: 480 };
    const spots = activeSide === 'front'
      ? [
          { x: b.x + b.w * .62, y: b.y + b.h * .36, w: b.w * .18 },
          { x: b.x + b.w * .38, y: b.y + b.h * .36, w: b.w * .18 },
          { x: b.x + b.w * .50, y: b.y + b.h * .46, w: b.w * .34 },
          { x: b.x + b.w * .50, y: b.y + b.h * .68, w: b.w * .24 },
        ]
      : activeSide === 'back'
        ? [
            { x: b.x + b.w * .50, y: b.y + b.h * .38, w: b.w * .38 },
            { x: b.x + b.w * .50, y: b.y + b.h * .22, w: b.w * .20 },
            { x: b.x + b.w * .50, y: b.y + b.h * .62, w: b.w * .28 },
          ]
        : [
            { x: b.x + b.w * .50, y: b.y + b.h * .36, w: b.w * .26 },
            { x: b.x + b.w * .50, y: b.y + b.h * .56, w: b.w * .24 },
          ];
    const baseSpot = spots[index % spots.length];
    const stagger = Math.floor(index / spots.length) * 18;
    return {
      x: clamp(baseSpot.x + stagger, 60, canvas.width - 60),
      y: clamp(baseSpot.y + stagger, 60, canvas.height - 60),
      width: clamp(Math.round(baseSpot.w), MIN_LOGO_W, MAX_LOGO_W),
    };
  }

  function applyRotation(nextYaw: number, nextPitch: number) {
    const clamped = clampRotation(nextYaw, nextPitch);
    yaw = clamped.yaw;
    pitch = clamped.pitch;
    pivot.style.setProperty('--yaw', `${yaw}deg`);
    pivot.style.setProperty('--pitch', `${pitch}deg`);
  }

  function updateSideButtons() {
    if (stageLabel) stageLabel.textContent = `Tampak ${SIDE_LABELS[activeSide]}`;
    if (angleBadge) angleBadge.textContent = `${SIDE_ANGLES[activeSide]}°`;
    if (activeSideLabel) activeSideLabel.textContent = SIDE_LABELS[activeSide];
    sideButtons.forEach((btn) => {
      const side = btn.dataset.side as StudioSide;
      const isSelected = side === activeSide;
      btn.setAttribute('aria-pressed', String(isSelected));
      const count = logosBySide[side].length;
      const badge = btn.querySelector<HTMLElement>('[data-side-count]');
      if (badge) {
        badge.textContent = count ? String(count) : '';
        badge.hidden = count === 0;
      }
    });
  }

  function updateQuote() {
    const colorText = hex.toUpperCase() || 'putih polos / asli';
    const summaryParts: string[] = [];
    for (const side of (['front', 'back', 'left', 'right'] as StudioSide[])) {
      if (logosBySide[side].length) {
        summaryParts.push(`${SIDE_LABELS[side]}: ${logosBySide[side].map((l) => l.name).join(', ')}`);
      }
    }
    const logoText = summaryParts.length
      ? `; logo (${summaryParts.join(' | ')}). File desain dilampirkan manual.`
      : '.';
    const catatan = `Simulasi Studio 4 Sisi: warna ${colorText}${logoText}`;
    quote.href = `/penawaran/?${new URLSearchParams({
      produk: category.selectedOptions[0].text,
      model: model.selectedOptions[0].text,
      catatan,
    })}`;
  }

  function renderSideToCanvas(buf: SideBuffer, side: StudioSide, targetCtx: CanvasRenderingContext2D, targetW: number, targetH: number) {
    const tmp = document.createElement('canvas');
    tmp.width = canvas.width;
    tmp.height = canvas.height;
    const tCtx = tmp.getContext('2d')!;
    if (hex) {
      const color: RGB = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
      recolor(buf.original.data, buf.tinted.data, color, buf.garment.midpoint);
      tCtx.putImageData(buf.tinted, 0, 0);
    } else {
      tCtx.putImageData(buf.original, 0, 0);
    }

    const scaleX = targetW / canvas.width;
    const scaleY = targetH / canvas.height;
    targetCtx.drawImage(tmp, 0, 0, targetW, targetH);

    for (const item of logosBySide[side]) {
      const h = logoHeight(item);
      targetCtx.save();
      targetCtx.translate(item.x * scaleX, item.y * scaleY);
      if (item.rotation) targetCtx.rotate((item.rotation * Math.PI) / 180);
      targetCtx.drawImage(
        item.canvas,
        -(item.width * scaleX) / 2,
        -(h * scaleY) / 2,
        item.width * scaleX,
        h * scaleY,
      );
      targetCtx.restore();
    }
  }

  function renderLogoList() {
    const list = currentLogos();
    clearAll.disabled = list.length === 0;
    if (!list.length) {
      logoListEl.innerHTML = '';
      logoListEl.hidden = true;
      return;
    }
    logoListEl.hidden = false;
    logoListEl.innerHTML = '';
    for (const item of list) {
      const row = document.createElement('div');
      row.className = `logo-list-item${item.id === selectedId ? ' is-selected' : ''}`;

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'logo-list-select';
      selectBtn.innerHTML = `<img src="${item.thumb}" alt="" /><span></span>`;
      selectBtn.querySelector('span')!.textContent = item.name;
      selectBtn.addEventListener('click', () => {
        selectedId = item.id;
        render();
      });

      const dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'logo-list-icon';
      dupBtn.title = 'Duplikat logo';
      dupBtn.setAttribute('aria-label', `Duplikat ${item.name}`);
      dupBtn.textContent = '⧉';
      dupBtn.addEventListener('click', () => {
        const clone: LogoLayer = {
          ...item,
          id: nextLogoId++,
          x: clamp(item.x + 26, 40, canvas.width - 40),
          y: clamp(item.y + 26, 40, canvas.height - 40),
        };
        logosBySide[activeSide].push(clone);
        selectedId = clone.id;
        fileStatus.textContent = `Logo diduplikat di sisi ${SIDE_LABELS[activeSide]}.`;
        render();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'logo-list-icon is-danger';
      delBtn.title = 'Hapus logo';
      delBtn.setAttribute('aria-label', `Hapus ${item.name}`);
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => removeLogo(item.id));

      row.append(selectBtn, dupBtn, delBtn);
      logoListEl.append(row);
    }
  }

  function renderOverlayHandles() {
    logoOverlay.innerHTML = '';
    for (const item of currentLogos()) {
      const h = logoHeight(item);
      const isSelected = item.id === selectedId;
      const box = document.createElement('div');
      box.className = `logo-box${isSelected ? ' is-selected' : ''}`;
      box.dataset.logoId = String(item.id);
      box.style.left = `${(item.x / canvas.width) * 100}%`;
      box.style.top = `${(item.y / canvas.height) * 100}%`;
      box.style.width = `${(item.width / canvas.width) * 100}%`;
      box.style.height = `${(h / canvas.height) * 100}%`;
      box.style.transform = `translate(-50%, -50%) rotate(${item.rotation}deg)`;

      box.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        const target = event.target as HTMLElement;
        if (target.closest('[data-logo-delete]')) return;
        event.stopPropagation();
        selectedId = item.id;
        const pt = pointerToCanvas(event);
        const isResize = Boolean(target.closest('[data-logo-resize]'));
        const origDist = Math.max(10, Math.hypot(pt.x - item.x, pt.y - item.y));
        logoDrag = {
          id: item.id,
          pointerId: event.pointerId,
          mode: isResize ? 'resize' : 'move',
          startX: pt.x,
          startY: pt.y,
          origX: item.x,
          origY: item.y,
          origWidth: item.width,
          origDist,
        };
        renderOverlayHandles();
        syncPlacementControls();
        renderLogoList();
        stage.setPointerCapture(event.pointerId);
      });

      if (isSelected) {
        for (const corner of ['nw', 'ne', 'sw', 'se']) {
          const grip = document.createElement('span');
          grip.className = `logo-resize-grip grip-${corner}`;
          grip.dataset.logoResize = corner;
          grip.title = 'Tarik untuk ubah ukuran logo';
          box.append(grip);
        }
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'logo-box-delete';
        del.dataset.logoDelete = '1';
        del.title = 'Hapus logo ini';
        del.setAttribute('aria-label', `Hapus ${item.name}`);
        del.textContent = '✕';
        del.addEventListener('click', (e) => {
          e.stopPropagation();
          removeLogo(item.id);
        });
        box.append(del);
      }

      logoOverlay.append(box);
    }
  }

  function syncPlacementControls() {
    const current = activeLogo();
    placement.disabled = !current;
    if (activeLogoLabel) {
      activeLogoLabel.textContent = current ? current.name : 'Pilih logo dulu';
    }
    const sizeOut = root.querySelector('[data-output="size"]');
    const rotOut = root.querySelector('[data-output="rotation"]');
    if (current) {
      const pct = Math.round(((current.width - MIN_LOGO_W) / (MAX_LOGO_W - MIN_LOGO_W)) * 95 + 5);
      sizeSlider.value = String(clamp(pct, 5, 100));
      rotateSlider.value = String(Math.round(current.rotation));
      if (sizeOut) sizeOut.textContent = `${sizeSlider.value}%`;
      if (rotOut) rotOut.textContent = `${rotateSlider.value}°`;
    } else {
      if (sizeOut) sizeOut.textContent = '-';
      if (rotOut) rotOut.textContent = '0°';
    }
  }

  function renderCanvasOnly() {
    if (!currentBuffer) return;
    ctx!.clearRect(0, 0, canvas.width, canvas.height);
    ctx!.drawImage(base, 0, 0);
    for (const item of currentLogos()) {
      const h = logoHeight(item);
      ctx!.save();
      ctx!.translate(item.x, item.y);
      if (item.rotation) ctx!.rotate((item.rotation * Math.PI) / 180);
      ctx!.drawImage(item.canvas, -item.width / 2, -h / 2, item.width, h);
      ctx!.restore();
    }
  }

  function render() {
    updateSideButtons();
    renderLogoList();
    syncPlacementControls();
    renderOverlayHandles();
    get('drag-help').textContent = currentLogos().length
      ? `Sisi ${SIDE_LABELS[activeSide]}: klik & seret logo untuk pindah, tarik sudut untuk resize, atau ganti sisi di tombol atas.`
      : `Pilih sisi (Depan / Belakang / Kiri / Kanan), ganti warna bebas, dan tambahkan logo sesuai keinginan.`;
    updateQuote();
    renderCanvasOnly();
  }

  function removeLogo(id: number) {
    logosBySide[activeSide] = logosBySide[activeSide].filter((item) => item.id !== id);
    if (selectedId === id) {
      const list = currentLogos();
      selectedId = list.length ? list[list.length - 1].id : null;
    }
    fileStatus.textContent = currentLogos().length
      ? `${currentLogos().length} logo di sisi ${SIDE_LABELS[activeSide]}.`
      : `Logo di sisi ${SIDE_LABELS[activeSide]} kosong.`;
    render();
  }

  let repaintFrame = 0;
  function repaint() {
    cancelAnimationFrame(repaintFrame);
    repaintFrame = requestAnimationFrame(() => {
      if (currentBuffer) {
        const tinted = getTintedCanvas(model.value, activeSide, currentBuffer);
        layer!.clearRect(0, 0, base.width, base.height);
        layer!.drawImage(tinted, 0, 0);
      }
      render();
    });
  }

  function setColor(value: string) {
    hex = value.toLowerCase();
    hexInput.value = hex.toUpperCase();
    if (hex) picker.value = hex;
    hexInput.removeAttribute('aria-invalid');
    get('color-status').textContent = '';
    swatches.forEach((swatch) => { swatch.checked = swatch.value === hex; });
    if (colorName) {
      const matched = swatches.find((swatch) => swatch.checked);
      colorName.textContent = matched?.dataset.name ?? (hex ? hex.toUpperCase() : 'Putih Asli');
    }
    repaint();
  }

  async function loadSideBuffer(option: HTMLOptionElement, side: StudioSide): Promise<SideBuffer> {
    const src = getSideSrc(option, side);
    const cacheKey = `${option.value}:${side}`;
    const cached = sideCache.get(cacheKey);
    if (cached) return cached;

    const photo = await loadImage(src);
    const tmp = document.createElement('canvas');
    tmp.width = base.width;
    tmp.height = base.height;
    const tCtx = tmp.getContext('2d', { willReadFrequently: true })!;
    const scale = Math.min(base.width / photo.naturalWidth, base.height / photo.naturalHeight) * .9;
    const w = photo.naturalWidth * scale, h = photo.naturalHeight * scale;
    tCtx.clearRect(0, 0, base.width, base.height);
    tCtx.drawImage(photo, (base.width - w) / 2, (base.height - h) / 2, w, h);
    const original = tCtx.getImageData(0, 0, base.width, base.height);
    const garment = garmentPixels(original);
    const tinted = tCtx.createImageData(base.width, base.height);
    const buf: SideBuffer = { original, tinted, garment };
    sideCache.set(cacheKey, buf);
    return buf;
  }

  function captureGhost(turnDir: number) {
    if (!ghost || !ghostCtx || canvas.hidden || !currentBuffer) return;
    ghostCtx.clearRect(0, 0, ghost.width, ghost.height);
    ghostCtx.drawImage(canvas, 0, 0);
    ghost.style.transition = 'none';
    ghost.style.opacity = '1';
    ghost.style.transform = 'translateX(0)';
    void ghost.offsetWidth;
    ghost.style.transition = '';
    const shift = turnDir ? turnDir * 20 : 0;
    ghost.style.opacity = '0';
    ghost.style.transform = `translateX(${shift}px)`;
  }

  async function showCurrentSide(turnDir = 0, _fromDrag = false) {
    const request = ++loadRequest;
    const choice = model.selectedOptions[0];
    const src = getSideSrc(choice, activeSide);
    if (!src) return;
    selectedId = currentLogos().length ? currentLogos()[currentLogos().length - 1].id : null;
    updateSideButtons();

    const cacheKey = `${choice.value}:${activeSide}`;
    const cached = sideCache.get(cacheKey);
    if (cached) {
      if (turnDir !== 0) captureGhost(turnDir);
      currentBuffer = cached;
      canvas.hidden = false;
      fallback.hidden = true;
      modelStatus.textContent = '';

      const tinted = getTintedCanvas(choice.value, activeSide, cached);
      layer!.clearRect(0, 0, base.width, base.height);
      layer!.drawImage(tinted, 0, 0);

      if (turnDir !== 0) {
        canvas.style.transition = 'none';
        canvas.style.opacity = '0';
        canvas.style.transform = `translateX(${-turnDir * 16}px)`;
        render();
        void canvas.offsetWidth;
        canvas.style.transition = '';
        canvas.style.opacity = '1';
        canvas.style.transform = 'translateX(0)';
      } else {
        render();
      }
      applyRotation(0, 0);
      return;
    }

    applyRotation(0, 0);
    currentBuffer = undefined;
    canvas.hidden = true;
    fallback.src = src;
    fallback.alt = `Tampak ${SIDE_LABELS[activeSide]} ${choice.text}`;
    fallback.hidden = false;
    modelStatus.textContent = `Memuat sisi ${SIDE_LABELS[activeSide]}…`;
    render();
    try {
      const buf = await loadSideBuffer(choice, activeSide);
      if (request !== loadRequest) return;
      currentBuffer = buf;
      repaint();
      canvas.setAttribute('aria-label', `Pratinjau ${choice.text}, tampak ${SIDE_LABELS[activeSide]}`);
      canvas.hidden = false;
      fallback.hidden = true;
      modelStatus.textContent = '';
      // Preload & pre-tint other 3 sides in background for instant 60fps 360° spinning
      for (const s of SIDE_ORDER) {
        if (s !== activeSide) {
          void loadSideBuffer(choice, s)
            .then((b) => { getTintedCanvas(choice.value, s, b); })
            .catch(() => {});
        }
      }
    } catch {
      if (request === loadRequest) modelStatus.textContent = 'Pratinjau sisi ini tidak dapat dimuat.';
    }
  }

  function pickCategory(preselect?: HTMLOptionElement) {
    model.replaceChildren(...models.filter((option) => option.dataset.category === category.value));
    model.selectedIndex = 0;
    if (preselect) model.value = preselect.value;
    void showCurrentSide();
  }

  async function drawExportBackdropAndWatermark(g: CanvasRenderingContext2D, W: number, H: number, wmWidth: number) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);

    const bgSrc = root.dataset.exportBg;
    if (bgSrc) {
      try {
        const bgImg = await loadImage(bgSrc);
        const scale = Math.max(W / bgImg.naturalWidth, H / bgImg.naturalHeight);
        const bw = bgImg.naturalWidth * scale;
        const bh = bgImg.naturalHeight * scale;
        g.save();
        g.globalAlpha = 0.88;
        g.drawImage(bgImg, (W - bw) / 2, (H - bh) / 2, bw, bh);
        g.restore();
      } catch {
        // fallback plain white
      }
    }

    const glow = g.createRadialGradient(W / 2, H * 0.52, 60, W / 2, H * 0.52, W * 0.52);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);

    const logoSrc = root.dataset.exportLogo;
    if (logoSrc) {
      try {
        const wmImg = await loadImage(logoSrc);
        const trimmed = trimTransparentCanvas(wmImg);
        const wmHeight = Math.round(wmWidth * (trimmed.height / trimmed.width));
        g.save();
        g.globalAlpha = 0.94;
        g.drawImage(trimmed, 46, 40, wmWidth, wmHeight);
        g.restore();
      } catch {
        // ignore watermark failure
      }
    }
  }

  async function downloadDesignPng(mode: 'single' | 'all') {
    const btn = mode === 'all' ? downloadAllBtn : downloadBtn;
    if (!currentBuffer || !btn) return;
    const labelSpan = btn.querySelector('span');
    const prevLabel = labelSpan ? labelSpan.textContent : btn.textContent;
    btn.disabled = true;
    if (labelSpan) labelSpan.textContent = mode === 'all' ? 'Menyiapkan 4 Sisi…' : 'Menyiapkan PNG…';
    if (downloadStatus) downloadStatus.textContent = '';

    try {
      const choice = model.selectedOptions[0];
      const slug = choice.value || 'custom';

      if (mode === 'single') {
        const W = 1200, H = 1200;
        const out = document.createElement('canvas');
        out.width = W;
        out.height = H;
        const g = out.getContext('2d')!;

        await drawExportBackdropAndWatermark(g, W, H, 175);

        const garmentSize = Math.round(W * 0.84);
        const gx = Math.round((W - garmentSize) / 2);
        const gy = Math.round((H - garmentSize) / 2 + 24);

        const comp = document.createElement('canvas');
        comp.width = garmentSize;
        comp.height = garmentSize;
        renderSideToCanvas(currentBuffer, activeSide, comp.getContext('2d')!, garmentSize, garmentSize);

        g.save();
        g.shadowColor = 'rgba(16, 35, 71, 0.16)';
        g.shadowBlur = 28;
        g.shadowOffsetY = 14;
        g.drawImage(comp, gx, gy);
        g.restore();

        const filename = `joejahit-${slug}-${activeSide}.png`;
        const link = document.createElement('a');
        link.download = filename;
        link.href = out.toDataURL('image/png');
        document.body.appendChild(link);
        link.click();
        link.remove();

        showToast(`Berhasil di-download: ${filename}`);
      } else {
        // 4-side 2x2 presentation sheet (1600x1600)
        const W = 1600, H = 1600;
        const out = document.createElement('canvas');
        out.width = W;
        out.height = H;
        const g = out.getContext('2d')!;

        await drawExportBackdropAndWatermark(g, W, H, 200);

        // Model title top-right
        g.save();
        g.fillStyle = '#092d70';
        g.font = '600 26px Georgia, serif';
        g.textAlign = 'right';
        g.fillText(`${choice.text}${hex ? ` · ${hex.toUpperCase()}` : ''}`, W - 48, 76);
        g.restore();

        const sides: StudioSide[] = ['front', 'back', 'left', 'right'];
        const buffers = await Promise.all(sides.map((s) => loadSideBuffer(choice, s)));

        const cellW = 700, cellH = 660;
        const gapX = 56, gapY = 48;
        const startX = Math.round((W - (cellW * 2 + gapX)) / 2);
        const startY = 152;

        sides.forEach((side, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const x = startX + col * (cellW + gapX);
          const y = startY + row * (cellH + gapY);

          const compSize = 590;
          const comp = document.createElement('canvas');
          comp.width = compSize;
          comp.height = compSize;
          renderSideToCanvas(buffers[idx], side, comp.getContext('2d')!, compSize, compSize);

          g.save();
          g.shadowColor = 'rgba(16, 35, 71, 0.14)';
          g.shadowBlur = 22;
          g.shadowOffsetY = 10;
          g.drawImage(comp, x + (cellW - compSize) / 2, y);
          g.restore();

          g.save();
          g.fillStyle = '#092d70';
          g.font = '700 20px system-ui, -apple-system, sans-serif';
          g.textAlign = 'center';
          g.fillText(SIDE_LABELS[side].toUpperCase(), x + cellW / 2, y + compSize + 36);
          g.restore();
        });

        const filename = `joejahit-${slug}-4sisi.png`;
        const link = document.createElement('a');
        link.download = filename;
        link.href = out.toDataURL('image/png');
        document.body.appendChild(link);
        link.click();
        link.remove();

        showToast(`Berhasil di-download: ${filename}`);
      }

      if (labelSpan) labelSpan.textContent = '✓ Berhasil di-download!';
      window.setTimeout(() => {
        if (labelSpan) labelSpan.textContent = prevLabel;
      }, 2200);
    } catch {
      showToast('Gagal mengekspor gambar. Silakan coba lagi.');
      if (labelSpan) labelSpan.textContent = prevLabel;
    } finally {
      btn.disabled = false;
    }
  }

  function pointerToCanvas(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - bounds.left) * canvas.width) / bounds.width,
      y: ((event.clientY - bounds.top) * canvas.height) / bounds.height,
    };
  }

  category.addEventListener('change', () => pickCategory());
  model.addEventListener('change', () => { void showCurrentSide(); });
  swatches.forEach((swatch) => swatch.addEventListener('change', () => setColor(swatch.value)));
  picker.addEventListener('input', () => setColor(picker.value));
  hexInput.addEventListener('change', () => {
    const value = hexInput.value.trim();
    if (!value || /^#?[0-9a-f]{6}$/i.test(value)) setColor(value && `#${value.replace(/^#/, '')}`);
    else {
      hexInput.setAttribute('aria-invalid', 'true');
      get('color-status').textContent = 'Masukkan 6 digit HEX, misalnya #243C58. Warna sebelumnya tetap digunakan.';
    }
  });

  sideButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      stopAutoSpin();
      const next = btn.dataset.side as StudioSide;
      if (next === activeSide) return;
      const dir = SIDE_ORDER.indexOf(next) > SIDE_ORDER.indexOf(activeSide) ? 1 : -1;
      activeSide = next;
      void showCurrentSide(dir);
    });
  });

  turnButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      stopAutoSpin();
      stepSide(Number(btn.dataset.turn) || 1);
    });
  });

  autoSpinBtn?.addEventListener('click', () => {
    if (spinTimer) {
      stopAutoSpin();
      return;
    }
    autoSpinBtn.setAttribute('aria-pressed', 'true');
    let steps = 0;
    stepSide(1);
    steps++;
    spinTimer = window.setInterval(() => {
      stepSide(1);
      steps++;
      if (steps >= 4) stopAutoSpin();
    }, 1250);
  });

  file.addEventListener('change', async () => {
    const selectedFiles = Array.from(file.files || []);
    file.value = '';
    if (!selectedFiles.length) return;
    fileStatus.textContent = `Membaca ${selectedFiles.length} logo…`;
    let added = 0;
    const errors: string[] = [];
    for (const selected of selectedFiles) {
      try {
        const { canvas: logoCanvas, thumb } = await readLogo(selected);
        const spot = defaultSpot(logosBySide[activeSide].length);
        const entry: LogoLayer = {
          id: nextLogoId++,
          name: selected.name.replace(/\.[^.]+$/, ''),
          canvas: logoCanvas,
          thumb,
          x: spot.x,
          y: spot.y,
          width: spot.width,
          rotation: 0,
        };
        logosBySide[activeSide].push(entry);
        selectedId = entry.id;
        added++;
      } catch (error) {
        errors.push(`${selected.name}: ${error instanceof Error ? error.message : 'Gagal dibaca.'}`);
      }
    }
    if (errors.length) {
      fileStatus.textContent = errors.join(' ');
    } else if (added) {
      fileStatus.textContent = `${added} logo ditambahkan di sisi ${SIDE_LABELS[activeSide]}. Tarik langsung di mockup untuk atur posisi & ukuran.`;
    }
    render();
  });

  clearAll.addEventListener('click', () => {
    logosBySide[activeSide] = [];
    selectedId = null;
    file.value = '';
    fileStatus.textContent = `Semua logo di sisi ${SIDE_LABELS[activeSide]} dihapus.`;
    render();
  });

  snapButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const current = activeLogo();
      if (!current) return;
      const b = currentBuffer?.garment.bounds ?? { x: 160, y: 120, w: 400, h: 480 };
      const pos = btn.dataset.snap;
      if (pos === 'left') {
        current.x = b.x + b.w * .62;
        current.y = b.y + b.h * .36;
      } else if (pos === 'right') {
        current.x = b.x + b.w * .38;
        current.y = b.y + b.h * .36;
      } else if (pos === 'center') {
        current.x = b.x + b.w * .50;
        current.y = b.y + b.h * .44;
      } else if (pos === 'bottom') {
        current.x = b.x + b.w * .50;
        current.y = b.y + b.h * .68;
      }
      render();
    });
  });

  sizeSlider.addEventListener('input', () => {
    const current = activeLogo();
    if (!current) return;
    const pct = clamp(sizeSlider.valueAsNumber, 5, 100);
    current.width = Math.round(MIN_LOGO_W + ((pct - 5) / 95) * (MAX_LOGO_W - MIN_LOGO_W));
    const out = root.querySelector('[data-output="size"]');
    if (out) out.textContent = `${pct}%`;
    renderCanvasOnly();
    renderOverlayHandles();
  });

  rotateSlider.addEventListener('input', () => {
    const current = activeLogo();
    if (!current) return;
    current.rotation = clamp(rotateSlider.valueAsNumber, -45, 45);
    const out = root.querySelector('[data-output="rotation"]');
    if (out) out.textContent = `${current.rotation}°`;
    renderCanvasOnly();
    renderOverlayHandles();
  });

  root.querySelector('[data-reset-rotation]')?.addEventListener('click', () => {
    const current = activeLogo();
    if (!current) return;
    current.rotation = 0;
    render();
  });

  downloadBtn?.addEventListener('click', () => { void downloadDesignPng('single'); });
  downloadAllBtn?.addEventListener('click', () => { void downloadDesignPng('all'); });

  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || rotateDrag || logoDrag) return;
    const target = event.target as HTMLElement;
    if (target.closest('.logo-box')) return;
    stopAutoSpin();
    if (selectedId !== null) {
      selectedId = null;
      renderLogoList();
      syncPlacementControls();
      renderOverlayHandles();
    }
    rotateDrag = { id: event.pointerId, lastX: event.clientX, lastY: event.clientY, accumX: 0 };
    pivot.classList.add('is-dragging');
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (logoDrag && logoDrag.pointerId === event.pointerId) {
      const current = currentLogos().find((l) => l.id === logoDrag!.id);
      if (!current) return;
      const pt = pointerToCanvas(event);
      if (logoDrag.mode === 'move') {
        current.x = clamp(logoDrag.origX + (pt.x - logoDrag.startX), 24, canvas.width - 24);
        current.y = clamp(logoDrag.origY + (pt.y - logoDrag.startY), 24, canvas.height - 24);
      } else {
        const dist = Math.max(10, Math.hypot(pt.x - current.x, pt.y - current.y));
        const ratio = dist / logoDrag.origDist;
        current.width = clamp(Math.round(logoDrag.origWidth * ratio), MIN_LOGO_W, MAX_LOGO_W);
      }
      renderCanvasOnly();
      const box = logoOverlay.querySelector<HTMLElement>(`.logo-box[data-logo-id="${current.id}"]`);
      if (box) {
        const h = logoHeight(current);
        box.style.left = `${(current.x / canvas.width) * 100}%`;
        box.style.top = `${(current.y / canvas.height) * 100}%`;
        box.style.width = `${(current.width / canvas.width) * 100}%`;
        box.style.height = `${(h / canvas.height) * 100}%`;
      }
      syncPlacementControls();
      return;
    }

    if (rotateDrag?.id !== event.pointerId) return;
    const stepDx = event.clientX - rotateDrag.lastX;
    const stepDy = event.clientY - rotateDrag.lastY;
    rotateDrag.lastX = event.clientX;
    rotateDrag.lastY = event.clientY;
    rotateDrag.accumX += stepDx;

    const FLIP_PX = 105;
    if (Math.abs(rotateDrag.accumX) >= FLIP_PX) {
      const dir = rotateDrag.accumX > 0 ? 1 : -1;
      rotateDrag.accumX -= dir * FLIP_PX;
      stepSide(dir, true);
    } else {
      const previewYaw = (rotateDrag.accumX / FLIP_PX) * 10;
      applyRotation(previewYaw, 0);
      if (angleBadge) {
        const liveDeg = (SIDE_ANGLES[activeSide] + Math.round((rotateDrag.accumX / FLIP_PX) * 45) + 360) % 360;
        angleBadge.textContent = `${liveDeg}°`;
      }
    }
  });

  const endPointer = (event: PointerEvent) => {
    if (logoDrag?.pointerId === event.pointerId) {
      logoDrag = undefined;
      render();
    }
    if (rotateDrag?.id === event.pointerId) {
      rotateDrag = undefined;
      pivot.classList.remove('is-dragging');
      applyRotation(0, 0);
      if (angleBadge) angleBadge.textContent = `${SIDE_ANGLES[activeSide]}°`;
    }
  };
  stage.addEventListener('pointerup', endPointer);
  stage.addEventListener('pointercancel', endPointer);
  stage.addEventListener('lostpointercapture', endPointer);

  stage.addEventListener('keydown', (event) => {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      if (selectedId !== null) {
        event.preventDefault();
        removeLogo(selectedId);
      }
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const idx = SIDE_ORDER.indexOf(activeSide);
      activeSide = SIDE_ORDER[(idx - 1 + SIDE_ORDER.length) % SIDE_ORDER.length];
      void showCurrentSide();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      const idx = SIDE_ORDER.indexOf(activeSide);
      activeSide = SIDE_ORDER[(idx + 1) % SIDE_ORDER.length];
      void showCurrentSide();
    }
  });

  get('static').hidden = true;
  controls.hidden = false;
  rotateActions.hidden = false;
  get('drag-help').hidden = false;
  applyRotation(0, 0);

  const queryModel = new URLSearchParams(location.search).get('model');
  const preselect = models.find((option) => option.value === queryModel);
  if (preselect?.dataset.category) category.value = preselect.dataset.category;
  pickCategory(preselect);
}
