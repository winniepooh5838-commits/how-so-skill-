import { insetRect, Rect, rect, Size, size } from '../core/geometry';
import { BevelVariant, Painter } from '../core/painter';
import { Widget } from '../core/widget';

export type CrossAlign = 'start' | 'center' | 'end' | 'stretch';

export interface BoxOptions {
  gap?: number;
  align?: CrossAlign;
  backgroundColor?: string;
  borderColor?: string;
  borderBottom?: string;
  bevel?: BevelVariant;
}

class BoxContainer extends Widget {
  gap: number;
  align: CrossAlign;
  backgroundColor?: string;
  borderColor?: string;
  borderBottom?: string;
  bevel?: BevelVariant;

  constructor(
    protected readonly horizontal: boolean,
    opts: BoxOptions = {}
  ) {
    super();
    this.gap = opts.gap ?? 0;
    this.align = opts.align ?? 'stretch';
    this.backgroundColor = opts.backgroundColor;
    this.borderColor = opts.borderColor;
    this.borderBottom = opts.borderBottom;
    this.bevel = opts.bevel;
  }

  override measure(availW: number, availH: number): Size {
    const padW = this.padding.left + this.padding.right;
    const padH = this.padding.top + this.padding.bottom;
    const innerW = Math.max(0, availW - padW);
    const innerH = Math.max(0, availH - padH);

    let mainTotal = 0;
    let crossMax = 0;
    const visibleChildren = this.children.filter((c) => c.visible);

    for (let i = 0; i < visibleChildren.length; i++) {
      const m = visibleChildren[i].measure(innerW, innerH);
      mainTotal += this.horizontal ? m.width : m.height;
      crossMax = Math.max(crossMax, this.horizontal ? m.height : m.width);
      if (i > 0) mainTotal += this.gap;
    }

    const rawW = (this.horizontal ? mainTotal : crossMax) + padW;
    const rawH = (this.horizontal ? crossMax : mainTotal) + padH;

    return size(
      this.preferredSize ? this.preferredSize.width : Math.max(this.minSize.width, rawW),
      this.preferredSize ? this.preferredSize.height : Math.max(this.minSize.height, rawH)
    );
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    const content = insetRect(this.bounds, this.padding);
    const visibleChildren = this.children.filter((c) => c.visible);
    if (visibleChildren.length === 0) return;

    const totalGap = this.gap * Math.max(0, visibleChildren.length - 1);
    const availMain = Math.max(0, (this.horizontal ? content.width : content.height) - totalGap);
    const availCross = this.horizontal ? content.height : content.width;

    const measured = visibleChildren.map((c) => c.measure(content.width, content.height));
    let fixedMain = 0;
    let totalGrow = 0;

    for (let i = 0; i < visibleChildren.length; i++) {
      const child = visibleChildren[i];
      if (child.flexGrow > 0) {
        totalGrow += child.flexGrow;
      } else {
        fixedMain += this.horizontal ? measured[i].width : measured[i].height;
      }
    }

    const remainingMain = Math.max(0, availMain - fixedMain);
    let cursor = this.horizontal ? content.x : content.y;

    for (let i = 0; i < visibleChildren.length; i++) {
      const child = visibleChildren[i];
      const m = measured[i];

      const childMain =
        child.flexGrow > 0 && totalGrow > 0
          ? Math.floor((remainingMain * child.flexGrow) / totalGrow)
          : this.horizontal
            ? m.width
            : m.height;

      const measuredCross = this.horizontal ? m.height : m.width;
      const childCross =
        this.align === 'stretch' ? availCross : Math.min(availCross, measuredCross);

      let crossPos = this.horizontal ? content.y : content.x;
      if (this.align === 'center') {
        crossPos += Math.floor((availCross - childCross) / 2);
      } else if (this.align === 'end') {
        crossPos += availCross - childCross;
      }

      const childRect = this.horizontal
        ? rect(cursor, crossPos, childMain, childCross)
        : rect(crossPos, cursor, childCross, childMain);

      child.layout(childRect);
      cursor += childMain + this.gap;
    }
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    if (this.bevel) {
      painter.drawBevelBox(this.bounds, this.bevel, this.backgroundColor);
      return;
    }
    if (this.backgroundColor) {
      painter.fillRect(
        this.bounds.x,
        this.bounds.y,
        this.bounds.width,
        this.bounds.height,
        this.backgroundColor
      );
    }
    if (this.borderColor) {
      painter.strokeRect1px(
        this.bounds.x,
        this.bounds.y,
        this.bounds.width,
        this.bounds.height,
        this.borderColor
      );
    }
    if (this.borderBottom) {
      painter.fillRect(
        this.bounds.x,
        this.bounds.y + this.bounds.height - 1,
        this.bounds.width,
        1,
        this.borderBottom
      );
    }
  }
}

export class HBox extends BoxContainer {
  constructor(opts: BoxOptions = {}) {
    super(true, opts);
  }
}

export class VBox extends BoxContainer {
  constructor(opts: BoxOptions = {}) {
    super(false, opts);
  }
}
