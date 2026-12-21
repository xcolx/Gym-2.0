import { describe, expect, it } from "vitest";

import { UnitSystem } from "@/types/models";
import {
  distanceFromMeters,
  formatDistance,
  formatNumber,
  formatVolume,
  formatWeight,
  kilogramsFromEnteredWeight,
  kilogramsFromWeight,
  metersFromDistance,
  storedKilograms,
  unitOrMetric,
  weightFromKilograms,
} from "./units";

const { metric, imperial } = UnitSystem;

describe("units", () => {
  it("converts weights and distances both ways", () => {
    expect(weightFromKilograms(100, metric)).toBe(100);
    expect(weightFromKilograms(0.45359237, imperial)).toBeCloseTo(1);
    expect(kilogramsFromWeight(weightFromKilograms(80, imperial), imperial)).toBeCloseTo(80);
    expect(distanceFromMeters(0.3048, imperial)).toBeCloseTo(1);
    expect(metersFromDistance(distanceFromMeters(500, imperial), imperial)).toBeCloseTo(500);
  });

  it("rounds entered weights to a tenth of the unit", () => {
    expect(kilogramsFromEnteredWeight(5.111, metric)).toBe(5.1);
    expect(kilogramsFromEnteredWeight(62.25, metric)).toBe(62.3);
    expect(storedKilograms(kilogramsFromEnteredWeight(100.04, imperial))).toBe(45.36);
  });

  // Up to the highest weight that can be entered, 9999.9 kg
  it("shows every stored tenth of a pound as entered", () => {
    const changed: number[] = [];
    for (let tenths = 0; tenths <= 220_459; tenths++) {
      const stored = storedKilograms(kilogramsFromEnteredWeight(tenths / 10, imperial));
      if (formatNumber(weightFromKilograms(stored, imperial), 1) !== formatNumber(tenths / 10, 1)) changed.push(tenths / 10);
    }
    expect(changed).toEqual([]);
  });

  it("treats a missing unit as metric", () => {
    expect(unitOrMetric(null)).toBe(metric);
    expect(unitOrMetric(imperial)).toBe(imperial);
  });

  it("formats weights with one decimal", () => {
    expect(formatWeight(50, metric)).toBe("50.0 kg");
    expect(formatWeight(100, imperial)).toBe("220.5 lbs");
  });

  it("formats distances, from 1 km or 1 mile upwards in km or mi", () => {
    expect(formatDistance(400, metric)).toBe("400 m");
    expect(formatDistance(1500, metric)).toBe("1.5 km");
    expect(formatDistance(100, imperial)).toBe("328.1 ft");
    expect(formatDistance(1609.344, imperial)).toBe("1 mi");
  });

  it("shortens volumes with k and M", () => {
    expect(formatVolume(999, metric)).toBe("999 kg");
    expect(formatVolume(12_500, metric)).toBe("12.5k kg");
    expect(formatVolume(2_500_000, metric)).toBe("2.50M kg");
  });

  it("formats numbers without trailing zeros", () => {
    expect(formatNumber(80, 1)).toBe("80");
    expect(formatNumber(80.5, 1)).toBe("80.5");
    expect(formatNumber(1.5, 2)).toBe("1.5");
    expect(formatNumber(-0.04, 1)).toBe("0");
  });

  it("uses the decimal separator of the locale", () => {
    expect(formatWeight(82.5, metric, "de-DE")).toBe("82,5 kg");
    expect(formatDistance(1500, metric, "de-DE")).toBe("1,5 km");
    expect(formatDistance(400, metric, "de-DE")).toBe("400 m");
    expect(formatVolume(3_750, metric, "de-DE")).toBe("3,8k kg");
    expect(formatNumber(80.5, 2, "de-DE")).toBe("80,5");
    expect(formatNumber(80, 2, "de-DE")).toBe("80");
    // not grouped, input fields read it again
    expect(formatNumber(12_345.5, 1, "de-DE")).toBe("12345,5");
    // Switzerland writes a point in German too
    expect(formatWeight(82.5, metric, "de-CH")).toBe("82.5 kg");
  });
});

describe("rounding like String(format:) of Foundation", () => {
  it("rounds exact ties to the even digit like printf", () => {
    expect(formatNumber(6.25, 1)).toBe("6.2");
    expect(formatNumber(6.75, 1)).toBe("6.8");
    expect(formatWeight(22.25, UnitSystem.metric)).toBe("22.2 kg");
    expect(formatVolume(12_250, UnitSystem.metric)).toBe("12.2k kg");
    expect(formatVolume(2.5, UnitSystem.metric)).toBe("2 kg");
  });
});
