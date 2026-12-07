import type { AsepriteTheme } from './asepriteTheme';
import { Rect } from './geometry';

export interface NineSlice {
  canvas: HTMLCanvasElement;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface NineSliceRegion {
  x: number;
  y: number;
  w: number;
  h: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface UISkin {
  buttonNormal: NineSlice;
  buttonHover: NineSlice;
  buttonPressed: NineSlice;
  inputBox: NineSlice;
  activeTab: NineSlice;
  inactiveTab: NineSlice;
  panelRaised: NineSlice;
  panelSunken: NineSlice;
  panelBeige: NineSlice;
  panelPlum: NineSlice;
  dropdownMenu: NineSlice;
}

export type SkinAtlas = Partial<Record<keyof UISkin, NineSliceRegion>>;

function buildPixelPatch(
  grid: string[],
  palette: Record<string, string>,
  left: number,
  top: number,
  right: number,
  bottom: number
): NineSlice {
  const h = grid.length;
  const w = grid[0].length;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < h; y++) {
    const row = grid[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return { canvas, left, top, right, bottom };
}

export function drawNineSlice(
  ctx: CanvasRenderingContext2D,
  slice: NineSlice,
  r: Rect
): void {
  const x = Math.floor(r.x);
  const y = Math.floor(r.y);
  const w = Math.floor(r.width);
  const h = Math.floor(r.height);
  if (w <= 0 || h <= 0) return;

  const sw = slice.canvas.width;
  const sh = slice.canvas.height;
  const l = Math.min(slice.left, Math.floor(w / 2));
  const ri = Math.min(slice.right, Math.floor(w / 2));
  const t = Math.min(slice.top, Math.floor(h / 2));
  const b = Math.min(slice.bottom, Math.floor(h / 2));

  const cw = Math.max(0, w - l - ri);
  const ch = Math.max(0, h - t - b);
  const scw = Math.max(1, sw - slice.left - slice.right);
  const sch = Math.max(1, sh - slice.top - slice.bottom);

  // Corners
  if (l > 0 && t > 0) ctx.drawImage(slice.canvas, 0, 0, slice.left, slice.top, x, y, l, t);
  if (ri > 0 && t > 0) ctx.drawImage(slice.canvas, sw - slice.right, 0, slice.right, slice.top, x + w - ri, y, ri, t);
  if (l > 0 && b > 0) ctx.drawImage(slice.canvas, 0, sh - slice.bottom, slice.left, slice.bottom, x, y + h - b, l, b);
  if (ri > 0 && b > 0) ctx.drawImage(slice.canvas, sw - slice.right, sh - slice.bottom, slice.right, slice.bottom, x + w - ri, y + h - b, ri, b);

  // Edges
  if (cw > 0 && t > 0) ctx.drawImage(slice.canvas, slice.left, 0, scw, slice.top, x + l, y, cw, t);
  if (cw > 0 && b > 0) ctx.drawImage(slice.canvas, slice.left, sh - slice.bottom, scw, slice.bottom, x + l, y + h - b, cw, b);
  if (l > 0 && ch > 0) ctx.drawImage(slice.canvas, 0, slice.top, slice.left, sch, x, y + t, l, ch);
  if (ri > 0 && ch > 0) ctx.drawImage(slice.canvas, sw - slice.right, slice.top, slice.right, sch, x + w - ri, y + t, ri, ch);

  // Center
  if (cw > 0 && ch > 0) {
    ctx.drawImage(slice.canvas, slice.left, slice.top, scw, sch, x + l, y + t, cw, ch);
  }
}

export function createAsepriteSkin(): UISkin {
  // 9x9 rounded pixel-art button with crisp dark outline, white top/left inner rim, and bottom shadow
  const roundedBtnGrid = [
    '.#######.',
    '#hhhhhhh#',
    '#hbbbbbs#',
    '#hbbbbbs#',
    '#hbbbbbs#',
    '#hbbbbbs#',
    '#hssssss#',
    '#sssssss#',
    '.#######.',
  ];

  // Open-bottom active tab (steel-blue): thin 1px #000000 outline + fuller #eef4f8/#b8cad4 corner rim
  const activeTabGrid = [
    '..########..',
    '.#hhhhhhhh#.',
    '#hhiiiiiihh#',
    '#hibbbbbbih#',
    '#hibbbbbbih#',
    '#hibbbbbbih#',
    '#hibbbbbbih#',
    '#hibbbbbbih#',
    '#hibbbbbbih#',
  ];

  // Closed-bottom inactive tab (warm gray): uniform 1px #000000 outline + uniform 1px #ffffff inner rim on top & sides
  const inactiveTabGrid = [
    '..######..',
    '.#hhhhhh#.',
    '#hbbbbbbh#',
    '#hbbbbbbh#',
    '#hbbbbbbh#',
    '#hbbbbbbh#',
    '#hbbbbbbh#',
    '#hbbbbbbh#',
    '#hbbbbbbh#',
  ];

  // Crisp sunken input well (white interior, top inner shadow)
  const inputGrid = [
    '.#######.',
    '#sssssss#',
    '#sbbbbbb#',
    '#sbbbbbb#',
    '#sbbbbbb#',
    '#sbbbbbb#',
    '#sbbbbbb#',
    '#bbbbbbb#',
    '.#######.',
  ];

  const sharpBevelGrid = [
    '#########',
    '#hhhhhhh#',
    '#hbbbbbs#',
    '#hbbbbbs#',
    '#hbbbbbs#',
    '#hbbbbbs#',
    '#hbbbbbs#',
    '#hssssss#',
    '#########',
  ];

  // 9x14 rounded pixel-art button with exact sampled vertical gradient (#c5c6c6 -> #c1c7ca)
  const roundedBtnGradGrid = [
    '.#######.',
    '#hhhhhhh#',
    '#h00000s#',
    '#h11111s#',
    '#h22222s#',
    '#h33333s#',
    '#h44444s#',
    '#h55555s#',
    '#h66666s#',
    '#h77777s#',
    '#h88888s#',
    '#h99999s#',
    '#hssssss#',
    '.#######.',
  ];

  return {
    buttonNormal: buildPixelPatch(
      roundedBtnGradGrid,
      {
        '#': '#000000',
        h: '#ffffff',
        s: '#9c9e9f',
        '0': '#c5c6c6',
        '1': '#c7c6c6',
        '2': '#c7c5c6',
        '3': '#c6c6c6',
        '4': '#c5c6c6',
        '5': '#c4c6c7',
        '6': '#c4c6c8',
        '7': '#c3c7c8',
        '8': '#c1c6c7',
        '9': '#c1c7ca',
      },
      2, 2, 2, 2
    ),
    buttonHover: buildPixelPatch(
      roundedBtnGrid,
      { '#': '#000000', h: '#ffffff', b: '#d6dadc', s: '#aeb0b2' },
      2, 2, 2, 2
    ),
    buttonPressed: buildPixelPatch(
      roundedBtnGrid,
      { '#': '#000000', h: '#727272', b: '#949494', s: '#bcbcbc' },
      2, 2, 2, 2
    ),
    inputBox: buildPixelPatch(
      inputGrid,
      { '#': '#141414', s: '#b4b4b4', b: '#ffffff' },
      3, 3, 3, 3
    ),
    activeTab: buildPixelPatch(
      activeTabGrid,
      { '#': '#000000', h: '#cfd9e0', i: '#b8cad4', b: '#7b919c' },
      3, 3, 3, 1
    ),
    inactiveTab: buildPixelPatch(
      inactiveTabGrid,
      { '#': '#000000', h: '#ffffff', b: '#c5c6c6' },
      2, 2, 2, 1
    ),
    panelRaised: buildPixelPatch(
      sharpBevelGrid,
      { '#': '#141414', h: '#ffffff', b: '#d4d0c8', s: '#9e9a92' },
      2, 2, 2, 2
    ),
    panelSunken: buildPixelPatch(
      sharpBevelGrid,
      { '#': '#141414', h: '#787878', b: '#8e8e8e', s: '#dcdcdc' },
      2, 2, 2, 2
    ),
    panelBeige: buildPixelPatch(
      sharpBevelGrid,
      { '#': '#141414', h: '#ffffff', b: '#d2cbb9', s: '#9c9484' },
      2, 2, 2, 2
    ),
    panelPlum: buildPixelPatch(
      sharpBevelGrid,
      { '#': '#141414', h: '#443844', b: '#5c4d5c', s: '#7a687a' },
      2, 2, 2, 2
    ),
    dropdownMenu: buildPixelPatch(
      roundedBtnGrid,
      { '#': '#141414', h: '#ffffff', b: '#d2cbb9', s: '#a6a094' },
      3, 3, 3, 3
    ),
  };
}

export async function loadSkinFromSheet(imageUrl: string, atlas: SkinAtlas): Promise<UISkin> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Failed to load skin sheet: ${imageUrl}`));
    el.src = imageUrl;
  });

  const skin = createAsepriteSkin();
  for (const key of Object.keys(atlas) as (keyof UISkin)[]) {
    const region = atlas[key];
    if (!region) continue;
    const canvas = document.createElement('canvas');
    canvas.width = region.w;
    canvas.height = region.h;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, region.x, region.y, region.w, region.h, 0, 0, region.w, region.h);
    skin[key] = {
      canvas,
      left: region.left,
      top: region.top,
      right: region.right,
      bottom: region.bottom,
    };
  }
  return skin;
}

export function loadSkinFromAsepriteTheme(theme: AsepriteTheme): UISkin {
  const skin = createAsepriteSkin();
  const map: Partial<Record<keyof UISkin, string>> = {
    buttonNormal: 'button_normal',
    buttonHover: 'button_hot',
    buttonPressed: 'button_selected',
    inputBox: 'sunken_normal',
    activeTab: 'tab_active',
    inactiveTab: 'tab_normal',
    panelRaised: 'toolbutton_normal',
    panelSunken: 'sunken_normal',
    dropdownMenu: 'menu',
  };
  for (const [k, partId] of Object.entries(map) as [keyof UISkin, string][]) {
    const slice = theme.getNineSlice(partId);
    if (slice) skin[k] = slice;
  }
  return skin;
}
