import { Rect } from './geometry';
import { NineSlice, drawNineSlice } from './skin';

export interface SpritePart {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  focusx?: number;
  focusy?: number;
  canvas: HTMLCanvasElement;
}

export interface NineSlicePart {
  id: string;
  x: number;
  y: number;
  w1: number;
  w2: number;
  w3: number;
  h1: number;
  h2: number;
  h3: number;
  slice: NineSlice;
}

export type ThemePart =
  | ({ kind: 'sprite' } & SpritePart)
  | ({ kind: 'nineslice' } & NineSlicePart);

export interface StyleRule {
  part?: string;
  color?: string;
  state?: string;
  align?: string;
  x?: number;
  y?: number;
}

export interface ThemeStyle {
  id: string;
  extends?: string;
  font?: string;
  borderTop?: number;
  borderRight?: number;
  borderBottom?: number;
  borderLeft?: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;
  rules: { tag: string; rule: StyleRule }[];
}

export class AsepriteTheme {
  readonly dimensions = new Map<string, number>();
  readonly colors = new Map<string, string>();
  readonly parts = new Map<string, ThemePart>();
  readonly styles = new Map<string, ThemeStyle>();

  constructor(readonly sheetImage: HTMLImageElement | HTMLCanvasElement) {}

  getDim(id: string, fallback: number): number {
    return this.dimensions.get(id) ?? fallback;
  }

  getColor(id: string, fallback: string): string {
    return this.colors.get(id) ?? fallback;
  }

  getPart(id: string): ThemePart | undefined {
    return this.parts.get(id);
  }

  getStyle(id: string): ThemeStyle | undefined {
    const base = this.styles.get(id);
    if (!base) return undefined;
    if (!base.extends) return base;
    const parent = this.getStyle(base.extends);
    if (!parent) return base;
    return {
      ...parent,
      ...base,
      rules: [...parent.rules, ...base.rules],
    };
  }

  getNineSlice(id: string): NineSlice | undefined {
    const p = this.parts.get(id);
    return p?.kind === 'nineslice' ? p.slice : undefined;
  }

  drawPart(ctx: CanvasRenderingContext2D, id: string, r: Rect): boolean {
    const part = this.parts.get(id);
    if (!part) return false;
    ctx.imageSmoothingEnabled = false;
    if (part.kind === 'nineslice') {
      drawNineSlice(ctx, part.slice, r);
    } else {
      ctx.drawImage(
        part.canvas,
        0,
        0,
        part.w,
        part.h,
        Math.floor(r.x),
        Math.floor(r.y),
        Math.floor(r.width),
        Math.floor(r.height)
      );
    }
    return true;
  }

  drawSprite(ctx: CanvasRenderingContext2D, id: string, x: number, y: number): boolean {
    const part = this.parts.get(id);
    if (!part || part.kind !== 'sprite') return false;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(part.canvas, Math.floor(x), Math.floor(y));
    return true;
  }
}

function cropRegion(
  img: HTMLImageElement | HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, sw);
  c.height = Math.max(1, sh);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return c;
}

function parseAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z0-9_-]+)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrText)) !== null) {
    attrs[m[1]] = m[2];
  }
  return attrs;
}

export function parseThemeXml(
  xmlText: string,
  sheetImage: HTMLImageElement | HTMLCanvasElement
): AsepriteTheme {
  const theme = new AsepriteTheme(sheetImage);

  // Parse <dim id="..." value="..."/>
  const dimRe = /<dim\s+([^>]+?)\/>/g;
  let m: RegExpExecArray | null;
  while ((m = dimRe.exec(xmlText)) !== null) {
    const a = parseAttributes(m[1]);
    if (a.id && a.value !== undefined) {
      const n = Number(a.value);
      if (!Number.isNaN(n)) theme.dimensions.set(a.id, n);
    }
  }

  // Parse <color id="..." value="..."/>
  const colorRe = /<color\s+([^>]+?)\/>/g;
  while ((m = colorRe.exec(xmlText)) !== null) {
    const a = parseAttributes(m[1]);
    if (a.id && a.value) {
      theme.colors.set(a.id, a.value);
    }
  }

  // Parse <part .../>
  const partRe = /<part\s+([^>]+?)\/>/g;
  while ((m = partRe.exec(xmlText)) !== null) {
    const a = parseAttributes(m[1]);
    if (!a.id) continue;
    const x = Number(a.x ?? 0);
    const y = Number(a.y ?? 0);

    if (a.w1 !== undefined && a.w2 !== undefined && a.w3 !== undefined &&
        a.h1 !== undefined && a.h2 !== undefined && a.h3 !== undefined) {
      const w1 = Number(a.w1);
      const w2 = Number(a.w2);
      const w3 = Number(a.w3);
      const h1 = Number(a.h1);
      const h2 = Number(a.h2);
      const h3 = Number(a.h3);
      const totalW = w1 + w2 + w3;
      const totalH = h1 + h2 + h3;
      const canvas = cropRegion(sheetImage, x, y, totalW, totalH);
      theme.parts.set(a.id, {
        kind: 'nineslice',
        id: a.id,
        x,
        y,
        w1,
        w2,
        w3,
        h1,
        h2,
        h3,
        slice: {
          canvas,
          left: w1,
          top: h1,
          right: w3,
          bottom: h3,
        },
      });
    } else if (a.w !== undefined && a.h !== undefined) {
      const w = Number(a.w);
      const h = Number(a.h);
      const canvas = cropRegion(sheetImage, x, y, w, h);
      theme.parts.set(a.id, {
        kind: 'sprite',
        id: a.id,
        x,
        y,
        w,
        h,
        focusx: a.focusx !== undefined ? Number(a.focusx) : undefined,
        focusy: a.focusy !== undefined ? Number(a.focusy) : undefined,
        canvas,
      });
    }
  }

  // Parse <style ...>...</style> and self-closing <style .../>
  const styleBlockRe = /<style\s+([^>]*?)(?:\/>|>([\s\S]*?)<\/style>)/g;
  while ((m = styleBlockRe.exec(xmlText)) !== null) {
    const a = parseAttributes(m[1]);
    if (!a.id) continue;
    const body = m[2] ?? '';
    const num = (v?: string) => (v !== undefined ? Number(v) : undefined);
    const bAll = num(a.border);
    const pAll = num(a.padding);
    const mAll = num(a.margin);

    const rules: { tag: string; rule: StyleRule }[] = [];
    const ruleRe = /<(background|background-border|border|text|icon)\s+([^>]+?)\/>/g;
    let rm: RegExpExecArray | null;
    while ((rm = ruleRe.exec(body)) !== null) {
      const ra = parseAttributes(rm[2]);
      rules.push({
        tag: rm[1],
        rule: {
          part: ra.part,
          color: ra.color,
          state: ra.state,
          align: ra.align,
          x: num(ra.x),
          y: num(ra.y),
        },
      });
    }

    theme.styles.set(a.id, {
      id: a.id,
      extends: a.extends,
      font: a.font,
      borderTop: num(a['border-top']) ?? bAll,
      borderRight: num(a['border-right']) ?? bAll,
      borderBottom: num(a['border-bottom']) ?? bAll,
      borderLeft: num(a['border-left']) ?? bAll,
      paddingTop: num(a['padding-top']) ?? pAll,
      paddingRight: num(a['padding-right']) ?? pAll,
      paddingBottom: num(a['padding-bottom']) ?? pAll,
      paddingLeft: num(a['padding-left']) ?? pAll,
      marginTop: num(a['margin-top']) ?? mAll,
      marginRight: num(a['margin-right']) ?? mAll,
      marginBottom: num(a['margin-bottom']) ?? mAll,
      marginLeft: num(a['margin-left']) ?? mAll,
      rules,
    });
  }

  return theme;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = url;
  });
}

export async function loadAsepriteTheme(
  themeXmlUrl = '/assets/theme.xml',
  sheetUrl = '/assets/sheet.png'
): Promise<AsepriteTheme> {
  const [xmlRes, sheetImg] = await Promise.all([
    fetch(themeXmlUrl).then((r) => {
      if (!r.ok) throw new Error(`Failed to fetch ${themeXmlUrl}: ${r.status}`);
      return r.text();
    }),
    loadImage(sheetUrl),
  ]);
  return parseThemeXml(xmlRes, sheetImg);
}
