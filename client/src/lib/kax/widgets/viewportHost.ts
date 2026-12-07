import { containsPoint, Rect, rect } from '../core/geometry';
import { Painter } from '../core/painter';
import { PointerEventData, Widget } from '../core/widget';
import { HBox } from '../layout/box';

export interface ViewportHostOptions {
  title: string;
  statusText?: string;
  footerText?: string;
  onRenderViewport?: (ctx: CanvasRenderingContext2D, viewportRect: Rect) => void;
  onViewportPointerDown?: (e: PointerEventData, viewportRect: Rect) => void;
  onViewportPointerMove?: (e: PointerEventData, viewportRect: Rect) => void;
  onViewportPointerUp?: (e: PointerEventData, viewportRect: Rect) => void;
  onViewportWheel?: (e: PointerEventData, viewportRect: Rect) => void;
}

export class ViewportHost extends Widget {
  title: string;
  statusText: string;
  footerText: string;
  readonly topLeftHud = new HBox({ gap: 4, align: 'center' });
  readonly topRightHud = new HBox({ gap: 4, align: 'center' });

  private readonly headerHeight = 16;
  private readonly footerHeight = 16;
  private viewportRect: Rect = rect(0, 0, 0, 0);
  private draggingViewport = false;

  onRenderViewport?: (ctx: CanvasRenderingContext2D, viewportRect: Rect) => void;
  onViewportPointerDown?: (e: PointerEventData, viewportRect: Rect) => void;
  onViewportPointerMove?: (e: PointerEventData, viewportRect: Rect) => void;
  onViewportPointerUp?: (e: PointerEventData, viewportRect: Rect) => void;
  onViewportWheel?: (e: PointerEventData, viewportRect: Rect) => void;

  constructor(opts: ViewportHostOptions) {
    super();
    this.title = opts.title;
    this.statusText = opts.statusText ?? '';
    this.footerText = opts.footerText ?? '';
    this.onRenderViewport = opts.onRenderViewport;
    this.onViewportPointerDown = opts.onViewportPointerDown;
    this.onViewportPointerMove = opts.onViewportPointerMove;
    this.onViewportPointerUp = opts.onViewportPointerUp;
    this.onViewportWheel = opts.onViewportWheel;
    this.flexGrow = 1;

    this.addChild(this.topLeftHud);
    this.addChild(this.topRightHud);
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    const pad = 4;
    const footerReserve = this.footerText ? this.footerHeight + 2 : 0;
    this.viewportRect = rect(
      bounds.x + pad,
      bounds.y + this.headerHeight + pad,
      Math.max(0, bounds.width - pad * 2),
      Math.max(0, bounds.height - this.headerHeight - pad * 2 - footerReserve)
    );

    const tlSize = this.topLeftHud.measure(this.viewportRect.width, this.viewportRect.height);
    this.topLeftHud.layout(
      rect(this.viewportRect.x + 8, this.viewportRect.y + 8, tlSize.width, tlSize.height)
    );

    const trSize = this.topRightHud.measure(this.viewportRect.width, this.viewportRect.height);
    this.topRightHud.layout(
      rect(
        this.viewportRect.x + Math.max(8, this.viewportRect.width - trSize.width - 8),
        this.viewportRect.y + 8,
        trSize.width,
        trSize.height
      )
    );
  }

  protected override paintSelf(ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;

    // Outer panel frame: rounded edges with no outer outline
    ctx.save();
    ctx.fillStyle = t.menuBarBg;
    ctx.beginPath();
    ctx.roundRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, 6);
    ctx.fill();
    ctx.restore();

    // Header bar inside the outer frame (rounded, no outlines)
    const headerRect = rect(this.bounds.x + 3, this.bounds.y + 3, this.bounds.width - 6, this.headerHeight - 2);
    if (painter.isModern()) {
      painter.fillRect(headerRect.x, headerRect.y, headerRect.width, headerRect.height, '#ebe7df');
      painter.fillRect(headerRect.x, headerRect.y + headerRect.height - 1, headerRect.width, 1, 'rgba(0,0,0,0.08)');
      painter.drawText(this.title, headerRect.x + 8, headerRect.y + Math.floor(headerRect.height / 2), {
        color: t.textPrimary,
        baseline: 'middle',
        bold: true,
      });
    } else {
      ctx.save();
      ctx.fillStyle = t.activeTabBg;
      ctx.beginPath();
      ctx.roundRect(headerRect.x, headerRect.y, headerRect.width, headerRect.height, 4);
      ctx.fill();
      ctx.restore();
      painter.drawText(this.title, headerRect.x + 6, headerRect.y + Math.floor(headerRect.height / 2), {
        color: t.activeTabText,
        baseline: 'middle',
        shadowColor: '#485c6e',
      });
    }
    // Close button on far right of panel header
    painter.drawIcon('close', headerRect.x + headerRect.width - 11, headerRect.y + 4, painter.isModern() ? t.textMuted : t.activeTabText);

    // Viewport rounded backdrop (no harsh outer outline)
    const ase = painter.getAsepriteTheme();
    const vpFill = ase ? ase.getColor('editor_face', t.viewportBg) : t.viewportBg;
    ctx.save();
    ctx.fillStyle = vpFill;
    ctx.beginPath();
    ctx.roundRect(this.viewportRect.x, this.viewportRect.y, this.viewportRect.width, this.viewportRect.height, 4);
    ctx.fill();
    ctx.restore();

    if (this.onRenderViewport && this.viewportRect.width > 4 && this.viewportRect.height > 4) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(
        this.viewportRect.x,
        this.viewportRect.y,
        this.viewportRect.width,
        this.viewportRect.height,
        4
      );
      ctx.clip();
      this.onRenderViewport(ctx, this.viewportRect);
      ctx.restore();
    }

    if (this.statusText) {
      const lines = this.statusText.split('\n');
      for (let i = 0; i < lines.length; i++) {
        painter.drawText(lines[i], this.viewportRect.x + 10, this.viewportRect.y + 34 + i * 12, {
          color: t.textInverse,
          shadowColor: '#241c24',
        });
      }
    }

    if (this.footerText) {
      const footerRect = rect(
        this.viewportRect.x,
        this.viewportRect.y + this.viewportRect.height + 2,
        this.viewportRect.width,
        this.footerHeight
      );
      painter.drawBevelBox(footerRect, 'sunken', '#a6a6b2');
      painter.drawText(this.footerText, footerRect.x + 6, footerRect.y + Math.floor(footerRect.height / 2), {
        color: '#202030',
        baseline: 'middle',
      });
    }
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (!containsPoint(this.viewportRect, e.x, e.y)) return false;
    this.draggingViewport = true;
    this.onViewportPointerDown?.(e, this.viewportRect);
    return true;
  }

  override onPointerMove(e: PointerEventData): boolean {
    if (!this.draggingViewport) return false;
    this.onViewportPointerMove?.(e, this.viewportRect);
    return true;
  }

  override onPointerUp(e: PointerEventData): boolean {
    if (!this.draggingViewport) return false;
    this.draggingViewport = false;
    this.onViewportPointerUp?.(e, this.viewportRect);
    return true;
  }

  override onWheel(e: PointerEventData): boolean {
    if (!containsPoint(this.viewportRect, e.x, e.y)) return false;
    this.onViewportWheel?.(e, this.viewportRect);
    return true;
  }
}
