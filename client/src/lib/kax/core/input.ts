import { KeyEventData, PointerEventData, Widget } from './widget';

export class InputManager {
  private hoveredWidget: Widget | null = null;
  private capturedWidget: Widget | null = null;
  private focusedWidget: Widget | null = null;

  constructor(private readonly hitTestRoot: (x: number, y: number) => Widget | null) {}

  getCapturedWidget(): Widget | null {
    return this.capturedWidget;
  }

  getFocusedWidget(): Widget | null {
    return this.focusedWidget;
  }

  setFocus(widget: Widget | null): void {
    if (this.focusedWidget === widget) return;
    this.focusedWidget?.onBlur();
    this.focusedWidget = widget && widget.focusable && widget.enabled ? widget : null;
    this.focusedWidget?.onFocus();
  }

  handlePointerMove(e: PointerEventData): void {
    if (this.capturedWidget) {
      this.capturedWidget.onPointerMove(e);
      return;
    }

    const target = this.hitTestRoot(e.x, e.y);
    if (target !== this.hoveredWidget) {
      this.hoveredWidget?.onPointerLeave();
      this.hoveredWidget = target;
      this.hoveredWidget?.onPointerEnter();
    }

    let cur = target;
    while (cur) {
      if (cur.onPointerMove(e)) break;
      cur = cur.parent;
    }
  }

  handlePointerDown(e: PointerEventData): void {
    const target = this.hitTestRoot(e.x, e.y);

    if (target?.focusable) {
      this.setFocus(target);
    } else if (target) {
      let p: Widget | null = target;
      while (p && !p.focusable) p = p.parent;
      this.setFocus(p);
    } else {
      this.setFocus(null);
    }

    let cur = target;
    while (cur) {
      if (cur.onPointerDown(e)) {
        this.capturedWidget = cur;
        break;
      }
      cur = cur.parent;
    }
  }

  handlePointerUp(e: PointerEventData): void {
    if (this.capturedWidget) {
      const captured = this.capturedWidget;
      this.capturedWidget = null;
      captured.onPointerUp(e);

      const target = this.hitTestRoot(e.x, e.y);
      if (target !== this.hoveredWidget) {
        this.hoveredWidget?.onPointerLeave();
        this.hoveredWidget = target;
        this.hoveredWidget?.onPointerEnter();
      }
      return;
    }

    let cur = this.hitTestRoot(e.x, e.y);
    while (cur) {
      if (cur.onPointerUp(e)) break;
      cur = cur.parent;
    }
  }

  handleWheel(e: PointerEventData): void {
    let cur = this.hitTestRoot(e.x, e.y);
    while (cur) {
      if (cur.onWheel(e)) break;
      cur = cur.parent;
    }
  }

  handleKeyDown(e: KeyEventData): boolean {
    let cur = this.focusedWidget;
    while (cur) {
      if (cur.onKeyDown(e)) return true;
      cur = cur.parent;
    }
    return false;
  }
}
