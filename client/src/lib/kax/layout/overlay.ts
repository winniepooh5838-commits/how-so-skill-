import { containsPoint, Rect } from '../core/geometry';
import { PointerEventData, Widget } from '../core/widget';

export interface OverlayEntry {
  widget: Widget;
  onDismiss?: () => void;
}

export class OverlayLayer extends Widget {
  private entries: OverlayEntry[] = [];

  show(widget: Widget, onDismiss?: () => void): void {
    this.dismissAll();
    this.entries.push({ widget, onDismiss });
    this.addChild(widget);
    if (this.bounds.width > 0 && this.bounds.height > 0) {
      this.layout(this.bounds);
    }
    this.markDirty();
  }

  dismissAll(): void {
    if (this.entries.length === 0) return;
    const prev = this.entries;
    this.entries = [];
    this.clearChildren();
    for (const entry of prev) {
      entry.onDismiss?.();
    }
    this.markDirty();
  }

  hasOverlays(): boolean {
    return this.entries.length > 0;
  }

  override layout(bounds: Rect): void {
    super.layout(bounds);
    for (const entry of this.entries) {
      const m = entry.widget.measure(bounds.width, bounds.height);
      const x = Math.min(entry.widget.bounds.x, Math.max(0, bounds.width - m.width));
      const y = Math.min(entry.widget.bounds.y, Math.max(0, bounds.height - m.height));
      entry.widget.layout({
        x: Math.max(0, x),
        y: Math.max(0, y),
        width: m.width,
        height: m.height,
      });
    }
  }

  override hitTest(x: number, y: number): Widget | null {
    if (!this.visible || this.entries.length === 0 || !containsPoint(this.bounds, x, y)) {
      return null;
    }
    for (let i = this.children.length - 1; i >= 0; i--) {
      const hit = this.children[i].hitTest(x, y);
      if (hit) return hit;
    }
    // Capture backdrop clicks when an overlay is open so clicking outside dismisses it.
    return this;
  }

  override onPointerDown(_e: PointerEventData): boolean {
    this.dismissAll();
    return true;
  }
}
