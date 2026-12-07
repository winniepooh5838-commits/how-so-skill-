export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export function rect(x: number, y: number, width: number, height: number): Rect {
  return {
    x: Math.floor(x),
    y: Math.floor(y),
    width: Math.max(0, Math.floor(width)),
    height: Math.max(0, Math.floor(height)),
  };
}

export function size(width: number, height: number): Size {
  return {
    width: Math.max(0, Math.floor(width)),
    height: Math.max(0, Math.floor(height)),
  };
}

export function insets(top: number, right = top, bottom = top, left = right): Insets {
  return { top, right, bottom, left };
}

export const ZERO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export function containsPoint(r: Rect, x: number, y: number): boolean {
  return x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height;
}

export function insetRect(r: Rect, pad: Insets): Rect {
  return rect(
    r.x + pad.left,
    r.y + pad.top,
    Math.max(0, r.width - pad.left - pad.right),
    Math.max(0, r.height - pad.top - pad.bottom)
  );
}

export function intersectRect(a: Rect, b: Rect): Rect {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  return rect(x1, y1, Math.max(0, x2 - x1), Math.max(0, y2 - y1));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
