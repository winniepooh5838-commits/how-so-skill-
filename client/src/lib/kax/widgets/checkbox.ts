import { containsPoint, rect, Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { PointerEventData, Widget } from '../core/widget';

export interface CheckboxOptions {
  label: string;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
}

export class Checkbox extends Widget {
  label: string;
  checked: boolean;
  onChange?: (checked: boolean) => void;

  constructor(opts: CheckboxOptions) {
    super();
    this.label = opts.label;
    this.checked = opts.checked ?? false;
    this.onChange = opts.onChange;
    this.focusable = true;
  }

  override measure(_availW: number, _availH: number): Size {
    const w = 16 + Math.ceil(this.label.length * 6.5) + 6;
    return size(Math.max(this.minSize.width, w), Math.max(this.minSize.height, 18));
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    if (ase) {
      const boxY = this.bounds.y + Math.floor((this.bounds.height - 8) / 2);
      const partId = !this.enabled
        ? 'check_disabled'
        : this.checked
          ? 'check_selected'
          : 'check_normal';
      painter.drawSprite(partId, this.bounds.x + 2, boxY);
      painter.drawText(
        this.label,
        this.bounds.x + 14,
        this.bounds.y + Math.floor(this.bounds.height / 2),
        {
          color: this.enabled ? t.textPrimary : ase.getColor('disabled', t.textMuted),
          baseline: 'middle',
        }
      );
      return;
    }

    const boxSize = 11;
    const boxY = this.bounds.y + Math.floor((this.bounds.height - boxSize) / 2);
    const boxRect = rect(this.bounds.x + 2, boxY, boxSize, boxSize);

    painter.drawBevelBox(
      boxRect,
      'sunken',
      this.hovered ? t.surfaceRaised : t.surfaceBase
    );

    if (this.checked) {
      painter.drawIcon('check', boxRect.x + 2, boxRect.y + 2, t.textPrimary);
    }

    painter.drawText(
      this.label,
      boxRect.x + boxSize + 5,
      this.bounds.y + Math.floor(this.bounds.height / 2),
      {
        color: this.enabled ? t.textPrimary : t.textMuted,
        baseline: 'middle',
      }
    );
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!this.enabled || e.button !== 0) return false;
    this.pressed = true;
    this.markDirty();
    return true;
  }

  override onPointerUp(e: PointerEventData): boolean {
    if (!this.pressed) return false;
    this.pressed = false;
    if (containsPoint(this.bounds, e.x, e.y) && this.enabled) {
      this.checked = !this.checked;
      this.onChange?.(this.checked);
    }
    this.markDirty();
    return true;
  }
}
