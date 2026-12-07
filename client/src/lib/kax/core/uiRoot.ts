import { rect } from './geometry';
import { InputManager } from './input';
import { Painter } from './painter';
import { BitmapFont } from './pixelFont';
import { UISkin } from './skin';
import { RETRO_THEME, Theme } from './theme';
import { KeyEventData, PointerEventData, Widget } from './widget';
import { OverlayLayer } from '../layout/overlay';

export class UIRoot {
  readonly painter: Painter;
  readonly overlay = new OverlayLayer();
  readonly input: InputManager;

  private ctx: CanvasRenderingContext2D;
  private rootWidget: Widget | null = null;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private uiScale = 1;
  private rafId: number | null = null;
  private needsLayout = true;
  private needsPaint = true;
  private continuous = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    public theme: Theme = RETRO_THEME,
    uiScale = 1
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = ctx;
    this.uiScale = Math.max(1, Math.floor(uiScale));
    this.painter = new Painter(ctx, theme);
    this.overlay.setDirtyListener(() => this.requestRender());

    this.input = new InputManager((x, y) => this.hitTest(x, y));
    this.bindEvents();
    this.resize();
  }

  setTheme(theme: Theme): void {
    this.theme = theme;
    this.painter.setTheme(theme);
    this.requestLayout();
  }

  setUiScale(scale: number): void {
    const next = Math.max(1, Math.floor(scale));
    if (next !== this.uiScale) {
      this.uiScale = next;
      this.resize();
    }
  }

  setSkin(skin: UISkin): void {
    this.painter.setSkin(skin);
    this.requestRender();
  }

  setBitmapFont(font: BitmapFont | null): void {
    this.painter.setBitmapFont(font);
    this.requestLayout();
  }

  setRoot(widget: Widget): void {
    this.rootWidget = widget;
    widget.setDirtyListener(() => this.requestRender());
    this.needsLayout = true;
    this.requestRender();
  }

  setContinuous(continuous: boolean): void {
    this.continuous = continuous;
    if (continuous) this.requestRender();
  }

  requestRender(): void {
    this.needsPaint = true;
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(() => this.frame());
    }
  }

  requestLayout(): void {
    this.needsLayout = true;
    this.requestRender();
  }

  resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.dpr = Math.max(1, Math.floor(window.devicePixelRatio || 1));
    this.width = Math.max(1, Math.floor(w / this.uiScale));
    this.height = Math.max(1, Math.floor(h / this.uiScale));

    this.canvas.width = Math.max(1, Math.floor(w)) * this.dpr;
    this.canvas.height = Math.max(1, Math.floor(h)) * this.dpr;
    this.canvas.style.width = `${Math.floor(w)}px`;
    this.canvas.style.height = `${Math.floor(h)}px`;
    this.ctx.imageSmoothingEnabled = false;

    this.needsLayout = true;
    this.requestRender();
  }

  hitTest(x: number, y: number): Widget | null {
    const overlayHit = this.overlay.hitTest(x, y);
    if (overlayHit) return overlayHit;
    return this.rootWidget?.hitTest(x, y) ?? null;
  }

  private frame(): void {
    this.rafId = null;

    if (this.needsLayout) {
      const bounds = rect(0, 0, this.width, this.height);
      this.rootWidget?.layout(bounds);
      this.overlay.layout(bounds);
      this.needsLayout = false;
      this.needsPaint = true;
    }

    if (this.needsPaint || this.continuous) {
      const totalScale = this.dpr * this.uiScale;
      this.ctx.save();
      this.ctx.setTransform(totalScale, 0, 0, totalScale, 0, 0);
      this.ctx.imageSmoothingEnabled = false;

      this.painter.fillRect(0, 0, this.width, this.height, this.theme.surfaceBase);
      this.rootWidget?.paint(this.ctx, this.painter);
      this.overlay.paint(this.ctx, this.painter);

      this.ctx.restore();
      this.needsPaint = false;
    }

    if (this.continuous) {
      this.rafId = requestAnimationFrame(() => this.frame());
    }
  }

  private toPointerData(e: PointerEvent | WheelEvent): PointerEventData {
    const bounds = this.canvas.getBoundingClientRect();
    return {
      x: Math.floor((e.clientX - bounds.left) / this.uiScale),
      y: Math.floor((e.clientY - bounds.top) / this.uiScale),
      button: e.button,
      buttons: e.buttons,
      shiftKey: e.shiftKey,
      ctrlKey: e.ctrlKey,
      altKey: e.altKey,
      deltaY: 'deltaY' in e ? e.deltaY : undefined,
    };
  }

  private bindEvents(): void {
    this.canvas.addEventListener('pointermove', (e) => {
      this.input.handlePointerMove(this.toPointerData(e));
    });
    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.input.handlePointerDown(this.toPointerData(e));
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
      this.input.handlePointerUp(this.toPointerData(e));
    });
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.input.handleWheel(this.toPointerData(e));
      },
      { passive: false }
    );
    window.addEventListener('keydown', (e) => {
      const data: KeyEventData = {
        key: e.key,
        code: e.code,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
      };
      if (e.key === 'Escape' && this.overlay.hasOverlays()) {
        this.overlay.dismissAll();
        return;
      }
      this.input.handleKeyDown(data);
    });

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    } else {
      window.addEventListener('resize', () => this.resize());
    }
  }

  destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
  }
}
