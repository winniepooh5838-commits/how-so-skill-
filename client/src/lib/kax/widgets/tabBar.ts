import { containsPoint, Rect, rect, Size, size } from '../core/geometry';
import { Painter } from '../core/painter';
import { PointerEventData, Widget } from '../core/widget';

export interface TabItem {
  id: string;
  label: string;
  icon?: string;
  closable?: boolean;
  unsaved?: boolean;
}

export interface TabBarOptions {
  tabs: TabItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  onClose?: (id: string) => void;
}

export class TabBar extends Widget {
  tabs: TabItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  onClose?: (id: string) => void;

  private tabRects: { tab: Rect; close?: Rect }[] = [];
  private hoveredId: string | null = null;

  constructor(opts: TabBarOptions) {
    super();
    this.tabs = opts.tabs;
    this.activeId = opts.activeId;
    this.onSelect = opts.onSelect;
    this.onClose = opts.onClose;
  }

  override measure(availW: number, _availH: number): Size {
    return size(availW, 17);
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    this.tabRects = [];
    let x = bounds.x + 2;
    for (const tab of this.tabs) {
      const isActive = tab.id === this.activeId;
      const topOffset = isActive ? 0 : 1;
      const bottomTrim = isActive ? 0 : 3;
      const labelW = Math.max(80, tab.label.length * 7 + (tab.icon ? 16 : 0) + (tab.closable ? 18 : 12));
      const w = Math.min(116, labelW);
      const tabR = rect(x, bounds.y + topOffset, w, bounds.height - topOffset - bottomTrim);
      const closeR = tab.closable
        ? rect(tabR.x + tabR.width - 14, tabR.y + Math.floor((tabR.height - 9) / 2), 9, 9)
        : undefined;
      this.tabRects.push({ tab: tabR, close: closeR });
      x += w;
    }
  }

  protected override paintSelf(ctx: CanvasRenderingContext2D, painter: Painter): void {
    const t = painter.theme;
    const ase = painter.getAsepriteTheme();
    const by = this.bounds.y + this.bounds.height;

    if (ase) {
      const bottomH = ase.getDim('tabs_bottom_height', 5);
      const topH = Math.max(1, this.bounds.height - bottomH);
      painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, topH, ase.getColor('window_face', t.tabStripBg));
      painter.drawPart('tab_bottom_normal', rect(this.bounds.x, by - bottomH, this.bounds.width, bottomH));

      for (let i = 0; i < this.tabs.length; i++) {
        const tab = this.tabs[i];
        const layout = this.tabRects[i];
        if (!layout) continue;
        const isActive = tab.id === this.activeId;

        const tabTopRect = rect(layout.tab.x, this.bounds.y, layout.tab.width, topH);
        painter.drawPart(isActive ? 'tab_active' : 'tab_normal', tabTopRect);
        if (isActive) {
          painter.drawPart('tab_bottom_active', rect(layout.tab.x, by - bottomH, layout.tab.width, bottomH));
        }

        let textX = layout.tab.x + 6;
        const cy = tabTopRect.y + Math.floor(tabTopRect.height / 2) + 1;
        const labelColor = isActive ? ase.getColor('tab_active_text', '#ffffff') : ase.getColor('tab_normal_text', '#000000');

        if (tab.icon === 'home') {
          const iconId = isActive ? 'tab_home_icon_active' : 'tab_home_icon_normal';
          if (painter.drawSprite(iconId, textX, tabTopRect.y + 3)) {
            textX += 10;
          }
        } else if (tab.icon) {
          painter.drawIcon(tab.icon, textX, cy - 3, labelColor);
          textX += 11;
        }

        painter.drawText(tab.label, textX, cy, {
          color: labelColor,
          baseline: 'middle',
        });

        if (tab.unsaved) {
          painter.drawSprite(isActive ? 'tab_modified_icon_active' : 'tab_modified_icon_normal', layout.tab.x + layout.tab.width - 10, tabTopRect.y + 4);
        } else if (layout.close) {
          painter.drawSprite(isActive ? 'tab_close_icon_active' : 'tab_close_icon_normal', layout.close.x + 2, tabTopRect.y + 4);
        }
      }
      return;
    }

    painter.fillRect(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height, t.tabStripBg);
    // Exact extracted 4px tab-strip-to-toolbar transition, broken by active tab
    painter.fillRect(this.bounds.x, by - 4, this.bounds.width, 1, '#dbd9d1');
    painter.fillRect(this.bounds.x, by - 3, this.bounds.width, 1, '#000000');
    painter.fillRect(this.bounds.x, by - 2, this.bounds.width, 1, '#cfd9e0');
    painter.fillRect(this.bounds.x, by - 1, this.bounds.width, 1, '#b8cad4');

    for (let i = 0; i < this.tabs.length; i++) {
      const tab = this.tabs[i];
      const layout = this.tabRects[i];
      if (!layout) continue;

      const isActive = tab.id === this.activeId;
      const isHovered = tab.id === this.hoveredId;
      painter.drawBevelBox(
        isActive
          ? rect(layout.tab.x, layout.tab.y, layout.tab.width, layout.tab.height - 2)
          : layout.tab,
        isActive ? 'activeTab' : 'inactiveTab',
        isActive ? t.activeTabBg : isHovered ? t.surfaceHover : t.inactiveTabBg
      );
      if (isActive) {
        // Connect active tab interior seamlessly and round the bottom-left/bottom-right corner joins
        const lx = layout.tab.x;
        const rx = layout.tab.x + layout.tab.width - 1;
        painter.fillRect(lx + 2, by - 2, layout.tab.width - 4, 2, t.activeTabBg);
        // Rounded bottom-left corner
        painter.fillRect(lx, by - 3, 1, 1, '#000000');
        painter.fillRect(lx + 1, by - 3, 1, 1, '#cfd9e0');
        painter.fillRect(lx, by - 2, 1, 1, '#cfd9e0');
        painter.fillRect(lx + 1, by - 2, 1, 1, '#b8cad4');
        // Rounded bottom-right corner
        painter.fillRect(rx, by - 3, 1, 1, '#000000');
        painter.fillRect(rx - 1, by - 3, 1, 1, '#cfd9e0');
        painter.fillRect(rx, by - 2, 1, 1, '#cfd9e0');
        painter.fillRect(rx - 1, by - 2, 1, 1, '#b8cad4');
      }

      let textX = layout.tab.x + 6;
      const cy = layout.tab.y + Math.floor(layout.tab.height / 2) + 1;
      const labelColor = isActive ? t.activeTabText : t.textPrimary;
      if (tab.icon) {
        painter.drawIcon(tab.icon, textX, cy - 3, labelColor);
        textX += 12;
      }

      painter.drawText(tab.label, textX, cy, {
        color: labelColor,
        baseline: 'middle',
        shadowColor: isActive ? '#485c6e' : undefined,
      });

      if (tab.unsaved) {
        ctx.fillStyle = labelColor;
        ctx.beginPath();
        ctx.arc(layout.tab.x + layout.tab.width - 10, cy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (layout.close) {
        painter.drawIcon('close', layout.close.x + 1, layout.close.y + 1, labelColor);
      }
    }
  }

  override onPointerMove(e: PointerEventData): boolean {
    let nextHover: string | null = null;
    for (let i = 0; i < this.tabs.length; i++) {
      if (containsPoint(this.tabRects[i].tab, e.x, e.y)) {
        nextHover = this.tabs[i].id;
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
    for (let i = 0; i < this.tabs.length; i++) {
      const layout = this.tabRects[i];
      const tab = this.tabs[i];
      if (layout.close && containsPoint(layout.close, e.x, e.y)) {
        this.onClose?.(tab.id);
        return true;
      }
      if (containsPoint(layout.tab, e.x, e.y)) {
        if (this.activeId !== tab.id) {
          this.activeId = tab.id;
          this.layout(this.bounds);
          this.onSelect?.(tab.id);
          this.markDirty();
        }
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
