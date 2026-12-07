import { containsPoint, Rect, rect, Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { measurePixelText } from '../core/pixelFont';
import { PointerEventData, Widget } from '../core/widget';
import { OverlayLayer } from '../layout/overlay';

export interface MenuItem {
  label: string;
  shortcut?: string;
  separator?: boolean;
  disabled?: boolean;
  hasSubmenu?: boolean;
  mnemonicIndex?: number;
  onSelect?: () => void;
}

export interface TopMenu {
  label: string;
  items: MenuItem[];
}

export class DropdownMenu extends Widget {
  private hoveredIndex = -1;
  private readonly itemHeight = 16;

  constructor(
    public readonly items: MenuItem[],
    private readonly onClose: () => void
  ) {
    super();
  }

  override measure(_availW: number, _availH: number): Size {
    let maxW = 168;
    for (const item of this.items) {
      if (item.separator) continue;
      const labelW = Math.max(measurePixelText(item.label, 1), Math.ceil(item.label.length * 6.2));
      const shortcutW = item.shortcut
        ? Math.max(measurePixelText(item.shortcut, 1), Math.ceil(item.shortcut.length * 6.0)) + 20
        : item.hasSubmenu
          ? 18
          : 0;
      const w = labelW + shortcutW + 28;
      if (w > maxW) maxW = w;
    }
    const h = this.items.reduce((acc, it) => acc + (it.separator ? 5 : this.itemHeight), 6);
    return size(maxW, h);
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    if (!painter.drawPart('menu', this.bounds)) {
      // Crisp #000000 outer border + #ffffff inner frame on all 4 sides
      painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, t.menuBarBg);
      painter.strokeRect1px(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, '#000000');
      painter.strokeRect1px(this.bounds.x + 1, this.bounds.y + 1, this.bounds.width - 2, this.bounds.height - 2, '#ffffff');
    }

    let y = this.bounds.y + 4;
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.separator) {
        if (painter.isModern()) {
          painter.fillRect(this.bounds.x + 6, y + 2, this.bounds.width - 12, 1, 'rgba(0,0,0,0.12)');
        } else {
          // Dotted 1px horizontal separator
          for (let sx = this.bounds.x + 5; sx < this.bounds.x + this.bounds.width - 5; sx += 3) {
            painter.fillRect(sx, y + 2, 2, 1, '#888276');
          }
        }
        y += 5;
        continue;
      }

      const rowRect = rect(this.bounds.x + 3, y, this.bounds.width - 6, this.itemHeight);
      const isHovered = i === this.hoveredIndex && !item.disabled;
      if (isHovered) {
        if (painter.isModern()) {
          _ctx.save();
          _ctx.fillStyle = t.menuHighlightBg;
          _ctx.beginPath();
          _ctx.roundRect(rowRect.x + 1, rowRect.y, rowRect.width - 2, rowRect.height, 4);
          _ctx.fill();
          _ctx.restore();
        } else {
          painter.fillRect(rowRect.x, rowRect.y, rowRect.width, rowRect.height, t.menuHighlightBg);
          painter.fillRect(rowRect.x, rowRect.y, rowRect.width, 1, '#8fa4b0');
          painter.fillRect(rowRect.x, rowRect.y, 1, rowRect.height, '#8fa4b0');
          painter.fillRect(rowRect.x, rowRect.y + rowRect.height - 1, rowRect.width, 1, '#687c88');
          painter.fillRect(rowRect.x + rowRect.width - 1, rowRect.y, 1, rowRect.height, '#687c88');
        }
      }

      const color = item.disabled
        ? '#88847c'
        : isHovered
          ? t.menuHighlightText
          : t.textPrimary;
      const shadow = painter.isModern()
        ? undefined
        : item.disabled
          ? '#ffffff'
          : isHovered
            ? '#485c6e'
            : undefined;
      const cy = rowRect.y + Math.floor(rowRect.height / 2);

      painter.drawText(item.label, rowRect.x + 12, cy, {
        color,
        baseline: 'middle',
        shadowColor: shadow,
      });

      if (!painter.isModern()) {
        const mIdx = item.mnemonicIndex ?? 0;
        if (mIdx >= 0 && mIdx < item.label.length) {
          const preW = measurePixelText(item.label.slice(0, mIdx), 1);
          const chW = measurePixelText(item.label[mIdx], 1);
          const ux = rowRect.x + 12 + (mIdx > 0 ? preW + 1 : 0);
          if (shadow) painter.fillRect(ux, cy + 5, chW, 1, shadow);
          painter.fillRect(ux, cy + 4, chW, 1, color);
        }
      }

      if (item.shortcut) {
        painter.drawText(item.shortcut, rowRect.x + rowRect.width - 8, cy, {
          color,
          align: 'right',
          baseline: 'middle',
          shadowColor: shadow,
        });
      } else if (item.hasSubmenu) {
        painter.drawIcon('chevronRight', rowRect.x + rowRect.width - 12, cy - 3, color);
      }

      y += this.itemHeight;
    }
  }

  private indexAtY(py: number): number {
    let y = this.bounds.y + 4;
    for (let i = 0; i < this.items.length; i++) {
      const h = this.items[i].separator ? 5 : this.itemHeight;
      if (!this.items[i].separator && py >= y && py < y + h) return i;
      y += h;
    }
    return -1;
  }

  override onPointerMove(e: PointerEventData): boolean {
    const idx = this.indexAtY(e.y);
    if (idx !== this.hoveredIndex) {
      this.hoveredIndex = idx;
      this.markDirty();
    }
    return true;
  }

  override onPointerDown(e: PointerEventData): boolean {
    const idx = this.indexAtY(e.y);
    if (idx >= 0) {
      const item = this.items[idx];
      if (item.disabled) return true;
      this.onClose();
      item.onSelect?.();
    }
    return true;
  }

  override onPointerLeave(): void {
    this.hoveredIndex = -1;
    this.markDirty();
    super.onPointerLeave();
  }
}

export class MenuBar extends Widget {
  private itemRects: Rect[] = [];
  private hoveredIndex = -1;
  private openIndex = -1;

  constructor(
    public readonly menus: TopMenu[],
    private readonly overlay: OverlayLayer
  ) {
    super();
  }

  override measure(availW: number, _availH: number): Size {
    return size(availW, 16);
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    this.itemRects = [];
    let x = bounds.x + 2;
    for (const menu of this.menus) {
      const w = measurePixelText(menu.label, 1) + 9;
      this.itemRects.push(rect(x, bounds.y + 1, w, bounds.height - 2));
      x += w + 1;
    }
  }

  protected override paintSelf(ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, t.menuBarBg);

    for (let i = 0; i < this.menus.length; i++) {
      const r = this.itemRects[i];
      if (!r) continue;
      const isOpen = i === this.openIndex;
      const isHovered = i === this.hoveredIndex;

      if (isOpen || isHovered) {
        if (painter.isModern()) {
          ctx.save();
          ctx.fillStyle = t.menuHighlightBg;
          ctx.beginPath();
          ctx.roundRect(r.x, r.y + 1, r.width, r.height - 2, 4);
          ctx.fill();
          ctx.restore();
        } else {
          painter.fillRect(r.x, r.y, r.width, r.height, t.menuHighlightBg);
        }
      }

      const label = this.menus[i].label;
      const textColor = isOpen || isHovered ? t.menuHighlightText : t.textPrimary;
      const shadow = isOpen || isHovered ? '#485c6e' : '#ffffff';
      const cx = r.x + Math.floor(r.width / 2);
      const cy = r.y + Math.floor(r.height / 2);
      painter.drawText(label, cx, cy, {
        color: textColor,
        align: 'center',
        baseline: 'middle',
        shadowColor: painter.isModern() ? undefined : shadow,
      });
      if (!painter.isModern()) {
        // 1px mnemonic underline with 1px white/dark drop shadow
        const totalW = painter.measureText(label);
        const firstW = painter.measureText(label[0] ?? '');
        const ux = cx - Math.floor(totalW / 2);
        painter.fillRect(ux, cy + 5, firstW, 1, shadow);
        painter.fillRect(ux, cy + 4, firstW, 1, textColor);
      }
    }
  }

  private indexAt(x: number, y: number): number {
    for (let i = 0; i < this.itemRects.length; i++) {
      if (containsPoint(this.itemRects[i], x, y)) return i;
    }
    return -1;
  }

  private openMenu(idx: number): void {
    this.openIndex = idx;
    const r = this.itemRects[idx];
    const menu = this.menus[idx];
    const dropdown = new DropdownMenu(menu.items, () => this.overlay.dismissAll());
    dropdown.bounds = rect(r.x, this.bounds.y + this.bounds.height, 0, 0);
    this.overlay.show(dropdown, () => {
      this.openIndex = -1;
      this.markDirty();
    });
    this.markDirty();
  }

  override onPointerMove(e: PointerEventData): boolean {
    const idx = this.indexAt(e.x, e.y);
    if (idx !== this.hoveredIndex) {
      this.hoveredIndex = idx;
      if (this.openIndex !== -1 && idx !== -1 && idx !== this.openIndex) {
        this.openMenu(idx);
      }
      this.markDirty();
    }
    return true;
  }

  override onPointerDown(e: PointerEventData): boolean {
    const idx = this.indexAt(e.x, e.y);
    if (idx === -1) return false;
    if (this.openIndex === idx) {
      this.overlay.dismissAll();
    } else {
      this.openMenu(idx);
    }
    return true;
  }

  override onPointerLeave(): void {
    this.hoveredIndex = -1;
    super.onPointerLeave();
  }
}
