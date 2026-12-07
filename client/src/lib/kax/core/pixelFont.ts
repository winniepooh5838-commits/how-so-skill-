// Compact 5x7 / variable-width pixel-art bitmap font (ASCII 32-126)
// Each glyph is 7 rows of '.' and '#' characters.
const GLYPHS: Record<string, string[]> = {
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
  '!': ['#', '#', '#', '#', '#', '.', '#'],
  '"': ['#.#', '#.#', '...', '...', '...', '...', '...'],
  '#': ['.#.#.', '#####', '.#.#.', '.#.#.', '#####', '.#.#.', '.....'],
  '$': ['.###.', '#.#..', '.###.', '..#.#', '####.', '..#..', '.....'],
  '%': ['##..#', '##.#.', '..#..', '.#...', '#.##.', '#..##', '.....'],
  '&': ['.#..', '#.#.', '.#..', '#.#.', '#.#.', '.#.#', '....'],
  "'": ['#', '#', '.', '.', '.', '.', '.'],
  '(': ['.#', '#.', '#.', '#.', '#.', '.#', '..'],
  ')': ['#.', '.#', '.#', '.#', '.#', '#.', '..'],
  '*': ['.#.#.', '..#..', '#####', '..#..', '.#.#.', '.....', '.....'],
  '+': ['...', '.#.', '###', '.#.', '...', '...', '...'],
  ',': ['..', '..', '..', '..', '..', '.#', '#.'],
  '-': ['...', '...', '###', '...', '...', '...', '...'],
  '.': ['.', '.', '.', '.', '.', '#', '.'],
  '/': ['..#', '..#', '.#.', '.#.', '#..', '#..', '...'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['.#.', '##.', '.#.', '.#.', '.#.', '.#.', '###'],
  '2': ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
  '3': ['####.', '....#', '..##.', '....#', '....#', '#...#', '.###.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#....', '####.', '#...#', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  ':': ['.', '.', '#', '.', '#', '.', '.'],
  ';': ['..', '..', '.#', '..', '.#', '.#', '#.'],
  '<': ['..#', '.#.', '#..', '.#.', '..#', '...', '...'],
  '=': ['...', '###', '...', '###', '...', '...', '...'],
  '>': ['#..', '.#.', '..#', '.#.', '#..', '...', '...'],
  '?': ['.###.', '#...#', '...#.', '..#..', '..#..', '.....', '..#..'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
  A: ['..#..', '.#.#.', '#...#', '#####', '#...#', '#...#', '#...#'],
  B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  G: ['.###.', '#...#', '#....', '#..##', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
  K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#', '#...#', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  X: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '.#.#.', '#...#'],
  Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..', '..#..'],
  Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '[': ['##', '#.', '#.', '#.', '#.', '#.', '##'],
  '\\': ['#..', '#..', '.#.', '.#.', '..#', '..#', '...'],
  ']': ['##', '.#', '.#', '.#', '.#', '.#', '##'],
  '|': ['#', '#', '#', '#', '#', '#', '#'],
  '^': ['..#..', '.#.#.', '#...#', '.....', '.....', '.....', '.....'],
  _: ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  a: ['....', '....', '.###', '...#', '.###', '#..#', '.###'],
  b: ['#...', '#...', '####', '#..#', '#..#', '#..#', '####'],
  c: ['....', '....', '.###', '#...', '#...', '#...', '.###'],
  d: ['...#', '...#', '.###', '#..#', '#..#', '#..#', '.###'],
  e: ['....', '....', '.###', '#..#', '####', '#...', '.###'],
  f: ['..##', '.#..', '####', '.#..', '.#..', '.#..', '.#..'],
  g: ['....', '.###', '#..#', '#..#', '.###', '...#', '.##.'],
  h: ['#...', '#...', '####', '#..#', '#..#', '#..#', '#..#'],
  i: ['#', '.', '#', '#', '#', '#', '#'],
  j: ['.#', '..', '.#', '.#', '.#', '.#', '#.'],
  k: ['#...', '#..#', '#.#.', '##..', '#.#.', '#..#', '#..#'],
  l: ['##', '.#', '.#', '.#', '.#', '.#', '##'],
  m: ['.....', '.....', '##.#.', '#.#.#', '#.#.#', '#...#', '#...#'],
  n: ['....', '....', '####', '#..#', '#..#', '#..#', '#..#'],
  o: ['....', '....', '.##.', '#..#', '#..#', '#..#', '.##.'],
  p: ['....', '....', '###.', '#..#', '###.', '#...', '#...'],
  q: ['....', '....', '.###', '#..#', '.###', '...#', '...#'],
  r: ['...', '...', '#.#', '##.', '#..', '#..', '#..'],
  s: ['....', '....', '.###', '#...', '.##.', '...#', '###.'],
  t: ['.#.', '###', '.#.', '.#.', '.#.', '.#.', '..#'],
  u: ['....', '....', '#..#', '#..#', '#..#', '#..#', '.###'],
  v: ['....', '....', '#..#', '#..#', '#..#', '.##.', '.##.'],
  w: ['.....', '.....', '#...#', '#.#.#', '#.#.#', '.#.#.', '.#.#.'],
  x: ['....', '....', '#..#', '.##.', '.##.', '#..#', '#..#'],
  y: ['....', '....', '#..#', '#..#', '.###', '...#', '.##.'],
  z: ['....', '....', '####', '..#.', '.#..', '#...', '####'],
};

export interface BitmapGlyph {
  x: number;
  y: number;
  w: number;
  h: number;
  yOffset?: number;
}

export interface BitmapFontAtlas {
  lineHeight: number;
  spacing?: number;
  glyphs: Record<string, BitmapGlyph>;
}

export class BitmapFont {
  private tintCache = new Map<string, HTMLCanvasElement>();

  constructor(
    public readonly sheet: HTMLImageElement | HTMLCanvasElement,
    public readonly atlas: BitmapFontAtlas
  ) {}

  measure(text: string, scale = 1): number {
    if (!text) return 0;
    const spacing = this.atlas.spacing ?? 1;
    let w = 0;
    for (let i = 0; i < text.length; i++) {
      const g = this.atlas.glyphs[text[i]] ?? this.atlas.glyphs[' '];
      if (g) w += g.w * scale;
      if (i < text.length - 1) w += spacing * scale;
    }
    return w;
  }

  private getTintedSheet(color: string): HTMLCanvasElement {
    const cached = this.tintCache.get(color);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = this.sheet.width;
    c.height = this.sheet.height;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.sheet, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
    this.tintCache.set(color, c);
    return c;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color: string,
    opts: { align?: 'left' | 'center' | 'right'; baseline?: 'top' | 'middle'; scale?: number; shadowColor?: string } = {}
  ): void {
    const scale = opts.scale ?? 1;
    const spacing = this.atlas.spacing ?? 1;
    const totalW = this.measure(text, scale);
    let cursorX = Math.floor(x);
    if (opts.align === 'center') cursorX = Math.floor(x - totalW / 2);
    else if (opts.align === 'right') cursorX = Math.floor(x - totalW);

    const lineH = this.atlas.lineHeight * scale;
    const startY = opts.baseline === 'middle' ? Math.floor(y - lineH / 2) : Math.floor(y);

    const drawPass = (ox: number, oy: number, fill: string) => {
      const tinted = this.getTintedSheet(fill);
      let cx = cursorX + ox;
      for (let i = 0; i < text.length; i++) {
        const g = this.atlas.glyphs[text[i]] ?? this.atlas.glyphs[' '];
        if (g) {
          const gy = startY + oy + (g.yOffset ?? 0) * scale;
          ctx.drawImage(tinted, g.x, g.y, g.w, g.h, cx, gy, g.w * scale, g.h * scale);
          cx += (g.w + spacing) * scale;
        }
      }
    };

    if (opts.shadowColor) drawPass(0, scale, opts.shadowColor);
    drawPass(0, 0, color);
  }
}

export async function loadBitmapFont(imageUrl: string, atlas: BitmapFontAtlas): Promise<BitmapFont> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Failed to load bitmap font: ${imageUrl}`));
    el.src = imageUrl;
  });
  return new BitmapFont(img, atlas);
}

export interface GlyphBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Port of LAF's SpriteSheetTypeface + SpriteSheetFont from Aseprite.
 * Scans a PNG sprite sheet using pixel(0,0) as the separator key color.
 * Glyph index 0 = missing, 1 = null, 2+ = codepoint starting at 0x20 (' ').
 */
export class AsepriteSpriteFont {
  readonly glyphs: (GlyphBox | null)[] = [null, null];
  readonly lineHeight: number;
  readonly descent: number;
  private readonly cleanSheet: HTMLCanvasElement;
  private readonly tintCache = new Map<string, HTMLCanvasElement>();

  constructor(img: HTMLImageElement | HTMLCanvasElement, descent = 2) {
    this.descent = descent;
    const w = img.width;
    const h = img.height;

    const scanCanvas = document.createElement('canvas');
    scanCanvas.width = w;
    scanCanvas.height = h;
    const sctx = scanCanvas.getContext('2d')!;
    sctx.drawImage(img, 0, 0);
    const imgData = sctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const px = (x: number, y: number): number => {
      const i = (y * w + x) * 4;
      return ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]) >>> 0;
    };

    const keyColor = px(0, 0);
    const redColor = ((255 << 24) | (0 << 16) | (0 << 8) | 255) >>> 0;

    let bx = 0;
    let by = 0;
    let bh = 1;

    while (true) {
      while (px(bx, by) === keyColor) {
        bx++;
        if (bx >= w) {
          bx = 0;
          by += bh;
          bh = 1;
          if (by >= h) break;
        }
      }
      if (by >= h) break;

      const firstCharPixel = px(bx, by);
      let bw = 0;
      while (bx + bw < w && px(bx + bw, by) !== keyColor) bw++;

      bh = 0;
      while (by + bh < h && px(bx, by + bh) !== keyColor) bh++;

      if (bw <= 0 || bh <= 0) break;

      if (firstCharPixel !== redColor) {
        this.glyphs.push({ x: bx, y: by, w: bw, h: bh });
      } else {
        this.glyphs.push(null);
      }
      bx += bw;
    }

    // Build a clean sheet containing only the glyph foreground pixels (clear keyColor if opaque)
    this.cleanSheet = document.createElement('canvas');
    this.cleanSheet.width = w;
    this.cleanSheet.height = h;
    const cctx = this.cleanSheet.getContext('2d')!;
    cctx.drawImage(img, 0, 0);
    if ((keyColor & 0xff) !== 0) {
      const cleanData = cctx.getImageData(0, 0, w, h);
      const cd = cleanData.data;
      for (let i = 0; i < cd.length; i += 4) {
        const c = ((cd[i] << 24) | (cd[i + 1] << 16) | (cd[i + 2] << 8) | cd[i + 3]) >>> 0;
        if (c === keyColor) cd[i + 3] = 0;
      }
      cctx.putImageData(cleanData, 0, 0);
    }

    const firstValid = this.glyphs.find((g): g is GlyphBox => g !== null);
    this.lineHeight = firstValid ? firstValid.h : 11;
  }

  private getGlyph(ch: string): GlyphBox | null {
    const code = ch.codePointAt(0) ?? 32;
    const idx = code - 32 + 2;
    if (idx >= 0 && idx < this.glyphs.length) {
      return this.glyphs[idx] ?? this.glyphs[2] ?? null;
    }
    return this.glyphs[2] ?? null;
  }

  measure(text: string, scale = 1): number {
    if (!text) return 0;
    let w = 0;
    for (const ch of text) {
      const g = this.getGlyph(ch);
      if (g) w += g.w * scale;
    }
    return w;
  }

  private getTintedSheet(color: string): HTMLCanvasElement {
    const cached = this.tintCache.get(color);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = this.cleanSheet.width;
    c.height = this.cleanSheet.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(this.cleanSheet, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
    this.tintCache.set(color, c);
    return c;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color: string,
    opts: { align?: 'left' | 'center' | 'right'; baseline?: 'top' | 'middle'; scale?: number; shadowColor?: string } = {}
  ): void {
    const scale = opts.scale ?? 1;
    const totalW = this.measure(text, scale);
    let cursorX = Math.floor(x);
    if (opts.align === 'center') cursorX = Math.floor(x - totalW / 2);
    else if (opts.align === 'right') cursorX = Math.floor(x - totalW);

    const visualH = Math.max(1, this.lineHeight - this.descent) * scale;
    const startY = opts.baseline === 'middle' ? Math.floor(y - visualH / 2) : Math.floor(y);

    const drawPass = (ox: number, oy: number, fill: string) => {
      const tinted = this.getTintedSheet(fill);
      let cx = cursorX + ox;
      for (const ch of text) {
        const g = this.getGlyph(ch);
        if (g) {
          ctx.drawImage(tinted, g.x, g.y, g.w, g.h, cx, startY + oy, g.w * scale, g.h * scale);
          cx += g.w * scale;
        }
      }
    };

    if (opts.shadowColor) drawPass(0, scale, opts.shadowColor);
    drawPass(0, 0, color);
  }
}

export async function loadAsepriteFont(imageUrl: string, descent = 2): Promise<AsepriteSpriteFont> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Failed to load Aseprite font: ${imageUrl}`));
    el.src = imageUrl;
  });
  return new AsepriteSpriteFont(img, descent);
}

let activeSpriteFont: AsepriteSpriteFont | null = null;
let activeMiniFont: AsepriteSpriteFont | null = null;

export function setActiveAsepriteFonts(defaultFont: AsepriteSpriteFont | null, miniFont?: AsepriteSpriteFont | null): void {
  activeSpriteFont = defaultFont;
  if (miniFont !== undefined) activeMiniFont = miniFont;
}

export function getActiveAsepriteFont(): AsepriteSpriteFont | null {
  return activeSpriteFont;
}

export function getActiveMiniFont(): AsepriteSpriteFont | null {
  return activeMiniFont;
}

export function measurePixelText(text: string, scale = 1): number {
  if (!text) return 0;
  if (activeSpriteFont) return activeSpriteFont.measure(text, scale);
  let w = 0;
  for (let i = 0; i < text.length; i++) {
    const g = GLYPHS[text[i]] ?? GLYPHS['?'];
    w += g[0].length * scale;
    if (i < text.length - 1) w += 1 * scale;
  }
  return w;
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  opts: { align?: 'left' | 'center' | 'right'; baseline?: 'top' | 'middle'; scale?: number; shadowColor?: string } = {}
): void {
  if (activeSpriteFont) {
    activeSpriteFont.draw(ctx, text, x, y, color, opts);
    return;
  }
  const scale = opts.scale ?? 1;
  const totalW = measurePixelText(text, scale);
  let cursorX = Math.floor(x);
  if (opts.align === 'center') cursorX = Math.floor(x - totalW / 2);
  else if (opts.align === 'right') cursorX = Math.floor(x - totalW);

  const glyphH = 7 * scale;
  const startY = opts.baseline === 'middle' ? Math.floor(y - glyphH / 2) : Math.floor(y);

  const drawPass = (ox: number, oy: number, fill: string) => {
    ctx.fillStyle = fill;
    let cx = cursorX + ox;
    for (let i = 0; i < text.length; i++) {
      const g = GLYPHS[text[i]] ?? GLYPHS['?'];
      const gw = g[0].length;
      for (let row = 0; row < g.length; row++) {
        const line = g[row];
        for (let col = 0; col < gw; col++) {
          if (line[col] === '#') {
            ctx.fillRect(cx + col * scale, startY + oy + row * scale, scale, scale);
          }
        }
      }
      cx += (gw + 1) * scale;
    }
  };

  if (opts.shadowColor) {
    drawPass(0, scale, opts.shadowColor);
  }
  drawPass(0, 0, color);
}
