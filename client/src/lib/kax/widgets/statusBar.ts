import { Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { Widget } from '../core/widget';

export interface StatusBarOptions {
  leftText?: string;
  rightText?: string;
}

export class StatusBar extends Widget {
  leftText: string;
  rightText: string;

  constructor(opts: StatusBarOptions = {}) {
    super();
    this.leftText = opts.leftText ?? '';
    this.rightText = opts.rightText ?? '';
  }

  override measure(availW: number, _availH: number): Size {
    return size(availW, 18);
  }

  protected override paintSelf(_ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    const bg = ase ? ase.getColor('status_bar_face', '#7d929e') : t.menuBarBg;
    const fg = ase ? ase.getColor('status_bar_text', t.textPrimary) : t.textPrimary;
    painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, bg);
    if (painter.isModern()) {
      painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, 1, 'rgba(0,0,0,0.14)');
    } else if (!ase) {
      painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, 1, t.borderDark);
      painter.fillRect(this.bounds.x, this.bounds.y + 1, this.bounds.width, 1, t.bevelLight);
    }

    const cy = this.bounds.y + Math.floor(this.bounds.height / 2) + 1;
    if (this.leftText) {
      painter.drawText(this.leftText, this.bounds.x + 6, cy, {
        color: fg,
        baseline: 'middle',
      });
    }
    if (this.rightText) {
      painter.drawText(this.rightText, this.bounds.x + this.bounds.width - 8, cy, {
        color: fg,
        align: 'right',
        baseline: 'middle',
      });
    }
  }
}
