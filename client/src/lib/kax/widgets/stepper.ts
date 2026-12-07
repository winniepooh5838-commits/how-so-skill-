import { clamp, containsPoint, Rect, rect, Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { measurePixelText } from '../core/pixelFont';
import { PointerEventData, Widget } from '../core/widget';

export interface StepperOptions {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  unified?: boolean;
  onChange?: (value: number) => void;
}

export class Stepper extends Widget {
  value: number;
  min: number;
  max: number;
  step: number;
  prefix: string;
  suffix: string;
  unified: boolean;
  onChange?: (value: number) => void;

  private activeBtn: 'dec' | 'inc' | null = null;

  constructor(opts: StepperOptions) {
    super();
    this.value = opts.value;
    this.min = opts.min ?? 0;
    this.max = opts.max ?? 999;
    this.step = opts.step ?? 1;
    this.prefix = opts.prefix ?? '';
    this.suffix = opts.suffix ?? '';
    this.unified = opts.unified ?? false;
    this.onChange = opts.onChange;
    this.focusable = true;
  }

  private getDecRect(): Rect {
    return rect(this.bounds.x, this.bounds.y, 13, this.bounds.height);
  }

  private getIncRect(): Rect {
    return rect(this.bounds.x + this.bounds.width - 13, this.bounds.y, 13, this.bounds.height);
  }

  override measure(_availW: number, _availH: number): Size {
    if (this.preferredSize) return this.preferredSize;
    const text = `${this.prefix}${this.value}${this.suffix}`;
    const w = Math.max(48, measurePixelText(text, 1) + 28);
    return size(Math.max(this.minSize.width, w), Math.max(this.minSize.height, 19));
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const dec = this.getDecRect();
    const inc = this.getIncRect();
    const center = rect(
      dec.x + dec.width,
      this.bounds.y,
      Math.max(0, this.bounds.width - dec.width - inc.width),
      this.bounds.height
    );

    const ase = painter.getAsepriteTheme();
    if (ase) {
      if (this.unified) {
        painter.drawPart(this.activeBtn ? 'button_selected' : 'button_normal', this.bounds);
      } else {
        painter.drawPart(this.focused ? 'sunken2_focused' : 'sunken2_normal', center);
        painter.drawPart(this.activeBtn === 'dec' ? 'button_selected' : 'button_normal', dec);
        painter.drawPart(this.activeBtn === 'inc' ? 'button_selected' : 'button_normal', inc);
      }
      const cy = this.bounds.y + Math.floor(this.bounds.height / 2);
      if (!painter.drawSprite(this.activeBtn === 'dec' ? 'combobox_arrow_left_selected' : 'combobox_arrow_left', dec.x + 2, cy - 4)) {
        painter.drawIcon('chevronLeft', dec.x + 3, cy - 3, t.textPrimary);
      }
      if (!painter.drawSprite(this.activeBtn === 'inc' ? 'combobox_arrow_right_selected' : 'combobox_arrow_right', inc.x + 2, cy - 4)) {
        painter.drawIcon('chevronRight', inc.x + 3, cy - 3, t.textPrimary);
      }
      const text = `${this.prefix}${this.value}${this.suffix}`;
      painter.drawText(text, center.x + Math.floor(center.width / 2), cy, {
        color: t.textPrimary,
        align: 'center',
        baseline: 'middle',
      });
      return;
    }

    if (this.unified) {
      painter.drawBevelBox(this.bounds, this.activeBtn ? 'pressed' : 'raised');
    } else {
      painter.drawBevelBox(center, 'sunken', '#ffffff');
      painter.drawBevelBox(dec, this.activeBtn === 'dec' ? 'pressed' : 'raised');
      painter.drawBevelBox(inc, this.activeBtn === 'inc' ? 'pressed' : 'raised');
    }

    const cy = this.bounds.y + Math.floor(this.bounds.height / 2);
    painter.drawIcon('chevronLeft', dec.x + 3, cy - 3, t.textPrimary);
    painter.drawIcon('chevronRight', inc.x + 3, cy - 3, t.textPrimary);

    const text = `${this.prefix}${this.value}${this.suffix}`;
    painter.drawText(text, center.x + Math.floor(center.width / 2), cy, {
      color: t.textPrimary,
      align: 'center',
      baseline: 'middle',
    });
  }

  private setValue(next: number): void {
    const clamped = clamp(next, this.min, this.max);
    if (clamped !== this.value) {
      this.value = clamped;
      this.onChange?.(this.value);
      this.markDirty();
    }
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!this.enabled || e.button !== 0) return false;
    if (containsPoint(this.getDecRect(), e.x, e.y)) {
      this.activeBtn = 'dec';
      this.markDirty();
      return true;
    }
    if (containsPoint(this.getIncRect(), e.x, e.y)) {
      this.activeBtn = 'inc';
      this.markDirty();
      return true;
    }
    return false;
  }

  override onPointerUp(e: PointerEventData): boolean {
    if (!this.activeBtn) return false;
    const btn = this.activeBtn;
    this.activeBtn = null;
    if (btn === 'dec' && containsPoint(this.getDecRect(), e.x, e.y)) {
      this.setValue(this.value - this.step);
    } else if (btn === 'inc' && containsPoint(this.getIncRect(), e.x, e.y)) {
      this.setValue(this.value + this.step);
    }
    this.markDirty();
    return true;
  }

  override onWheel(e: PointerEventData): boolean {
    if (!this.enabled || e.deltaY === undefined) return false;
    this.setValue(this.value + (e.deltaY < 0 ? this.step : -this.step));
    return true;
  }
}
