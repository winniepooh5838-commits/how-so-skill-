import { clamp, containsPoint, Rect, rect, Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { measurePixelText } from '../core/pixelFont';
import { PointerEventData, Widget } from '../core/widget';

export class ScrollBar extends Widget {
  orientation: 'vertical' | 'horizontal';
  totalSize: number;
  viewSize: number;
  offset: number;
  onScroll?: (offset: number) => void;

  private dragging = false;
  private dragStartMouse = 0;
  private dragStartOffset = 0;

  constructor(opts: {
    orientation?: 'vertical' | 'horizontal';
    totalSize?: number;
    viewSize?: number;
    offset?: number;
    onScroll?: (offset: number) => void;
  } = {}) {
    super();
    this.orientation = opts.orientation ?? 'vertical';
    this.totalSize = opts.totalSize ?? 100;
    this.viewSize = opts.viewSize ?? 100;
    this.offset = opts.offset ?? 0;
    this.onScroll = opts.onScroll;
  }

  override measure(availW: number, availH: number): Size {
    return this.orientation === 'vertical'
      ? size(12, Math.max(24, availH))
      : size(Math.max(24, availW), 12);
  }

  private getThumbRect(): Rect {
    const maxOffset = Math.max(0, this.totalSize - this.viewSize);
    const ratio = this.totalSize > 0 ? Math.min(1, this.viewSize / this.totalSize) : 1;
    const posRatio = maxOffset > 0 ? clamp(this.offset / maxOffset, 0, 1) : 0;

    if (this.orientation === 'vertical') {
      const thumbH = Math.max(14, Math.round(this.bounds.height * ratio));
      const travel = Math.max(0, this.bounds.height - thumbH);
      return rect(this.bounds.x, this.bounds.y + Math.round(travel * posRatio), this.bounds.width, thumbH);
    }
    const thumbW = Math.max(14, Math.round(this.bounds.width * ratio));
    const travel = Math.max(0, this.bounds.width - thumbW);
    return rect(this.bounds.x + Math.round(travel * posRatio), this.bounds.y, thumbW, this.bounds.height);
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const ase = painter.getAsepriteTheme();
    const thumb = this.getThumbRect();
    if (ase) {
      painter.drawPart('scrollbar_bg', this.bounds);
      painter.drawPart('scrollbar_thumb', thumb);
    } else {
      painter.drawBevelBox(this.bounds, 'sunken', painter.theme.surfaceTrack);
      painter.drawBevelBox(thumb, 'raised', painter.theme.surfaceRaised);
    }
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (e.button !== 0) return false;
    const thumb = this.getThumbRect();
    if (containsPoint(thumb, e.x, e.y)) {
      this.dragging = true;
      this.dragStartMouse = this.orientation === 'vertical' ? e.y : e.x;
      this.dragStartOffset = this.offset;
      return true;
    }
    return false;
  }

  override onPointerMove(e: PointerEventData): boolean {
    if (!this.dragging) return false;
    const maxOffset = Math.max(0, this.totalSize - this.viewSize);
    const thumb = this.getThumbRect();
    const travel =
      this.orientation === 'vertical'
        ? Math.max(1, this.bounds.height - thumb.height)
        : Math.max(1, this.bounds.width - thumb.width);
    const delta = (this.orientation === 'vertical' ? e.y : e.x) - this.dragStartMouse;
    this.offset = clamp(this.dragStartOffset + (delta / travel) * maxOffset, 0, maxOffset);
    this.onScroll?.(this.offset);
    this.markDirty();
    return true;
  }

  override onPointerUp(): boolean {
    this.dragging = false;
    return true;
  }
}

export class ScrollView extends Widget {
  content: Widget;
  private vbar: ScrollBar;
  private scrollY = 0;

  constructor(content: Widget) {
    super();
    this.content = content;
    this.vbar = new ScrollBar({
      orientation: 'vertical',
      onScroll: (off) => {
        this.scrollY = off;
        this.layout(this.bounds);
        this.markDirty();
      },
    });
    this.addChild(this.content);
    this.addChild(this.vbar);
  }

  override measure(availW: number, availH: number): Size {
    const cs = this.content.measure(availW - 18, availH);
    return size(Math.max(this.minSize.width, cs.width + 18), Math.max(this.minSize.height, Math.min(availH, cs.height + 8)));
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    const innerW = Math.max(1, bounds.width - 18);
    const innerH = Math.max(1, bounds.height - 6);
    const measured = this.content.measure(innerW, innerH);
    const contentH = Math.max(innerH, measured.height);
    const maxScroll = Math.max(0, contentH - innerH);
    this.scrollY = clamp(this.scrollY, 0, maxScroll);

    this.content.layout(rect(bounds.x + 3, bounds.y + 3 - this.scrollY, innerW, contentH));
    this.vbar.totalSize = contentH;
    this.vbar.viewSize = innerH;
    this.vbar.offset = this.scrollY;
    this.vbar.layout(rect(bounds.x + bounds.width - 15, bounds.y + 3, 12, innerH));
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    if (!painter.drawPart('sunken_normal', this.bounds)) {
      painter.drawBevelBox(this.bounds, 'sunken', painter.theme.surfaceBase);
    }
  }

  override paint(ctx: CanvasRenderingContext2D, painter: Painter): void {
    if (!this.visible) return;
    this.paintSelf(ctx, painter);

    ctx.save();
    ctx.beginPath();
    ctx.rect(this.bounds.x + 3, this.bounds.y + 3, Math.max(0, this.bounds.width - 18), Math.max(0, this.bounds.height - 6));
    ctx.clip();
    this.content.paint(ctx, painter);
    ctx.restore();

    this.vbar.paint(ctx, painter);
  }

  override onWheel(e: PointerEventData): boolean {
    const deltaY = e.deltaY ?? 0;
    this.scrollY = clamp(this.scrollY + (deltaY > 0 ? 16 : -16), 0, Math.max(0, this.vbar.totalSize - this.vbar.viewSize));
    this.layout(this.bounds);
    this.markDirty();
    return true;
  }
}

export class Window extends Widget {
  title: string;
  content?: Widget;
  closable: boolean;
  onClose?: () => void;

  private dragging = false;
  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private closeHover = false;
  private closePressed = false;

  constructor(opts: { title: string; content?: Widget; closable?: boolean; onClose?: () => void }) {
    super();
    this.title = opts.title;
    this.content = opts.content;
    this.closable = opts.closable ?? true;
    this.onClose = opts.onClose;
    if (this.content) this.addChild(this.content);
  }

  private getCloseRect(): Rect {
    return rect(this.bounds.x + this.bounds.width - 13, this.bounds.y + 3, 9, 11);
  }

  private getTitleBarRect(): Rect {
    return rect(this.bounds.x, this.bounds.y, this.bounds.width, 15);
  }

  override measure(availW: number, availH: number): Size {
    const inner = this.content ? this.content.measure(availW - 8, availH - 22) : size(180, 90);
    return size(Math.max(this.minSize.width, inner.width + 8), Math.max(this.minSize.height, inner.height + 22));
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    if (this.content) {
      this.content.layout(
        rect(bounds.x + 4, bounds.y + 16, Math.max(0, bounds.width - 8), Math.max(0, bounds.height - 21))
      );
    }
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();

    if (ase) {
      painter.drawPart('window', this.bounds);
    } else {
      painter.drawFramedPanel(this.bounds, t.menuBarBg);
      painter.fillRect(this.bounds.x + 2, this.bounds.y + 2, this.bounds.width - 4, 13, t.activeTabBg);
    }

    const titleColor = ase?.getColor('window_titlebar_text', '#ffffff') ?? '#ffffff';
    painter.drawText(this.title, this.bounds.x + 6, this.bounds.y + 8, {
      color: titleColor,
      baseline: 'middle',
    });

    if (this.closable) {
      const cr = this.getCloseRect();
      if (ase) {
        const btnPart = this.closePressed
          ? 'window_button_selected'
          : this.closeHover
            ? 'window_button_hot'
            : 'window_button_normal';
        painter.drawSprite(btnPart, cr.x, cr.y);
        painter.drawSprite('window_close_icon', cr.x + 2, cr.y + 2);
      } else {
        painter.drawBevelBox(cr, this.closePressed ? 'pressed' : 'raised');
        painter.drawIcon('close', cr.x + 1, cr.y + 2, t.textPrimary);
      }
    }
  }

  override onPointerMove(e: PointerEventData): boolean {
    if (this.dragging) {
      this.layout(rect(e.x - this.dragOffsetX, e.y - this.dragOffsetY, this.bounds.width, this.bounds.height));
      this.markDirty();
      return true;
    }
    const overClose = this.closable && containsPoint(this.getCloseRect(), e.x, e.y);
    if (overClose !== this.closeHover) {
      this.closeHover = overClose;
      this.markDirty();
    }
    return false;
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (e.button !== 0) return false;
    if (this.closable && containsPoint(this.getCloseRect(), e.x, e.y)) {
      this.closePressed = true;
      this.markDirty();
      return true;
    }
    if (containsPoint(this.getTitleBarRect(), e.x, e.y)) {
      this.dragging = true;
      this.dragOffsetX = e.x - this.bounds.x;
      this.dragOffsetY = e.y - this.bounds.y;
      return true;
    }
    return false;
  }

  override onPointerUp(e: PointerEventData): boolean {
    if (this.closePressed) {
      this.closePressed = false;
      if (this.closable && containsPoint(this.getCloseRect(), e.x, e.y)) {
        this.onClose?.();
      }
      this.markDirty();
      return true;
    }
    this.dragging = false;
    return false;
  }
}

export class Tooltip extends Widget {
  text: string;

  constructor(text: string) {
    super();
    this.text = text;
  }

  override measure(_availW: number, _availH: number): Size {
    return size(measurePixelText(this.text, 1) + 12, 18);
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const ase = painter.getAsepriteTheme();
    if (!painter.drawPart('tooltip', this.bounds)) {
      painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, '#ffff7d');
      painter.strokeRect1px(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, '#000000');
    }
    painter.drawText(this.text, this.bounds.x + 6, this.bounds.y + Math.floor(this.bounds.height / 2), {
      color: ase?.getColor('tooltip_text', '#000000') ?? '#000000',
      baseline: 'middle',
    });
  }
}
