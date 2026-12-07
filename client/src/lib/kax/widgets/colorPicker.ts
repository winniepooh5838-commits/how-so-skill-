import { clamp, containsPoint, Rect, rect, Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { PointerEventData, Widget } from '../core/widget';

export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const hp = ((h % 360) + 360) % 360 / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hp < 1) [r1, g1, b1] = [c, x, 0];
  else if (hp < 2) [r1, g1, b1] = [x, c, 0];
  else if (hp < 3) [r1, g1, b1] = [0, c, x];
  else if (hp < 4) [r1, g1, b1] = [0, x, c];
  else if (hp < 5) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];
  const m = v - c;
  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255),
  ];
}

export function hsvToHex(h: number, s: number, v: number): string {
  const [r, g, b] = hsvToRgb(h, s, v);
  return (
    '#' +
    r.toString(16).padStart(2, '0') +
    g.toString(16).padStart(2, '0') +
    b.toString(16).padStart(2, '0')
  );
}

export interface ColorPickerOptions {
  hue?: number;
  saturation?: number;
  value?: number;
  onChange?: (hex: string, h: number, s: number, v: number) => void;
}

export class ColorPickerHSV extends Widget {
  hue: number;
  saturation: number;
  value: number;
  onChange?: (hex: string, h: number, s: number, v: number) => void;

  private dragTarget: 'sv' | 'hue' | null = null;

  constructor(opts: ColorPickerOptions = {}) {
    super();
    this.hue = opts.hue ?? 0;
    this.saturation = opts.saturation ?? 0.8;
    this.value = opts.value ?? 0.9;
    this.onChange = opts.onChange;
  }

  override measure(_availW: number, _availH: number): Size {
    return size(72, 104);
  }

  private getLayout(): { svRect: Rect; hueRect: Rect; previewRect: Rect } {
    const pad = 3;
    const w = Math.max(20, this.bounds.width - pad * 2);
    const hueH = 9;
    const footerH = 12;
    const svH = Math.max(20, this.bounds.height - pad * 2 - hueH - footerH - 6);
    return {
      svRect: rect(this.bounds.x + pad, this.bounds.y + pad, w, svH),
      hueRect: rect(this.bounds.x + pad, this.bounds.y + pad + svH + 3, w, hueH),
      previewRect: rect(this.bounds.x + pad, this.bounds.y + pad + svH + hueH + 6, w, footerH),
    };
  }

  protected override paintSelf(ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    if (painter.getAsepriteTheme()) {
      painter.drawPart('colorbar_0', this.bounds);
    } else {
      painter.drawFramedPanel(this.bounds, t.surfaceBase);
    }

    const { svRect, hueRect, previewRect } = this.getLayout();

    // 1. SV Square
    const pureHue = hsvToHex(this.hue, 1, 1);
    painter.fillRect(svRect.x, svRect.y, svRect.width, svRect.height, pureHue);

    const whiteGrad = ctx.createLinearGradient(svRect.x, svRect.y, svRect.x + svRect.width, svRect.y);
    whiteGrad.addColorStop(0, 'rgba(255,255,255,1)');
    whiteGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(svRect.x, svRect.y, svRect.width, svRect.height);

    const blackGrad = ctx.createLinearGradient(svRect.x, svRect.y, svRect.x, svRect.y + svRect.height);
    blackGrad.addColorStop(0, 'rgba(0,0,0,0)');
    blackGrad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(svRect.x, svRect.y, svRect.width, svRect.height);

    painter.strokeRect1px(svRect.x, svRect.y, svRect.width, svRect.height, t.borderDark);

    // SV Crosshair
    const cx = svRect.x + Math.round(this.saturation * (svRect.width - 1));
    const cy = svRect.y + Math.round((1 - this.value) * (svRect.height - 1));
    painter.strokeRect1px(cx - 3, cy - 3, 7, 7, '#ffffff');
    painter.strokeRect1px(cx - 4, cy - 4, 9, 9, '#000000');

    // 2. Hue bar
    const hueGrad = ctx.createLinearGradient(hueRect.x, hueRect.y, hueRect.x + hueRect.width, hueRect.y);
    const stops = ['#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#ff0000'];
    for (let i = 0; i < stops.length; i++) {
      hueGrad.addColorStop(i / (stops.length - 1), stops[i]);
    }
    ctx.fillStyle = hueGrad;
    ctx.fillRect(hueRect.x, hueRect.y, hueRect.width, hueRect.height);
    painter.strokeRect1px(hueRect.x, hueRect.y, hueRect.width, hueRect.height, t.borderDark);

    const hx = hueRect.x + Math.round((this.hue / 360) * (hueRect.width - 1));
    painter.fillRect(hx - 1, hueRect.y - 1, 3, hueRect.height + 2, '#ffffff');
    painter.strokeRect1px(hx - 2, hueRect.y - 1, 5, hueRect.height + 2, '#000000');

    // 3. FG / BG color swatches at bottom (Aseprite ColorBar style)
    const currentHex = hsvToHex(this.hue, this.saturation, this.value);
    const halfW = Math.floor((previewRect.width - 2) / 2);
    const fgRect = rect(previewRect.x, previewRect.y, halfW, previewRect.height);
    const bgRect = rect(previewRect.x + halfW + 2, previewRect.y, previewRect.width - halfW - 2, previewRect.height);

    painter.fillRect(fgRect.x, fgRect.y, fgRect.width, fgRect.height, currentHex);
    if (!painter.drawPart('colorbar_selection', rect(fgRect.x - 1, fgRect.y - 1, fgRect.width + 2, fgRect.height + 2))) {
      painter.strokeRect1px(fgRect.x, fgRect.y, fgRect.width, fgRect.height, t.borderDark);
    }

    painter.fillRect(bgRect.x, bgRect.y, bgRect.width, bgRect.height, '#000000');
    painter.strokeRect1px(bgRect.x, bgRect.y, bgRect.width, bgRect.height, t.borderDark);
  }

  private updateFromPointer(x: number, y: number): void {
    const { svRect, hueRect } = this.getLayout();
    if (this.dragTarget === 'sv') {
      this.saturation = clamp((x - svRect.x) / Math.max(1, svRect.width - 1), 0, 1);
      this.value = clamp(1 - (y - svRect.y) / Math.max(1, svRect.height - 1), 0, 1);
    } else if (this.dragTarget === 'hue') {
      this.hue = clamp(((x - hueRect.x) / Math.max(1, hueRect.width - 1)) * 360, 0, 360);
    }
    this.onChange?.(hsvToHex(this.hue, this.saturation, this.value), this.hue, this.saturation, this.value);
    this.markDirty();
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (e.button !== 0) return false;
    const { svRect, hueRect } = this.getLayout();
    if (containsPoint(svRect, e.x, e.y)) {
      this.dragTarget = 'sv';
      this.updateFromPointer(e.x, e.y);
      return true;
    }
    if (containsPoint(hueRect, e.x, e.y)) {
      this.dragTarget = 'hue';
      this.updateFromPointer(e.x, e.y);
      return true;
    }
    return false;
  }

  override onPointerMove(e: PointerEventData): boolean {
    if (!this.dragTarget) return false;
    this.updateFromPointer(e.x, e.y);
    return true;
  }

  override onPointerUp(_e: PointerEventData): boolean {
    if (!this.dragTarget) return false;
    this.dragTarget = null;
    return true;
  }
}
