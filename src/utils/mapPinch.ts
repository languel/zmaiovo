type Point = { x: number; y: number };
type Camera = Point & { zoom: number };

export type PinchFrame = Point & { span: number };

export function pinchFrame(a: Point, b: Point): PinchFrame {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    span: Math.max(8, Math.hypot(b.x - a.x, b.y - a.y)),
  };
}

/** Keep the world point under the old midpoint under the new midpoint, even while panning. */
export function pinchCamera(camera: Camera, previous: PinchFrame, next: PinchFrame, center: Point, min: number, max: number): Camera {
  const zoom = Math.min(max, Math.max(min, camera.zoom * next.span / previous.span));
  return {
    x: camera.x + (previous.x - center.x) / camera.zoom - (next.x - center.x) / zoom,
    y: camera.y + (previous.y - center.y) / camera.zoom - (next.y - center.y) / zoom,
    zoom,
  };
}
