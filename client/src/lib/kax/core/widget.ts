import { containsPoint, Insets, Rect, rect, Size, size, ZERO_INSETS } from './geometry';
import { Painter } from './painter';

export interface PointerEventData {
  x: number;
  y: number;
  button: number;
  buttons: number;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  deltaY?: number;
}

export interface KeyEventData {
  key: string;
  code: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
}

export abstract class Widget {
  id?: string;
  parent: Widget | null = null;
  children: Widget[] = [];

  bounds: Rect = rect(0, 0, 0, 0);
  minSize: Size = size(0, 0);
  maxSize: Size = size(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
  preferredSize: Size | null = null;
  padding: Insets = ZERO_INSETS;
  flexGrow = 0;
  flexShrink = 1;

  visible = true;
  enabled = true;
  focusable = false;
  hovered = false;
  pressed = false;
  focused = false;
  dirty = true;

  private dirtyListener: (() => void) | null = null;

  setDirtyListener(listener: (() => void) | null): void {
    this.dirtyListener = listener;
  }

  addChild(child: Widget): this {
    if (child.parent) {
      child.parent.removeChild(child);
    }
    child.parent = this;
    this.children.push(child);
    this.markDirty();
    return this;
  }

  removeChild(child: Widget): this {
    const idx = this.children.indexOf(child);
    if (idx !== -1) {
      this.children.splice(idx, 1);
      child.parent = null;
      this.markDirty();
    }
    return this;
  }

  clearChildren(): this {
    for (const child of this.children) {
      child.parent = null;
    }
    this.children = [];
    this.markDirty();
    return this;
  }

  markDirty(): void {
    this.dirty = true;
    if (this.dirtyListener) {
      this.dirtyListener();
    }
    if (this.parent) {
      this.parent.markDirty();
    }
  }

  measure(_availW: number, _availH: number): Size {
    if (this.preferredSize) {
      return size(
        Math.max(this.minSize.width, Math.min(this.maxSize.width, this.preferredSize.width)),
        Math.max(this.minSize.height, Math.min(this.maxSize.height, this.preferredSize.height))
      );
    }
    return size(this.minSize.width, this.minSize.height);
  }

  layout(bounds: Rect): void {
    this.bounds = rect(bounds.x, bounds.y, bounds.width, bounds.height);
    this.dirty = true;
  }

  paint(ctx: CanvasRenderingContext2D, painter: Painter): void {
    if (!this.visible) return;
    this.paintSelf(ctx, painter);
    for (const child of this.children) {
      if (child.visible) {
        child.paint(ctx, painter);
      }
    }
    this.dirty = false;
  }

  protected paintSelf(_ctx: CanvasRenderingContext2D, _painter: Painter): void {
    // Overridden by subclasses
  }

  hitTest(x: number, y: number): Widget | null {
    if (!this.visible || !this.enabled || !containsPoint(this.bounds, x, y)) {
      return null;
    }
    for (let i = this.children.length - 1; i >= 0; i--) {
      const hit = this.children[i].hitTest(x, y);
      if (hit) return hit;
    }
    return this;
  }

  onPointerDown(_e: PointerEventData): boolean {
    return false;
  }

  onPointerMove(_e: PointerEventData): boolean {
    return false;
  }

  onPointerUp(_e: PointerEventData): boolean {
    return false;
  }

  onPointerEnter(): void {
    this.hovered = true;
    this.markDirty();
  }

  onPointerLeave(): void {
    this.hovered = false;
    this.pressed = false;
    this.markDirty();
  }

  onWheel(_e: PointerEventData): boolean {
    return false;
  }

  onKeyDown(_e: KeyEventData): boolean {
    return false;
  }

  onFocus(): void {
    this.focused = true;
    this.markDirty();
  }

  onBlur(): void {
    this.focused = false;
    this.markDirty();
  }
}
