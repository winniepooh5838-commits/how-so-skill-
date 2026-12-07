import { AsepriteTheme } from './asepriteTheme';
import { Rect } from './geometry';
import { AsepriteSpriteFont, BitmapFont, drawPixelText, measurePixelText } from './pixelFont';
import { createAsepriteSkin, drawNineSlice, UISkin } from './skin';
import { Theme } from './theme';

export type BevelVariant = 'raised' | 'sunken' | 'pressed' | 'flat' | 'activeTab' | 'inactiveTab';

const PIXEL_ICONS: Record<string, string[]> = {
  close: [
    '.......',
    '.#...#.',
    '..#.#..',
    '...#...',
    '..#.#..',
    '.#...#.',
    '.......',
  ],
  chevronDown: [
    '.......',
    '.......',
    '.#####.',
    '..###..',
    '...#...',
    '.......',
    '.......',
  ],
  chevronLeft: [
    '.......',
    '...#...',
    '..##...',
    '.###...',
    '..##...',
    '...#...',
    '.......',
  ],
  chevronRight: [
    '.......',
    '..#....',
    '..##...',
    '..###..',
    '..##...',
    '..#....',
    '.......',
  ],
  check: [
    '.......',
    '.....#.',
    '....##.',
    '.#.##..',
    '.###...',
    '..#....',
    '.......',
  ],
  home: [
    '...#...',
    '..###..',
    '.#####.',
    '#######',
    '.#...#.',
    '.#.#.#.',
    '.#####.',
  ],
  sprite: [
    '.#####.',
    '#.....#',
    '#.###.#',
    '#.#.#.#',
    '#.###.#',
    '#.....#',
    '.#####.',
  ],
  lock: [
    '..###..',
    '.#...#.',
    '.#...#.',
    '#######',
    '###.###',
    '###.###',
    '#######',
  ],
  grid: [
    '#######',
    '#.#.#.#',
    '#######',
    '#.#.#.#',
    '#######',
    '#.#.#.#',
    '#######',
  ],
  eye: [
    '.......',
    '..###..',
    '.#.#.#.',
    '#.#.#.#',
    '.#.#.#.',
    '..###..',
    '.......',
  ],
  pencil: [
    '.....#.',
    '....###',
    '...###.',
    '..###..',
    '.###...',
    '.##....',
    '#......',
  ],
  eraser: [
    '...###.',
    '..####.',
    '.####..',
    '####...',
    '##.#...',
    '####...',
    '.......',
  ],
  eyedropper: [
    '....##.',
    '...###.',
    '....#..',
    '..##...',
    '.##....',
    '##.....',
    '#......',
  ],
  zoom: [
    '.####..',
    '#....#.',
    '#....#.',
    '.####..',
    '....##.',
    '.....##',
    '......#',
  ],
  move: [
    '...#...',
    '..###..',
    '.#.#.#.',
    '#######',
    '.#.#.#.',
    '..###..',
    '...#...',
  ],
  line: [
    '......#',
    '.....#.',
    '....#..',
    '...#...',
    '..#....',
    '.#.....',
    '#......',
  ],
  rect: [
    '#######',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#.....#',
    '#######',
  ],
  bucket: [
    '..##...',
    '.#..#..',
    '#####..',
    '.####.#',
    '..###.#',
    '...#...',
    '.......',
  ],
  spray: [
    '#.#..#.',
    '.#.##..',
    '..###..',
    '.#####.',
    '.#####.',
    '.#####.',
    '.......',
  ],
  text: [
    '#######',
    '#..#..#',
    '...#...',
    '...#...',
    '...#...',
    '...#...',
    '..###..',
  ],
  select: [
    '##.##.#',
    '#......',
    '#.....#',
    '.......',
    '#.....#',
    '......#',
    '##.##.#',
  ],
  cube: [
    '..###..',
    '.#...#.',
    '#######',
    '#..#..#',
    '#..#..#',
    '.#.#.#.',
    '..###..',
  ],
  expand: [
    '###.###',
    '#.....#',
    '.......',
    '.......',
    '.......',
    '#.....#',
    '###.###',
  ],
  touchpad: [
    '#######',
    '#.....#',
    '#.....#',
    '#######',
    '#..#..#',
    '#..#..#',
    '#######',
  ],
};

export interface TextOptions {
  color?: string;
  align?: 'left' | 'center' | 'right';
  baseline?: 'top' | 'middle';
  fontSize?: number;
  bold?: boolean;
  shadowColor?: string;
}

const ASEPRITE_ICON_MAP: Record<string, string> = {
  select: 'tool_rectangular_marquee',
  pencil: 'tool_pencil',
  eraser: 'tool_eraser',
  eyedropper: 'tool_eyedropper',
  zoom: 'tool_zoom',
  move: 'tool_move',
  line: 'tool_line',
  rect: 'tool_rectangle',
  bucket: 'tool_paint_bucket',
  spray: 'tool_spray',
  text: 'tool_text',
  grid: 'icon_grid',
  chevronDown: 'icon_arrow_down',
  close: 'icon_close',
};

export class Painter {
  private skin: UISkin | null = null;
  private bitmapFont: BitmapFont | AsepriteSpriteFont | null = null;
  private asepriteTheme: AsepriteTheme | null = null;

  constructor(
    public readonly ctx: CanvasRenderingContext2D,
    public theme: Theme
  ) {
    if (typeof document !== 'undefined') {
      this.skin = createAsepriteSkin();
    }
  }

  setTheme(theme: Theme): void {
    this.theme = theme;
  }

  isModern(): boolean {
    return this.theme.styleMode === 'modern';
  }

  isCleanRounded(): boolean {
    return Boolean(this.theme.cleanRounded);
  }

  setSkin(skin: UISkin): void {
    this.skin = skin;
  }

  setBitmapFont(font: BitmapFont | AsepriteSpriteFont | null): void {
    this.bitmapFont = font;
  }

  setAsepriteTheme(theme: AsepriteTheme | null): void {
    this.asepriteTheme = theme;
  }

  getAsepriteTheme(): AsepriteTheme | null {
    return this.asepriteTheme;
  }

  drawPart(partId: string, r: Rect): boolean {
    if (this.isModern()) {
      return this.drawModernPart(partId, r);
    }
    if (this.isCleanRounded()) {
      return this.drawCleanRoundedPart(partId, r);
    }
    return this.asepriteTheme ? this.asepriteTheme.drawPart(this.ctx, partId, r) : false;
  }

  private drawCleanRoundedPart(partId: string, r: Rect): boolean {
    const t = this.theme;
    switch (partId) {
      case 'menu':
        this.drawModernBox(r, { fill: t.menuBarBg, radius: 6, shadow: true });
        return true;
      case 'window':
        this.drawModernBox(r, { fill: t.menuBarBg, radius: 6, shadow: true });
        this.drawModernBox({ x: r.x, y: r.y, width: r.width, height: 16 }, {
          fill: t.panelHeaderBg,
          radius: [6, 6, 0, 0],
        });
        return true;
      case 'tooltip':
        this.drawModernBox(r, { fill: '#ffff7d', radius: 4, shadow: true });
        return true;
      case 'button_normal':
      case 'toolbutton_normal':
        this.drawModernBox(r, { fill: t.surfaceBase, radius: 4 });
        return true;
      case 'buttonset_item_normal':
        this.drawModernBox(r, { fill: t.surfaceBase, radius: 3 });
        return true;
      case 'button_hot':
      case 'buttonset_item_hot':
      case 'toolbutton_hot':
        this.drawModernBox(r, { fill: t.surfaceHover, radius: partId === 'buttonset_item_hot' ? 3 : 4 });
        return true;
      case 'button_selected':
      case 'buttonset_item_pushed':
      case 'buttonset_item_active':
      case 'toolbutton_pushed':
        this.drawModernBox(r, { fill: t.surfaceSunken, radius: partId.startsWith('buttonset_') ? 3 : 4 });
        return true;
      case 'sunken_normal':
      case 'sunken_focused':
        this.drawModernBox(r, { fill: '#ffffff', radius: 4 });
        return true;
      case 'sunken2_normal':
      case 'sunken2_focused':
        this.drawModernBox(r, { fill: '#ffffff', radius: [4, 0, 0, 4] });
        return true;
      case 'tab_normal':
        this.drawModernBox(r, { fill: t.inactiveTabBg, radius: [5, 5, 0, 0] });
        return true;
      case 'tab_active':
        this.drawModernBox(
          { x: r.x, y: r.y, width: r.width, height: r.height + 1 },
          { fill: t.activeTabBg, radius: [5, 5, 0, 0] }
        );
        return true;
      case 'tab_bottom_normal':
      case 'tab_bottom_active':
        this.fillRect(r.x, r.y, r.width, r.height, t.activeTabBg);
        return true;
      case 'editor_normal':
      case 'editor_selected':
      case 'colorbar_0':
        return true;
      case 'colorbar_selection':
      case 'colorbar_selection_hot':
        this.drawModernBox(r, { fill: 'transparent', border: '#ffffff', radius: 2 });
        return true;
      case 'scrollbar_bg':
      case 'mini_scrollbar_bg':
        this.drawModernBox(r, { fill: 'rgba(0,0,0,0.16)', radius: 3 });
        return true;
      case 'scrollbar_thumb':
      case 'mini_scrollbar_thumb':
        this.drawModernBox(r, { fill: t.surfaceBase, radius: 3 });
        return true;
      case 'slider_empty':
      case 'slider_empty_focused':
        this.drawModernBox(r, { fill: '#ffffff', radius: 4 });
        return true;
      case 'slider_full':
      case 'slider_full_focused':
        this.drawModernBox(r, { fill: t.activeTabBg, radius: 4 });
        return true;
      case 'separator_horz':
        this.fillRect(r.x, r.y + 2, r.width, 1, 'rgba(0,0,0,0.12)');
        return true;
      case 'separator_vert':
        this.fillRect(r.x + 2, r.y, 1, r.height, 'rgba(0,0,0,0.12)');
        return true;
      default:
        return this.asepriteTheme ? this.asepriteTheme.drawPart(this.ctx, partId, r) : false;
    }
  }

  drawSprite(partId: string, x: number, y: number): boolean {
    return this.asepriteTheme ? this.asepriteTheme.drawSprite(this.ctx, partId, x, y) : false;
  }

  private drawModernBox(
    r: Rect,
    opts: {
      fill: string | [string, string];
      border?: string;
      topSheen?: string;
      radius?: number | [number, number, number, number];
      shadow?: boolean;
    }
  ): void {
    const x = Math.floor(r.x);
    const y = Math.floor(r.y);
    const w = Math.floor(r.width);
    const h = Math.floor(r.height);
    if (w < 2 || h < 2) return;

    const ctx = this.ctx;
    const rad = opts.radius ?? 4;
    ctx.save();
    if (opts.shadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 3;
    }

    ctx.beginPath();
    ctx.roundRect(x, y, w, h, rad);
    if (Array.isArray(opts.fill)) {
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, opts.fill[0]);
      g.addColorStop(1, opts.fill[1]);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = opts.fill;
    }
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    if (opts.topSheen && w > 4 && h > 4) {
      ctx.fillStyle = opts.topSheen;
      ctx.fillRect(x + 2, y + 1, w - 4, 1);
    }

    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1), rad);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawModernPart(partId: string, r: Rect): boolean {
    const t = this.theme;
    switch (partId) {
      case 'menu':
        this.drawModernBox(r, { fill: '#ebe7df', border: 'rgba(0,0,0,0.12)', radius: 8, shadow: true });
        return true;
      case 'window':
        this.drawModernBox(r, { fill: '#ebe7df', border: 'rgba(0,0,0,0.12)', radius: 10, shadow: true });
        this.drawModernBox({ x: r.x + 1, y: r.y + 1, width: Math.max(0, r.width - 2), height: 18 }, {
          fill: t.panelHeaderBg,
          radius: [9, 9, 0, 0],
        });
        return true;
      case 'tooltip':
        this.drawModernBox(r, { fill: '#1a1c1e', border: 'rgba(255,255,255,0.12)', radius: 6, shadow: true });
        return true;
      case 'button_normal':
      case 'buttonset_item_normal':
      case 'toolbutton_normal':
        this.drawModernBox(r, { fill: '#ebe7df', border: 'rgba(0,0,0,0.10)', radius: 6 });
        return true;
      case 'button_hot':
      case 'buttonset_item_hot':
      case 'toolbutton_hot':
        this.drawModernBox(r, { fill: '#cfd9e0', border: 'rgba(0,0,0,0.16)', radius: 6 });
        return true;
      case 'button_selected':
      case 'buttonset_item_pushed':
      case 'buttonset_item_active':
        this.drawModernBox(r, { fill: t.activeTabBg, border: 'rgba(0,0,0,0.12)', radius: 6 });
        return true;
      case 'toolbutton_pushed':
        this.drawModernBox(r, { fill: '#1a1c1e', radius: 6 });
        return true;
      case 'sunken_normal':
      case 'sunken2_normal':
        this.drawModernBox(r, {
          fill: '#ffffff',
          border: 'rgba(0,0,0,0.12)',
          radius: partId === 'sunken2_normal' ? [6, 0, 0, 6] : 6,
        });
        return true;
      case 'sunken_focused':
      case 'sunken2_focused':
        this.drawModernBox(r, {
          fill: '#ffffff',
          border: t.activeTabBg,
          radius: partId === 'sunken2_focused' ? [6, 0, 0, 6] : 6,
        });
        return true;
      case 'tab_normal':
        this.drawModernBox({ x: r.x, y: r.y + 2, width: r.width, height: Math.max(2, r.height - 2) }, {
          fill: 'transparent',
          radius: 6,
        });
        return true;
      case 'tab_active':
        this.drawModernBox({ x: r.x, y: r.y + 1, width: r.width, height: Math.max(2, r.height - 1) }, {
          fill: t.activeTabBg,
          radius: 6,
        });
        return true;
      case 'tab_bottom_normal':
      case 'tab_bottom_active':
        this.fillRect(r.x, r.y, r.width, r.height, t.menuBarBg);
        this.fillRect(r.x, r.y + r.height - 1, r.width, 1, 'rgba(0,0,0,0.08)');
        return true;
      case 'editor_normal':
      case 'editor_selected':
        this.drawModernBox(r, { fill: 'transparent', border: partId === 'editor_selected' ? t.activeTabBg : 'rgba(0,0,0,0.12)', radius: 8 });
        return true;
      case 'colorbar_0':
        this.drawModernBox(r, { fill: 'transparent', border: 'rgba(0,0,0,0.10)', radius: 8 });
        return true;
      case 'colorbar_selection':
      case 'colorbar_selection_hot':
        this.drawModernBox(r, { fill: 'transparent', border: '#ffffff', radius: 3 });
        return true;
      case 'scrollbar_bg':
      case 'mini_scrollbar_bg':
        this.drawModernBox(r, { fill: 'rgba(0,0,0,0.06)', radius: 4 });
        return true;
      case 'scrollbar_thumb':
      case 'mini_scrollbar_thumb':
        this.drawModernBox(r, { fill: 'rgba(0,0,0,0.22)', radius: 4 });
        return true;
      case 'slider_empty':
      case 'slider_empty_focused':
        this.drawModernBox(r, { fill: '#ffffff', border: 'rgba(0,0,0,0.12)', radius: 6 });
        return true;
      case 'slider_full':
      case 'slider_full_focused':
        this.drawModernBox(r, { fill: t.activeTabBg, radius: 6 });
        return true;
      case 'separator_horz':
        this.fillRect(r.x, r.y + 2, r.width, 1, 'rgba(0,0,0,0.10)');
        return true;
      case 'separator_vert':
        this.fillRect(r.x + 2, r.y, 1, r.height, 'rgba(0,0,0,0.10)');
        return true;
      default:
        return this.asepriteTheme ? this.asepriteTheme.drawPart(this.ctx, partId, r) : false;
    }
  }

  fillRect(x: number, y: number, w: number, h: number, color: string): void {
    if (w <= 0 || h <= 0) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  }

  strokeRect1px(x: number, y: number, w: number, h: number, color: string): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iw = Math.floor(w);
    const ih = Math.floor(h);
    if (iw <= 0 || ih <= 0) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(ix, iy, iw, 1);
    this.ctx.fillRect(ix, iy + ih - 1, iw, 1);
    this.ctx.fillRect(ix, iy, 1, ih);
    this.ctx.fillRect(ix + iw - 1, iy, 1, ih);
  }

  /** Draws a panel with a 1px white outer highlight (top/left) and 1px dark inner border (or outline-free rounded panel). */
  drawFramedPanel(r: Rect, fill: string): void {
    if (this.isModern()) {
      this.drawModernBox(r, { fill, border: 'rgba(0,0,0,0.10)', radius: 8 });
      return;
    }
    if (this.isCleanRounded()) {
      this.drawModernBox(r, { fill, radius: 6 });
      return;
    }
    const x = Math.floor(r.x);
    const y = Math.floor(r.y);
    const w = Math.floor(r.width);
    const h = Math.floor(r.height);
    if (w < 4 || h < 4) return;
    this.fillRect(x, y, w, h, fill);
    this.fillRect(x, y, w - 1, 1, '#ffffff');
    this.fillRect(x, y, 1, h - 1, '#ffffff');
    this.strokeRect1px(x + 1, y + 1, w - 2, h - 2, this.theme.borderDark);
  }

  drawBevelBox(r: Rect, variant: BevelVariant, customFill?: string): void {
    if (this.isCleanRounded() && !this.isModern()) {
      const t = this.theme;
      if (variant === 'activeTab') {
        this.drawModernBox(r, { fill: customFill ?? t.activeTabBg, radius: [5, 5, 0, 0] });
        return;
      }
      if (variant === 'inactiveTab') {
        this.drawModernBox(r, { fill: customFill ?? t.inactiveTabBg, radius: [5, 5, 0, 0] });
        return;
      }
      const fill =
        customFill ??
        (variant === 'pressed'
          ? t.surfaceSunken
          : variant === 'sunken'
            ? t.surfaceSunken
            : t.surfaceRaised);
      this.drawModernBox(r, { fill, radius: 4 });
      return;
    }
    if (this.isModern()) {
      const t = this.theme;
      if (variant === 'activeTab') {
        this.drawModernPart('tab_active', r);
        return;
      }
      if (variant === 'inactiveTab') {
        this.drawModernPart('tab_normal', r);
        return;
      }
      if (variant === 'sunken' && customFill === '#ffffff') {
        this.drawModernPart('sunken_normal', r);
        return;
      }
      if (variant === 'sunken') {
        this.drawModernBox(r, { fill: customFill ?? t.surfaceSunken, border: 'rgba(0,0,0,0.26)', radius: 4 });
        return;
      }
      if (variant === 'pressed') {
        this.drawModernPart('button_selected', r);
        return;
      }
      if (variant === 'raised') {
        if (customFill === t.surfaceHover) {
          this.drawModernPart('button_hot', r);
        } else if (customFill && customFill !== t.surfaceRaised) {
          this.drawModernBox(r, { fill: customFill, border: 'rgba(0,0,0,0.24)', topSheen: 'rgba(255,255,255,0.4)', radius: 4 });
        } else {
          this.drawModernPart('button_normal', r);
        }
        return;
      }
      this.fillRect(r.x, r.y, r.width, r.height, customFill ?? t.surfaceBase);
      return;
    }
    const x = Math.floor(r.x);
    const y = Math.floor(r.y);
    const w = Math.floor(r.width);
    const h = Math.floor(r.height);
    if (w < 2 || h < 2) return;

    const t = this.theme;

    if (this.skin && !customFill) {
      if (variant === 'activeTab') {
        drawNineSlice(this.ctx, this.skin.activeTab, r);
        return;
      }
      if (variant === 'inactiveTab') {
        this.drawCrispInactiveTab(x, y, w, h, t.inactiveTabBg);
        return;
      }
      if (variant === 'raised') {
        drawNineSlice(this.ctx, this.skin.buttonNormal, r);
        return;
      }
      if (variant === 'pressed') {
        drawNineSlice(this.ctx, this.skin.buttonPressed, r);
        return;
      }
    }

    if (this.skin && customFill) {
      if (variant === 'activeTab' && customFill === t.activeTabBg) {
        drawNineSlice(this.ctx, this.skin.activeTab, r);
        return;
      }
      if (variant === 'inactiveTab' && customFill === t.inactiveTabBg) {
        this.drawCrispInactiveTab(x, y, w, h, t.inactiveTabBg);
        return;
      }
      if (variant === 'sunken' && customFill === '#ffffff') {
        drawNineSlice(this.ctx, this.skin.inputBox, r);
        return;
      }
      if (variant === 'raised' && customFill === t.surfaceHover) {
        drawNineSlice(this.ctx, this.skin.buttonHover, r);
        return;
      }
      if (variant === 'raised' && customFill === t.surfaceRaised) {
        drawNineSlice(this.ctx, this.skin.buttonNormal, r);
        return;
      }
      if (variant === 'sunken' && customFill === t.surfaceSunken) {
        drawNineSlice(this.ctx, this.skin.buttonPressed, r);
        return;
      }
      if (variant === 'raised' && customFill === t.menuBarBg) {
        drawNineSlice(this.ctx, this.skin.panelBeige, r);
        return;
      }
      if (variant === 'sunken' && customFill === t.viewportBg) {
        drawNineSlice(this.ctx, this.skin.panelPlum, r);
        return;
      }
    }

    if (variant === 'activeTab') {
      const fill = customFill ?? t.activeTabBg;
      // 2px rounded pixel-art active tab (steel-blue) with light top/left highlight & open bottom
      this.fillRect(x + 2, y + 1, w - 4, h - 1, fill);
      this.fillRect(x + 1, y + 2, w - 2, h - 2, fill);
      // Outer dark border
      this.fillRect(x + 2, y, w - 4, 1, t.borderDark);
      this.fillRect(x + 1, y + 1, 1, 1, t.borderDark);
      this.fillRect(x + w - 2, y + 1, 1, 1, t.borderDark);
      this.fillRect(x, y + 2, 1, h - 2, t.borderDark);
      this.fillRect(x + w - 1, y + 2, 1, h - 2, t.borderDark);
      // Inner top & left highlight
      this.fillRect(x + 2, y + 1, w - 4, 1, t.activeTabLight);
      this.fillRect(x + 1, y + 2, 1, h - 2, t.activeTabLight);
      return;
    }

    if (variant === 'inactiveTab') {
      const fill = customFill ?? t.inactiveTabBg;
      // 2px rounded inactive tab with closed bottom
      this.fillRect(x + 2, y + 1, w - 4, h - 2, fill);
      this.fillRect(x + 1, y + 2, w - 2, h - 3, fill);
      // Outer dark border
      this.fillRect(x + 2, y, w - 4, 1, t.borderDark);
      this.fillRect(x + 1, y + 1, 1, 1, t.borderDark);
      this.fillRect(x + w - 2, y + 1, 1, 1, t.borderDark);
      this.fillRect(x, y + 2, 1, h - 2, t.borderDark);
      this.fillRect(x + w - 1, y + 2, 1, h - 2, t.borderDark);
      // Inner top/left highlight
      this.fillRect(x + 2, y + 1, w - 4, 1, t.bevelLight);
      this.fillRect(x + 1, y + 2, 1, h - 3, t.bevelLight);
      return;
    }

    const defaultFill =
      variant === 'sunken' || variant === 'pressed'
        ? t.surfaceSunken
        : variant === 'raised'
          ? t.surfaceRaised
          : t.surfaceBase;

    this.fillRect(x, y, w, h, customFill ?? defaultFill);
    this.strokeRect1px(x, y, w, h, t.borderDark);

    if (w < 4 || h < 4 || variant === 'flat') return;

    const topLeft = variant === 'raised' ? t.bevelLight : t.bevelShadow;
    const bottomRight = variant === 'raised' ? t.bevelShadow : t.bevelLight;

    // Inner 1px bevel
    this.fillRect(x + 1, y + 1, w - 2, 1, topLeft);
    this.fillRect(x + 1, y + 1, 1, h - 2, topLeft);
    this.fillRect(x + 1, y + h - 2, w - 2, 1, bottomRight);
    this.fillRect(x + w - 2, y + 1, 1, h - 2, bottomRight);
  }

  private drawCrispInactiveTab(x: number, y: number, w: number, h: number, fill: string): void {
    // 2px rounded corner, 1px #000000 outline, uniform 1px #ffffff inner rim on top & sides
    this.fillRect(x + 2, y + 1, w - 4, h - 1, fill);
    this.fillRect(x + 1, y + 2, w - 2, h - 2, fill);
    // 1px #000000 outer border
    this.fillRect(x + 2, y, w - 4, 1, '#000000');
    this.fillRect(x + 1, y + 1, 1, 1, '#000000');
    this.fillRect(x + w - 2, y + 1, 1, 1, '#000000');
    this.fillRect(x, y + 2, 1, h - 2, '#000000');
    this.fillRect(x + w - 1, y + 2, 1, h - 2, '#000000');
    // Uniform 1.5px #ffffff inner rim on top & both sides
    this.ctx.fillStyle = '#ffffff';
    this.ctx.fillRect(x + 2, y + 1, w - 4, 1.5);
    this.ctx.fillRect(x + 1, y + 2, 1.5, h - 2);
    this.ctx.fillRect(x + w - 2.5, y + 2, 1.5, h - 2);
  }

  measureText(text: string, fontSize = this.theme.fontSize, bold = false): number {
    if (this.isModern()) {
      this.ctx.font = `${bold ? '600 ' : ''}${fontSize}px ${this.theme.fontFamily}`;
      return this.ctx.measureText(text).width;
    }
    if (this.bitmapFont) return this.bitmapFont.measure(text, 1);
    return measurePixelText(text, 1);
  }

  drawText(text: string, x: number, y: number, opts: TextOptions = {}): void {
    const color = opts.color ?? this.theme.textPrimary;
    if (this.isModern()) {
      const ctx = this.ctx;
      const fontSize = opts.fontSize ?? this.theme.fontSize;
      ctx.save();
      ctx.font = `${opts.bold ? '600 ' : '500 '}${fontSize}px ${this.theme.fontFamily}`;
      ctx.textAlign = opts.align ?? 'left';
      ctx.textBaseline = opts.baseline ?? 'top';
      ctx.fillStyle = color;
      ctx.fillText(text, Math.round(x), Math.round(y));
      ctx.restore();
      return;
    }
    if (this.bitmapFont) {
      this.bitmapFont.draw(this.ctx, text, x, y, color, {
        align: opts.align,
        baseline: opts.baseline,
        scale: 1,
        shadowColor: opts.shadowColor,
      });
      return;
    }
    drawPixelText(this.ctx, text, x, y, color, {
      align: opts.align,
      baseline: opts.baseline,
      scale: 1,
      shadowColor: opts.shadowColor,
    });
  }

  getIconSize(name: string): { w: number; h: number } {
    const partId = ASEPRITE_ICON_MAP[name] ?? name;
    const part = this.asepriteTheme?.getPart(partId);
    if (part && part.kind === 'sprite') return { w: part.w, h: part.h };
    return { w: 7, h: 7 };
  }

  drawIcon(name: string, x: number, y: number, color = this.theme.textPrimary, scale = 1): void {
    if (this.asepriteTheme && scale === 1) {
      const partId = ASEPRITE_ICON_MAP[name] ?? name;
      if (this.asepriteTheme.drawSprite(this.ctx, partId, x, y)) {
        return;
      }
    }
    const bitmap = PIXEL_ICONS[name];
    if (!bitmap) return;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    this.ctx.fillStyle = color;
    for (let row = 0; row < bitmap.length; row++) {
      const line = bitmap[row];
      for (let col = 0; col < line.length; col++) {
        if (line[col] === '#') {
          this.ctx.fillRect(ix + col * scale, iy + row * scale, scale, scale);
        }
      }
    }
  }
}
