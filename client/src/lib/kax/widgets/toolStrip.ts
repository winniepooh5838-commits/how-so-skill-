import { containsPoint, Rect, rect, Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { PointerEventData, Widget } from '../core/widget';

export interface ToolItem {
  id: string;
  icon: string;
  tooltip?: string;
}

export interface ToolStripOptions {
  tools: ToolItem[];
  activeId?: string;
  orientation?: 'vertical' | 'horizontal';
  buttonSize?: number;
  onSelect?: (id: string) => void;
}

export class ToolStrip extends Widget {
  tools: ToolItem[];
  activeId: string;
  orientation: 'vertical' | 'horizontal';
  buttonSize: number;
  onSelect?: (id: string) => void;

  private itemRects: Rect[] = [];
  private hoveredId: string | null = null;

  constructor(opts: ToolStripOptions) {
    super();
    this.tools = opts.tools;
    this.activeId = opts.activeId ?? (opts.tools[0]?.id ?? '');
    this.orientation = opts.orientation ?? 'vertical';
    this.buttonSize = opts.buttonSize ?? 22;
    this.onSelect = opts.onSelect;
  }

  override measure(_availW: number, _availH: number): Size {
    const pad = 4;
    const total = this.tools.length * (this.buttonSize + 1) + pad;
    return this.orientation === 'vertical'
      ? size(this.buttonSize + pad, total)
      : size(total, this.buttonSize + pad);
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    this.itemRects = [];
    let cursor = this.orientation === 'vertical' ? bounds.y + 2 : bounds.x + 2;
    for (let i = 0; i < this.tools.length; i++) {
      const r =
        this.orientation === 'vertical'
          ? rect(bounds.x + 2, cursor, this.buttonSize, this.buttonSize)
          : rect(cursor, bounds.y + 2, this.buttonSize, this.buttonSize);
      this.itemRects.push(r);
      cursor += this.buttonSize + 1;
    }
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    painter.drawFramedPanel(this.bounds, t.surfaceBase);

    for (let i = 0; i < this.tools.length; i++) {
      const tool = this.tools[i];
      const r = this.itemRects[i];
      if (!r) continue;
      const isActive = tool.id === this.activeId;
      const isHovered = tool.id === this.hoveredId;

      if (painter.getAsepriteTheme()) {
        const partId = isActive ? 'toolbutton_pushed' : isHovered ? 'toolbutton_hot' : 'toolbutton_normal';
        painter.drawPart(partId, r);
      } else {
        painter.drawBevelBox(
          r,
          isActive ? 'sunken' : 'raised',
          isActive ? t.surfaceSunken : isHovered ? t.surfaceHover : t.surfaceRaised
        );
      }

      const offset = isActive ? 1 : 0;
      const iconSz = painter.getIconSize(tool.icon);
      painter.drawIcon(
        tool.icon,
        r.x + Math.floor((r.width - iconSz.w) / 2) + offset,
        r.y + Math.floor((r.height - iconSz.h) / 2) + offset,
        t.textPrimary
      );
    }
  }

  override onPointerMove(e: PointerEventData): boolean {
    let nextHover: string | null = null;
    for (let i = 0; i < this.tools.length; i++) {
      if (containsPoint(this.itemRects[i], e.x, e.y)) {
        nextHover = this.tools[i].id;
        break;
      }
    }
    if (nextHover !== this.hoveredId) {
      this.hoveredId = nextHover;
      this.markDirty();
    }
    return true;
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (e.button !== 0) return false;
    for (let i = 0; i < this.tools.length; i++) {
      if (containsPoint(this.itemRects[i], e.x, e.y)) {
        this.activeId = this.tools[i].id;
        this.onSelect?.(this.activeId);
        this.markDirty();
        return true;
      }
    }
    return false;
  }

  override onPointerLeave(): void {
    this.hoveredId = null;
    super.onPointerLeave();
  }
}
