import { Insets, insets, Rect, rect, Size, size } from '../core/geometry';
import { Widget } from '../core/widget';

export interface GridCell {
  widget: Widget;
  hspan?: number;
  vspan?: number;
  expandX?: boolean;
  expandY?: boolean;
}

export interface GridOptions {
  columns: number;
  sameWidthColumns?: boolean;
  gap?: number;
  padding?: Insets;
}

/**
 * Port of Aseprite's ui::Grid layout container.
 */
export class Grid extends Widget {
  columns: number;
  sameWidthColumns: boolean;
  gap: number;
  padding: Insets;
  private cells: GridCell[] = [];

  constructor(opts: GridOptions) {
    super();
    this.columns = Math.max(1, opts.columns);
    this.sameWidthColumns = opts.sameWidthColumns ?? false;
    this.gap = opts.gap ?? 4;
    this.padding = opts.padding ?? insets(4);
  }

  addCell(cell: GridCell): this {
    this.cells.push(cell);
    this.addChild(cell.widget);
    return this;
  }

  private computeTracks(availW: number, availH: number): { colWidths: number[]; rowHeights: number[]; placements: { cell: GridCell; col: number; row: number; hspan: number; vspan: number }[] } {
    const placements: { cell: GridCell; col: number; row: number; hspan: number; vspan: number }[] = [];
    const occupied: boolean[][] = [];
    const isOccupied = (r: number, c: number) => occupied[r]?.[c] ?? false;
    const occupy = (r: number, c: number) => {
      if (!occupied[r]) occupied[r] = [];
      occupied[r][c] = true;
    };

    let row = 0;
    let col = 0;
    for (const cell of this.cells) {
      const hspan = Math.min(this.columns, Math.max(1, cell.hspan ?? 1));
      const vspan = Math.max(1, cell.vspan ?? 1);
      while (true) {
        if (col + hspan > this.columns) {
          col = 0;
          row++;
        }
        let fits = true;
        for (let r = 0; r < vspan && fits; r++) {
          for (let c = 0; c < hspan; c++) {
            if (isOccupied(row + r, col + c)) {
              fits = false;
              break;
            }
          }
        }
        if (fits) break;
        col++;
      }
      for (let r = 0; r < vspan; r++) {
        for (let c = 0; c < hspan; c++) occupy(row + r, col + c);
      }
      placements.push({ cell, col, row, hspan, vspan });
      col += hspan;
    }

    const rowCount = Math.max(1, occupied.length);
    const colWidths = new Array<number>(this.columns).fill(0);
    const rowHeights = new Array<number>(rowCount).fill(0);
    const colExpand = new Array<boolean>(this.columns).fill(false);
    const rowExpand = new Array<boolean>(rowCount).fill(false);

    for (const p of placements) {
      const m = p.cell.widget.measure(availW, availH);
      const perCol = Math.ceil((m.width - (p.hspan - 1) * this.gap) / p.hspan);
      const perRow = Math.ceil((m.height - (p.vspan - 1) * this.gap) / p.vspan);
      for (let c = p.col; c < p.col + p.hspan; c++) {
        colWidths[c] = Math.max(colWidths[c], perCol);
        if (p.cell.expandX) colExpand[c] = true;
      }
      for (let r = p.row; r < p.row + p.vspan; r++) {
        rowHeights[r] = Math.max(rowHeights[r], perRow);
        if (p.cell.expandY) rowExpand[r] = true;
      }
    }

    if (this.sameWidthColumns) {
      const maxW = Math.max(0, ...colWidths);
      colWidths.fill(maxW);
    }

    const innerW = Math.max(0, availW - this.padding.left - this.padding.right);
    const totalColW = colWidths.reduce((a, b) => a + b, 0) + Math.max(0, this.columns - 1) * this.gap;
    const extraW = Math.max(0, innerW - totalColW);
    const expandCols = colExpand.filter(Boolean).length;
    if (extraW > 0 && expandCols > 0) {
      const add = Math.floor(extraW / expandCols);
      for (let c = 0; c < this.columns; c++) {
        if (colExpand[c]) colWidths[c] += add;
      }
    }

    const innerH = Math.max(0, availH - this.padding.top - this.padding.bottom);
    const totalRowH = rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rowCount - 1) * this.gap;
    const extraH = Math.max(0, innerH - totalRowH);
    const expandRows = rowExpand.filter(Boolean).length;
    if (extraH > 0 && expandRows > 0) {
      const add = Math.floor(extraH / expandRows);
      for (let r = 0; r < rowCount; r++) {
        if (rowExpand[r]) rowHeights[r] += add;
      }
    }

    return { colWidths, rowHeights, placements };
  }

  override measure(availW: number, availH: number): Size {
    const { colWidths, rowHeights } = this.computeTracks(availW, availH);
    const w = this.padding.left + this.padding.right + colWidths.reduce((a, b) => a + b, 0) + Math.max(0, colWidths.length - 1) * this.gap;
    const h = this.padding.top + this.padding.bottom + rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rowHeights.length - 1) * this.gap;
    return size(Math.max(this.minSize.width, w), Math.max(this.minSize.height, h));
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    const { colWidths, rowHeights, placements } = this.computeTracks(bounds.width, bounds.height);

    const colX: number[] = [];
    let x = bounds.x + this.padding.left;
    for (let c = 0; c < colWidths.length; c++) {
      colX.push(x);
      x += colWidths[c] + this.gap;
    }

    const rowY: number[] = [];
    let y = bounds.y + this.padding.top;
    for (let r = 0; r < rowHeights.length; r++) {
      rowY.push(y);
      y += rowHeights[r] + this.gap;
    }

    for (const p of placements) {
      let w = (p.hspan - 1) * this.gap;
      for (let c = p.col; c < p.col + p.hspan; c++) w += colWidths[c];
      let h = (p.vspan - 1) * this.gap;
      for (let r = p.row; r < p.row + p.vspan; r++) h += rowHeights[r];
      p.cell.widget.layout(rect(colX[p.col], rowY[p.row], w, h));
    }
  }
}
