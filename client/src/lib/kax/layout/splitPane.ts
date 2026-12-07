import { clamp, containsPoint, Rect, rect } from '../core/geometry';
import { Painter } from '../core/painter';
import { PointerEventData, Widget } from '../core/widget';

export type SplitOrientation = 'horizontal' | 'vertical';

export interface SplitPaneOptions {
  orientation: SplitOrientation;
  first: Widget;
  second: Widget;
  initialSize?: number;
  minFirst?: number;
  minSecond?: number;
  splitterSize?: number;
}

export class SplitPane extends Widget {
  readonly orientation: SplitOrientation;
  readonly first: Widget;
  readonly second: Widget;
  firstSize: number;
  minFirst: number;
  minSecond: number;
  splitterSize: number;

  private splitterRect: Rect = rect(0, 0, 0, 0);
  private dragging = false;
  private dragOffset = 0;

  constructor(opts: SplitPaneOptions) {
    super();
    this.orientation = opts.orientation;
    this.first = opts.first;
    this.second = opts.second;
    this.firstSize = opts.initialSize ?? 120;
    this.minFirst = opts.minFirst ?? 40;
    this.minSecond = opts.minSecond ?? 40;
    this.splitterSize = opts.splitterSize ?? 4;
    this.flexGrow = 1;

    this.addChild(this.first);
    this.addChild(this.second);
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    const total = this.orientation === 'horizontal' ? bounds.width : bounds.height;
    const maxFirst = Math.max(this.minFirst, total - this.splitterSize - this.minSecond);
    const clampedFirst = clamp(this.firstSize, this.minFirst, maxFirst);

    if (this.orientation === 'horizontal') {
      this.first.layout(rect(bounds.x, bounds.y, clampedFirst, bounds.height));
      this.splitterRect = rect(bounds.x + clampedFirst, bounds.y, this.splitterSize, bounds.height);
      const secondX = bounds.x + clampedFirst + this.splitterSize;
      this.second.layout(
        rect(secondX, bounds.y, Math.max(0, bounds.width - clampedFirst - this.splitterSize), bounds.height)
      );
    } else {
      this.first.layout(rect(bounds.x, bounds.y, bounds.width, clampedFirst));
      this.splitterRect = rect(bounds.x, bounds.y + clampedFirst, bounds.width, this.splitterSize);
      const secondY = bounds.y + clampedFirst + this.splitterSize;
      this.second.layout(
        rect(bounds.x, secondY, bounds.width, Math.max(0, bounds.height - clampedFirst - this.splitterSize))
      );
    }
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    if (painter.isModern()) {
      painter.fillRect(
        this.splitterRect.x,
        this.splitterRect.y,
        this.splitterRect.width,
        this.splitterRect.height,
        this.dragging ? t.activeTabBg : t.menuBarBg
      );
      return;
    }
    const ase = painter.getAsepriteTheme();
    const idleBg = ase ? ase.getColor('workspace', t.activeTabBg) : t.activeTabBg;
    painter.fillRect(
      this.splitterRect.x,
      this.splitterRect.y,
      this.splitterRect.width,
      this.splitterRect.height,
      this.dragging ? t.surfaceRaised : idleBg
    );
  }

  override hitTest(x: number, y: number): Widget | null {
    if (!this.visible || !this.enabled || !containsPoint(this.bounds, x, y)) {
      return null;
    }
    if (containsPoint(this.splitterRect, x, y)) {
      return this;
    }
    return this.first.hitTest(x, y) ?? this.second.hitTest(x, y) ?? this;
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (containsPoint(this.splitterRect, e.x, e.y)) {
      this.dragging = true;
      this.dragOffset =
        this.orientation === 'horizontal'
          ? e.x - this.splitterRect.x
          : e.y - this.splitterRect.y;
      this.markDirty();
      return true;
    }
    return false;
  }

  override onPointerMove(e: PointerEventData): boolean {
    if (!this.dragging) return false;
    const raw =
      this.orientation === 'horizontal'
        ? e.x - this.bounds.x - this.dragOffset
        : e.y - this.bounds.y - this.dragOffset;
    const total = this.orientation === 'horizontal' ? this.bounds.width : this.bounds.height;
    const maxFirst = Math.max(this.minFirst, total - this.splitterSize - this.minSecond);
    this.firstSize = clamp(raw, this.minFirst, maxFirst);
    this.layout(this.bounds);
    this.markDirty();
    return true;
  }

  override onPointerUp(_e: PointerEventData): boolean {
    if (!this.dragging) return false;
    this.dragging = false;
    this.markDirty();
    return true;
  }
}
