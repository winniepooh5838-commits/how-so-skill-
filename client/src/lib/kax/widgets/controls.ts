import { clamp, containsPoint, Rect, rect, Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { measurePixelText } from '../core/pixelFont';
import { KeyEventData, PointerEventData, Widget } from '../core/widget';
import { OverlayLayer } from '../layout/overlay';
import { DropdownMenu } from './menuBar';

export class RadioButton extends Widget {
  label: string;
  selected: boolean;
  group?: RadioGroup;
  onSelect?: () => void;

  constructor(opts: { label: string; selected?: boolean; group?: RadioGroup; onSelect?: () => void }) {
    super();
    this.label = opts.label;
    this.selected = opts.selected ?? false;
    this.group = opts.group;
    this.onSelect = opts.onSelect;
    this.focusable = true;
    this.group?.add(this);
  }

  override measure(_availW: number, _availH: number): Size {
    return size(16 + measurePixelText(this.label, 1) + 6, 16);
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    const ry = this.bounds.y + Math.floor((this.bounds.height - 8) / 2);
    if (ase) {
      const partId = !this.enabled ? 'radio_disabled' : this.selected ? 'radio_selected' : 'radio_normal';
      painter.drawSprite(partId, this.bounds.x + 2, ry);
    } else {
      painter.drawBevelBox(rect(this.bounds.x + 2, ry, 9, 9), 'sunken', '#ffffff');
      if (this.selected) {
        painter.fillRect(this.bounds.x + 5, ry + 3, 3, 3, t.textPrimary);
      }
    }
    painter.drawText(this.label, this.bounds.x + 14, this.bounds.y + Math.floor(this.bounds.height / 2), {
      color: this.enabled ? t.textPrimary : ase?.getColor('disabled', t.textMuted) ?? t.textMuted,
      baseline: 'middle',
    });
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!this.enabled || e.button !== 0) return false;
    if (this.group) this.group.select(this);
    else {
      this.selected = true;
      this.onSelect?.();
      this.markDirty();
    }
    return true;
  }
}

export class RadioGroup {
  private buttons: RadioButton[] = [];
  onChange?: (selected: RadioButton) => void;

  add(btn: RadioButton): void {
    if (!this.buttons.includes(btn)) this.buttons.push(btn);
  }

  select(btn: RadioButton): void {
    for (const b of this.buttons) {
      b.selected = b === btn;
      b.markDirty();
    }
    btn.onSelect?.();
    this.onChange?.(btn);
  }
}

export class Separator extends Widget {
  label?: string;
  orientation: 'horizontal' | 'vertical';

  constructor(opts: { label?: string; orientation?: 'horizontal' | 'vertical' } = {}) {
    super();
    this.label = opts.label;
    this.orientation = opts.orientation ?? 'horizontal';
  }

  override measure(availW: number, availH: number): Size {
    if (this.orientation === 'vertical') return size(7, Math.max(12, availH));
    return size(Math.max(24, availW), this.label ? 14 : 7);
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const ase = painter.getAsepriteTheme();
    if (this.orientation === 'vertical') {
      const x = this.bounds.x + Math.floor((this.bounds.width - 5) / 2);
      if (!painter.drawPart('separator_vert', rect(x, this.bounds.y + 2, 5, Math.max(4, this.bounds.height - 4)))) {
        painter.fillRect(x + 2, this.bounds.y + 2, 1, Math.max(4, this.bounds.height - 4), '#808080');
      }
      return;
    }

    const lineY = this.bounds.y + Math.floor(this.bounds.height / 2) - 2;
    if (!painter.drawPart('separator_horz', rect(this.bounds.x + 2, lineY, Math.max(4, this.bounds.width - 4), 5))) {
      painter.fillRect(this.bounds.x + 2, lineY + 2, Math.max(4, this.bounds.width - 4), 1, '#808080');
    }
    if (this.label) {
      const labelColor = ase?.getColor('separator_label', '#2c4c91') ?? '#2c4c91';
      const bg = ase?.getColor('window_face', painter.theme.menuBarBg) ?? painter.theme.menuBarBg;
      const tw = measurePixelText(this.label, 1) + 6;
      painter.fillRect(this.bounds.x + 4, this.bounds.y, tw, this.bounds.height, bg);
      painter.drawText(this.label, this.bounds.x + 7, this.bounds.y + Math.floor(this.bounds.height / 2), {
        color: labelColor,
        baseline: 'middle',
      });
    }
  }
}

export class Slider extends Widget {
  min: number;
  max: number;
  value: number;
  onChange?: (val: number) => void;
  private dragging = false;

  constructor(opts: { min?: number; max?: number; value?: number; onChange?: (val: number) => void } = {}) {
    super();
    this.min = opts.min ?? 0;
    this.max = opts.max ?? 100;
    this.value = clamp(opts.value ?? 50, this.min, this.max);
    this.onChange = opts.onChange;
    this.focusable = true;
  }

  override measure(_availW: number, _availH: number): Size {
    return size(Math.max(this.minSize.width, 90), Math.max(this.minSize.height, 16));
  }

  protected override paintSelf(ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    const ratio = this.max > this.min ? (this.value - this.min) / (this.max - this.min) : 0;
    const fillW = Math.round(this.bounds.width * ratio);

    if (ase) {
      painter.drawPart(this.focused ? 'slider_empty_focused' : 'slider_empty', this.bounds);
      if (fillW > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(this.bounds.x, this.bounds.y, fillW, this.bounds.height);
        ctx.clip();
        painter.drawPart(this.focused ? 'slider_full_focused' : 'slider_full', this.bounds);
        ctx.restore();
      }
    } else {
      painter.drawBevelBox(this.bounds, 'sunken', '#ffffff');
      if (fillW > 2) {
        painter.fillRect(this.bounds.x + 1, this.bounds.y + 1, fillW - 2, this.bounds.height - 2, t.activeTabBg);
      }
    }

    const label = `${Math.round(this.value)}`;
    const cx = this.bounds.x + Math.floor(this.bounds.width / 2);
    const cy = this.bounds.y + Math.floor(this.bounds.height / 2);
    painter.drawText(label, cx, cy, {
      color: ratio > 0.5 ? '#ffffff' : t.textPrimary,
      align: 'center',
      baseline: 'middle',
    });
  }

  private updateFromX(px: number): void {
    const ratio = clamp((px - this.bounds.x) / Math.max(1, this.bounds.width), 0, 1);
    const next = Math.round(this.min + ratio * (this.max - this.min));
    if (next !== this.value) {
      this.value = next;
      this.onChange?.(this.value);
      this.markDirty();
    }
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!this.enabled || e.button !== 0) return false;
    this.dragging = true;
    this.updateFromX(e.x);
    return true;
  }

  override onPointerMove(e: PointerEventData): boolean {
    if (!this.dragging) return false;
    this.updateFromX(e.x);
    return true;
  }

  override onPointerUp(): boolean {
    this.dragging = false;
    return true;
  }
}

export class TextEntry extends Widget {
  text: string;
  placeholder: string;
  onChange?: (text: string) => void;
  private caretIndex: number;

  constructor(opts: { text?: string; placeholder?: string; onChange?: (text: string) => void } = {}) {
    super();
    this.text = opts.text ?? '';
    this.placeholder = opts.placeholder ?? '';
    this.onChange = opts.onChange;
    this.caretIndex = this.text.length;
    this.focusable = true;
  }

  override measure(_availW: number, _availH: number): Size {
    return size(Math.max(this.minSize.width, 100), Math.max(this.minSize.height, 18));
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    if (ase) {
      painter.drawPart(this.focused ? 'sunken_focused' : 'sunken_normal', this.bounds);
    } else {
      painter.drawBevelBox(this.bounds, 'sunken', '#ffffff');
    }

    const display = this.text || this.placeholder;
    const color = this.text ? t.textPrimary : ase?.getColor('entry_suffix', t.textMuted) ?? t.textMuted;
    const tx = this.bounds.x + 5;
    const cy = this.bounds.y + Math.floor(this.bounds.height / 2);
    painter.drawText(display, tx, cy, { color, baseline: 'middle' });

    if (this.focused) {
      const caretOffset = measurePixelText(this.text.slice(0, this.caretIndex), 1);
      painter.fillRect(tx + caretOffset, this.bounds.y + 4, 1, Math.max(6, this.bounds.height - 8), t.textPrimary);
    }
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!this.enabled || e.button !== 0) return false;
    this.caretIndex = this.text.length;
    this.markDirty();
    return true;
  }

  override onKeyDown(e: KeyEventData): boolean {
    if (!this.enabled) return false;
    if (e.key === 'Backspace') {
      if (this.caretIndex > 0) {
        this.text = this.text.slice(0, this.caretIndex - 1) + this.text.slice(this.caretIndex);
        this.caretIndex--;
        this.onChange?.(this.text);
        this.markDirty();
      }
      return true;
    }
    if (e.key === 'ArrowLeft') {
      this.caretIndex = Math.max(0, this.caretIndex - 1);
      this.markDirty();
      return true;
    }
    if (e.key === 'ArrowRight') {
      this.caretIndex = Math.min(this.text.length, this.caretIndex + 1);
      this.markDirty();
      return true;
    }
    if (e.key.length === 1 && !e.ctrlKey) {
      this.text = this.text.slice(0, this.caretIndex) + e.key + this.text.slice(this.caretIndex);
      this.caretIndex++;
      this.onChange?.(this.text);
      this.markDirty();
      return true;
    }
    return false;
  }
}

export class ComboBox extends Widget {
  items: string[];
  selectedIndex: number;
  overlayLayer?: OverlayLayer;
  onChange?: (index: number, value: string) => void;

  constructor(opts: {
    items: string[];
    selectedIndex?: number;
    overlayLayer?: OverlayLayer;
    onChange?: (index: number, value: string) => void;
  }) {
    super();
    this.items = opts.items;
    this.selectedIndex = opts.selectedIndex ?? 0;
    this.overlayLayer = opts.overlayLayer;
    this.onChange = opts.onChange;
    this.focusable = true;
  }

  override measure(_availW: number, _availH: number): Size {
    const longest = Math.max(40, ...this.items.map((it) => measurePixelText(it, 1)));
    return size(Math.max(this.minSize.width, longest + 26), Math.max(this.minSize.height, 18));
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    const btnW = 14;
    const entryRect = rect(this.bounds.x, this.bounds.y, Math.max(10, this.bounds.width - btnW), this.bounds.height);
    const btnRect = rect(entryRect.x + entryRect.width, this.bounds.y, btnW, this.bounds.height);

    if (ase) {
      painter.drawPart(this.focused ? 'sunken2_focused' : 'sunken2_normal', entryRect);
      painter.drawPart(this.pressed ? 'button_selected' : this.hovered ? 'button_hot' : 'button_normal', btnRect);
      painter.drawSprite(
        this.pressed ? 'combobox_arrow_down_selected' : 'combobox_arrow_down',
        btnRect.x + 2,
        btnRect.y + Math.floor((btnRect.height - 8) / 2)
      );
    } else {
      painter.drawBevelBox(entryRect, 'sunken', '#ffffff');
      painter.drawBevelBox(btnRect, this.pressed ? 'pressed' : 'raised');
      painter.drawIcon('chevronDown', btnRect.x + 3, btnRect.y + Math.floor((btnRect.height - 7) / 2), t.textPrimary);
    }

    const label = this.items[this.selectedIndex] ?? '';
    painter.drawText(label, entryRect.x + 5, entryRect.y + Math.floor(entryRect.height / 2), {
      color: t.textPrimary,
      baseline: 'middle',
    });
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!this.enabled || e.button !== 0) return false;
    if (this.overlayLayer) {
      const popup = new DropdownMenu(
        this.items.map((label, idx) => ({
          label,
          onSelect: () => {
            this.selectedIndex = idx;
            this.onChange?.(idx, label);
            this.markDirty();
          },
        })),
        () => this.overlayLayer?.dismissAll()
      );
      popup.bounds = rect(this.bounds.x, this.bounds.y + this.bounds.height, 0, 0);
      this.overlayLayer.show(popup);
    } else if (this.items.length > 0) {
      this.selectedIndex = (this.selectedIndex + 1) % this.items.length;
      this.onChange?.(this.selectedIndex, this.items[this.selectedIndex]);
      this.markDirty();
    }
    return true;
  }
}

export class ListBox extends Widget {
  items: string[];
  selectedIndex: number;
  onSelect?: (index: number, value: string) => void;
  private readonly itemHeight = 15;

  constructor(opts: { items: string[]; selectedIndex?: number; onSelect?: (index: number, value: string) => void }) {
    super();
    this.items = opts.items;
    this.selectedIndex = opts.selectedIndex ?? 0;
    this.onSelect = opts.onSelect;
    this.focusable = true;
  }

  override measure(_availW: number, _availH: number): Size {
    const longest = Math.max(60, ...this.items.map((it) => measurePixelText(it, 1) + 12));
    return size(Math.max(this.minSize.width, longest), Math.max(this.minSize.height, this.items.length * this.itemHeight + 6));
  }

  protected override paintSelf(ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    if (ase) {
      painter.fillRect(this.bounds.x + 2, this.bounds.y + 2, Math.max(0, this.bounds.width - 4), Math.max(0, this.bounds.height - 4), '#ffffff');
      painter.drawPart(this.focused ? 'sunken_focused' : 'sunken_normal', this.bounds);
    } else {
      painter.drawBevelBox(this.bounds, 'sunken', '#ffffff');
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(this.bounds.x + 3, this.bounds.y + 3, Math.max(0, this.bounds.width - 6), Math.max(0, this.bounds.height - 6));
    ctx.clip();

    const selBg = ase?.getColor('listitem_selected_face', '#ff5555') ?? '#ff5555';
    const selFg = ase?.getColor('listitem_selected_text', '#ffffff') ?? '#ffffff';

    for (let i = 0; i < this.items.length; i++) {
      const y = this.bounds.y + 3 + i * this.itemHeight;
      const isSel = i === this.selectedIndex;
      if (isSel) {
        painter.fillRect(this.bounds.x + 3, y, Math.max(0, this.bounds.width - 6), this.itemHeight, selBg);
      }
      painter.drawText(this.items[i], this.bounds.x + 6, y + Math.floor(this.itemHeight / 2), {
        color: isSel ? selFg : t.textPrimary,
        baseline: 'middle',
      });
    }
    ctx.restore();
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!this.enabled || e.button !== 0) return false;
    const idx = Math.floor((e.y - (this.bounds.y + 3)) / this.itemHeight);
    if (idx >= 0 && idx < this.items.length) {
      this.selectedIndex = idx;
      this.onSelect?.(idx, this.items[idx]);
      this.markDirty();
      return true;
    }
    return false;
  }
}

export function isPointInListItem(bounds: Rect, x: number, y: number): boolean {
  return containsPoint(bounds, x, y);
}

export class Label extends Widget {
  text: string;
  color?: string;

  constructor(text: string, color?: string) {
    super();
    this.text = text;
    this.color = color;
  }

  override measure(_availW: number, _availH: number): Size {
    return size(measurePixelText(this.text, 1) + 4, 16);
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    painter.drawText(this.text, this.bounds.x + 2, this.bounds.y + Math.floor(this.bounds.height / 2), {
      color: this.color ?? painter.theme.textPrimary,
      baseline: 'middle',
    });
  }
}
