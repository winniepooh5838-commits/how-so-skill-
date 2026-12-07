import { containsPoint, Size, size } from '../core/geometry';
import { BevelVariant, Painter } from '../core/painter';
import { measurePixelText } from '../core/pixelFont';
import { PointerEventData, Widget } from '../core/widget';

export interface ButtonOptions {
  label?: string;
  icon?: string;
  toggle?: boolean;
  active?: boolean;
  showDropdownArrow?: boolean;
  checkered?: boolean;
  inputStyle?: boolean;
  buttonSet?: boolean;
  onClick?: () => void;
  onToggle?: (active: boolean) => void;
}

export class Button extends Widget {
  label: string;
  icon?: string;
  toggle: boolean;
  active: boolean;
  showDropdownArrow: boolean;
  checkered: boolean;
  inputStyle: boolean;
  buttonSet: boolean;
  onClick?: () => void;
  onToggle?: (active: boolean) => void;

  constructor(opts: ButtonOptions = {}) {
    super();
    this.label = opts.label ?? '';
    this.icon = opts.icon;
    this.toggle = opts.toggle ?? false;
    this.active = opts.active ?? false;
    this.showDropdownArrow = opts.showDropdownArrow ?? false;
    this.checkered = opts.checkered ?? false;
    this.inputStyle = opts.inputStyle ?? false;
    this.buttonSet = opts.buttonSet ?? false;
    this.onClick = opts.onClick;
    this.onToggle = opts.onToggle;
    this.focusable = true;
  }

  override measure(_availW: number, _availH: number): Size {
    if (this.preferredSize) return this.preferredSize;
    const textW = this.label ? Math.max(measurePixelText(this.label, 1), Math.ceil(this.label.length * 6.2)) : 0;
    const iconW = this.icon ? 10 : 0;
    const arrowW = this.showDropdownArrow ? 9 : 0;
    const gaps = (this.icon && this.label ? 4 : 0) + (this.showDropdownArrow ? 4 : 0);
    const w = Math.max(18, Math.ceil(textW + iconW + arrowW + gaps + 14));
    return size(Math.max(this.minSize.width, w), Math.max(this.minSize.height, 18));
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const isDown = this.pressed || (this.toggle && this.active);

    if (this.inputStyle) {
      painter.drawBevelBox(this.bounds, 'sunken', '#ffffff');
    } else if (this.buttonSet && painter.getAsepriteTheme()) {
      const partId = isDown
        ? 'buttonset_item_pushed'
        : this.hovered
          ? 'buttonset_item_hot'
          : 'buttonset_item_normal';
      painter.drawPart(partId, this.bounds);
    } else {
      const variant: BevelVariant = isDown ? 'sunken' : 'raised';
      const fill = isDown
        ? t.surfaceSunken
        : this.hovered
          ? t.surfaceHover
          : t.surfaceRaised;
      painter.drawBevelBox(this.bounds, variant, fill);
    }

    if (this.checkered) {
      const ix = this.bounds.x + 2;
      const iy = this.bounds.y + 2;
      const iw = Math.max(0, this.bounds.width - 4);
      const ih = Math.max(0, this.bounds.height - 4);
      const cellW = 16;
      const cellH = Math.max(6, Math.ceil(ih / 2));
      for (let row = 0, cy = 0; cy < ih; row++, cy += cellH) {
        for (let col = 0, cx = 0; cx < iw; col++, cx += cellW) {
          const isLight = (row + col) % 2 === 0;
          painter.fillRect(
            ix + cx,
            iy + cy,
            Math.min(cellW, iw - cx),
            Math.min(cellH, ih - cy),
            isLight ? '#b4b4b4' : '#8a8a8a'
          );
        }
      }
    }

    const offset = isDown && !this.inputStyle ? 1 : 0;
    const textColor = !this.enabled
      ? t.textMuted
      : this.checkered
        ? '#ffffff'
        : t.textPrimary;
    let cursorX = this.bounds.x + 6 + offset;
    const centerY = this.bounds.y + Math.floor(this.bounds.height / 2) + offset;

    if (this.icon && !this.label && !this.showDropdownArrow) {
      const iconSz = painter.getIconSize(this.icon);
      painter.drawIcon(
        this.icon,
        this.bounds.x + Math.floor((this.bounds.width - iconSz.w) / 2) + offset,
        this.bounds.y + Math.floor((this.bounds.height - iconSz.h) / 2) + offset,
        textColor
      );
      return;
    }

    if (this.icon) {
      const iconSz = painter.getIconSize(this.icon);
      painter.drawIcon(this.icon, cursorX, this.bounds.y + Math.floor((this.bounds.height - iconSz.h) / 2) + offset, textColor);
      cursorX += iconSz.w + 3;
    }

    if (this.label) {
      const labelX = this.checkered
        ? this.bounds.x + Math.floor(this.bounds.width / 2) + offset
        : cursorX;
      painter.drawText(this.label, labelX, centerY, {
        color: textColor,
        align: this.checkered ? 'center' : 'left',
        baseline: 'middle',
        shadowColor: this.checkered ? '#141414' : undefined,
      });
    }

    if (this.showDropdownArrow) {
      painter.drawIcon('chevronDown', this.bounds.x + this.bounds.width - 11 + offset, centerY - 3, textColor);
    }
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!this.enabled || e.button !== 0) return false;
    this.pressed = true;
    this.markDirty();
    return true;
  }

  override onPointerUp(e: PointerEventData): boolean {
    if (!this.pressed) return false;
    const inside = containsPoint(this.bounds, e.x, e.y);
    this.pressed = false;
    if (inside && this.enabled) {
      if (this.toggle) {
        this.active = !this.active;
        this.onToggle?.(this.active);
      }
      this.onClick?.();
    }
    this.markDirty();
    return true;
  }
}
