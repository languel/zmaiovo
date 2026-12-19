import { describe, expect, it } from 'vitest';
import { pinchCamera, pinchFrame } from '../mapPinch';

describe('map pinching', () => {
  const camera = { x: 600, y: 300, zoom: 1.2 };
  const center = { x: 195, y: 400 };
  it('zooms around a moving fingertip midpoint instead of the middle of the page', () => {
    const previous = pinchFrame({ x: 70, y: 460 }, { x: 150, y: 460 });
    const next = pinchFrame({ x: 55, y: 496 }, { x: 175, y: 496 });
    const result = pinchCamera(camera, previous, next, center, .4, 3.5);
    expect(result.zoom).toBeCloseTo(1.8);
    expect(result.x + (next.x - center.x) / result.zoom).toBeCloseTo(camera.x + (previous.x - center.x) / camera.zoom);
    expect(result.y + (next.y - center.y) / result.zoom).toBeCloseTo(camera.y + (previous.y - center.y) / camera.zoom);
  });

  it('clamps inward and outward pinches to the map zoom range', () => {
    const wide = { ...center, span: 160 };
    const narrow = { ...center, span: 12 };
    expect(pinchCamera(camera, wide, narrow, center, .4, 3.5)).toEqual({ ...camera, zoom: .4 });
    expect(pinchCamera(camera, narrow, wide, center, .4, 3.5)).toEqual({ ...camera, zoom: 3.5 });
    expect(pinchFrame(center, center).span).toBeGreaterThan(0);
  });
});
