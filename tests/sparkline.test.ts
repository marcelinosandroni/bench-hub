import { describe, expect, it } from "vitest";
import { buildSparkline, rangeOf } from "../src/shared/ui/sparkline-path";

/** Fixed box so the coordinates are exact: 100×40, no padding. */
const BOX = { width: 100, height: 40, padding: 0 };
const identity = (value: number | null) => value;

describe("sparkline geometry", () => {
  it("returns an empty geometry for an empty series", () => {
    const geometry = buildSparkline([], identity, BOX);
    expect(geometry.segments).toEqual([]);
    expect(geometry.dots).toEqual([]);
    expect(geometry.min).toBeNull();
    expect(geometry.max).toBeNull();
    expect(geometry.valid).toBe(0);
  });

  it("returns an empty geometry when every value is null", () => {
    const geometry = buildSparkline([null, null, null], identity, BOX);
    expect(geometry.valid).toBe(0);
    expect(geometry.segments).toHaveLength(0);
    expect(geometry.dots).toHaveLength(0);
  });

  it("draws a continuous run as one segment spanning the box", () => {
    const geometry = buildSparkline([0, 10], identity, BOX);
    expect(geometry.segments).toEqual(["M 0 40 L 100 0"]);
    expect(geometry.dots).toEqual([]);
    expect(geometry.min).toBe(0);
    expect(geometry.max).toBe(10);
    expect(geometry.valid).toBe(2);
  });

  it("breaks the line at a null and keeps the time slot (gap, not zero)", () => {
    const geometry = buildSparkline([1, 2, null, 3, 4], identity, BOX);
    expect(geometry.segments).toEqual(["M 0 40 L 25 26.67", "M 75 13.33 L 100 0"]);
    // index 2 would sit at x = 50: no segment may touch it
    expect(geometry.segments.join(" ")).not.toContain(" 50 ");
    expect(geometry.dots).toEqual([]);
    expect(geometry.valid).toBe(4);
  });

  it("renders an isolated valid point as a dot, not a zero-length line", () => {
    const geometry = buildSparkline([null, 5, null], identity, BOX);
    expect(geometry.segments).toEqual([]);
    expect(geometry.dots).toEqual([{ x: 50, y: 20 }]);
  });

  it("centres a flat series instead of dividing by zero", () => {
    const geometry = buildSparkline([7, 7, 7], identity, BOX);
    expect(geometry.segments).toEqual(["M 0 20 L 50 20 L 100 20"]);
    expect(geometry.min).toBe(7);
    expect(geometry.max).toBe(7);
  });

  it("places a single point at the horizontal centre", () => {
    const geometry = buildSparkline([5], identity, BOX);
    expect(geometry.segments).toEqual([]);
    expect(geometry.dots).toEqual([{ x: 50, y: 20 }]);
  });

  it("treats NaN and undefined as gaps", () => {
    const points = [{ v: 2 }, { v: Number.NaN }, { v: null }, { v: undefined }, { v: 4 }];
    const geometry = buildSparkline(points, (p) => p.v, BOX);
    expect(geometry.valid).toBe(2);
    expect(geometry.segments).toEqual([]);
    expect(geometry.dots).toEqual([
      { x: 0, y: 40 },
      { x: 100, y: 0 },
    ]);
  });

  it("keeps every coordinate inside the padded box", () => {
    const geometry = buildSparkline([1, 5, 3, 9], identity);
    expect(geometry.width).toBe(240);
    expect(geometry.height).toBe(44);
    for (const point of geometry.dots) {
      expect(point.x).toBeGreaterThanOrEqual(4);
      expect(point.x).toBeLessThanOrEqual(236);
      expect(point.y).toBeGreaterThanOrEqual(4);
      expect(point.y).toBeLessThanOrEqual(40);
    }
    for (const segment of geometry.segments) {
      for (const [, , x, y] of segment.matchAll(/([ML]) (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g)) {
        expect(Number(x)).toBeGreaterThanOrEqual(4);
        expect(Number(x)).toBeLessThanOrEqual(236);
        expect(Number(y)).toBeGreaterThanOrEqual(4);
        expect(Number(y)).toBeLessThanOrEqual(40);
      }
    }
  });
});

describe("sparkline range readout", () => {
  it("counts only valid values and reports min/max", () => {
    const points = [{ v: 4 }, { v: null }, { v: 1.5 }, { v: 9 }, { v: Number.NaN }];
    expect(rangeOf(points, (p) => p.v)).toEqual({ min: 1.5, max: 9, count: 3 });
  });

  it("returns nulls when nothing is valid", () => {
    expect(rangeOf([null, null], identity)).toEqual({ min: null, max: null, count: 0 });
  });
});
