import { clamp, containsPoint, Rect, rect } from '../core/geometry';
import { Painter } from '../core/painter';
import { PointerEventData, Widget } from '../core/widget';

export const DEFAULT_STUDIO_PALETTE: string[] = [
  '#000000', '#222034', '#45283c', '#663931',
  '#8f563b', '#df7126', '#d9a066', '#eec39a',
  '#fbf236', '#99e550', '#6abe30', '#37946e',
  '#4b692f', '#524b24', '#323c39', '#3f3f74',
  '#306082', '#5b6ee1', '#639bff', '#5fcde4',
  '#cbdbfc', '#ffffff', '#9badb7', '#847e87',
  '#696a6a', '#595652', '#76428a', '#ac3232',
  '#d95763', '#d77bba', '#8f974a', '#8a6f30',
  '#1a1c2c', '#5d275d', '#b13e53', '#ef7d57',
  '#ffcd75', '#a7f070', '#38b764', '#257179',
  '#29366f', '#3b5dc9', '#41a6f6', '#73eff7',
  '#f4f4f4', '#94b0c2', '#566c86', '#333c57',
  '#2e222f', '#3e3546', '#625565', '#966c6c',
  '#ab947a', '#694f62', '#7f708a', '#9babb2',
  '#c7dcd0', '#ffffff', '#6e2727', '#b33831',
  '#ea4f36', '#f57d4a', '#ae2334', '#e83b3b',
];

export interface PaletteGridOptions {
  colors?: string[];
  columns?: number;
  selectedIndex?: number;
  onSelect?: (color: string, index: number) => void;
}

export class PaletteGrid extends Widget {
  colors: string[];
  columns: number;
  selectedIndex: number;
  onSelect?: (color: string, index: number) => void;

  private scrollY = 0;
  private readonly scrollbarWidth = 6;
  private readonly headerHeight = 14;

  constructor(opts: PaletteGridOptions = {}) {
    super();
    this.colors = opts.colors ?? DEFAULT_STUDIO_PALETTE;
    this.columns = opts.columns ?? 4;
    this.selectedIndex = opts.selectedIndex ?? 0;
    this.onSelect = opts.onSelect;
    this.flexGrow = 1;
  }

  private getGridMetrics(): {
    gridRect: Rect;
    cellSize: number;
    rows: number;
    maxScroll: number;
  } {
    const innerX = this.bounds.x + 2;
    const innerY = this.bounds.y + 2 + this.headerHeight;
    const availWNoSb = Math.max(16, this.bounds.width - 4);
    const availH = Math.max(16, this.bounds.height - 4 - this.headerHeight);
    const rows = Math.ceil(this.colors.length / this.columns);
    const cellNoSb = Math.max(8, Math.floor(availWNoSb / this.columns));
    const needsSb = rows * cellNoSb > availH;
    const availW = needsSb ? Math.max(16, availWNoSb - this.scrollbarWidth - 2) : availWNoSb;
    const cellSize = Math.max(8, Math.floor(availW / this.columns));
    const totalH = rows * cellSize;
    const maxScroll = Math.max(0, totalH - availH);
    return {
      gridRect: rect(innerX, innerY, cellSize * this.columns, availH),
      cellSize,
      rows,
      maxScroll,
    };
  }

  protected override paintSelf(ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    if (ase) {
      painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, ase.getColor('editor_face', t.viewportBg));
      painter.drawPart('colorbar_0', this.bounds);
      // Top ColorBar mini action strip (pal_sort, pal_presets, pal_options, pal_resize)
      const icons = ['pal_sort', 'pal_presets', 'pal_options', 'pal_resize'];
      const bw = Math.floor((this.bounds.width - 6) / icons.length);
      for (let i = 0; i < icons.length; i++) {
        const bx = this.bounds.x + 3 + i * bw;
        const by = this.bounds.y + 3;
        painter.drawPart('toolbutton_normal', rect(bx, by, bw, 11));
        painter.drawSprite(icons[i], bx + Math.floor((bw - 5) / 2), by + 3);
      }
    } else {
      painter.drawFramedPanel(this.bounds, t.viewportBg);
    }

    const { gridRect, cellSize, maxScroll } = this.getGridMetrics();
    this.scrollY = clamp(this.scrollY, 0, maxScroll);

    ctx.save();
    ctx.beginPath();
    ctx.rect(gridRect.x, gridRect.y, gridRect.width, gridRect.height);
    ctx.clip();

    for (let i = 0; i < this.colors.length; i++) {
      const col = i % this.columns;
      const row = Math.floor(i / this.columns);
      const cx = gridRect.x + col * cellSize;
      const cy = gridRect.y + row * cellSize - this.scrollY;
      if (cy + cellSize < gridRect.y || cy > gridRect.y + gridRect.height) continue;

      painter.fillRect(cx, cy, cellSize, cellSize, this.colors[i]);
      painter.strokeRect1px(cx, cy, cellSize, cellSize, t.borderDark);

      if (i === this.selectedIndex) {
        if (!painter.drawPart('colorbar_selection', rect(cx - 1, cy - 1, cellSize + 2, cellSize + 2))) {
          painter.strokeRect1px(cx + 1, cy + 1, cellSize - 2, cellSize - 2, '#ffffff');
        }
      }
    }

    ctx.restore();

    if (maxScroll > 0) {
      const sbX = this.bounds.x + this.bounds.width - this.scrollbarWidth - 2;
      const sbY = gridRect.y;
      const sbH = Math.max(12, gridRect.height);
      const thumbH = Math.max(12, Math.floor((sbH * sbH) / (sbH + maxScroll)));
      const thumbY = sbY + 1 + Math.floor(((sbH - 2 - thumbH) * this.scrollY) / maxScroll);
      if (ase) {
        painter.drawPart('mini_scrollbar_bg', rect(sbX, sbY, this.scrollbarWidth, sbH));
        painter.drawPart('mini_scrollbar_thumb', rect(sbX, thumbY, this.scrollbarWidth, thumbH));
      } else {
        painter.fillRect(sbX, sbY, this.scrollbarWidth, sbH, t.surfaceSunken);
        painter.strokeRect1px(sbX, sbY, this.scrollbarWidth, sbH, t.borderDark);
        painter.drawBevelBox(rect(sbX + 1, thumbY, this.scrollbarWidth - 2, thumbH), 'raised');
      }
    }
  }

  private pickAt(x: number, y: number): boolean {
    const { gridRect, cellSize } = this.getGridMetrics();
    if (!containsPoint(gridRect, x, y)) return false;
    const col = Math.floor((x - gridRect.x) / cellSize);
    const row = Math.floor((y - gridRect.y + this.scrollY) / cellSize);
    const idx = row * this.columns + col;
    if (idx >= 0 && idx < this.colors.length) {
      this.selectedIndex = idx;
      this.onSelect?.(this.colors[idx], idx);
      this.markDirty();
      return true;
    }
    return false;
  }

  override onPointerDown(e: PointerEventData): boolean {
    if (e.button !== 0) return false;
    this.pressed = true;
    return this.pickAt(e.x, e.y);
  }

  override onPointerMove(e: PointerEventData): boolean {
    if (!this.pressed) return false;
    return this.pickAt(e.x, e.y);
  }

  override onPointerUp(_e: PointerEventData): boolean {
    this.pressed = false;
    return true;
  }

  override onWheel(e: PointerEventData): boolean {
    if (e.deltaY === undefined) return false;
    const { maxScroll } = this.getGridMetrics();
    this.scrollY = clamp(this.scrollY + Math.sign(e.deltaY) * 16, 0, maxScroll);
    this.markDirty();
    return true;
  }
}
