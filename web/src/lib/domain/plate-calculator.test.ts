// Mirrors ios/Gym 2.0Tests/Domain/PlateCalculatorTests.swift

import { describe, expect, it } from "vitest";

import { UnitSystem, type Plate } from "@/types/models";
import { checkPlateSetDraft, DEFAULT_DEADWEIGHT, DEFAULT_PLATES, draftWeight, duplicatePlateSetName, loadPlateSet, loadPlates } from "./plate-calculator";

const weights = (plates: Plate[]) => plates.map((plate) => plate.weight);
const plate = (weight: number, color = "#000000", count = 2): Plate => ({ color, weight, count });
const many = (weights: number[], count = 4) => weights.map((weight) => plate(weight, "#000000", count));
const olympic = { deadweight: DEFAULT_DEADWEIGHT, plates: DEFAULT_PLATES };
const olympicWith = (count: number) => DEFAULT_PLATES.map((entry) => ({ ...entry, count }));

describe("loadPlates", () => {
  it("loads the heaviest plates first", () => {
    const loading = loadPlateSet(100, olympic, UnitSystem.metric);
    expect(weights(loading.platesPerSide)).toEqual([25, 15]);
    expect(loading).toMatchObject({ total: 100, isExact: true });
    // One 25 per side in the olympic set, then the next heaviest
    expect(weights(loadPlateSet(142, olympic, UnitSystem.metric).platesPerSide)).toEqual([25, 20, 15, 1]);
  });

  it("uses the fewest plates", () => {
    // 2 × 20 instead of 25 + 10 + 5
    const without15 = olympicWith(4).filter((entry) => entry.weight !== 15);
    expect(weights(loadPlates(100, 20, without15).platesPerSide)).toEqual([20, 20]);
    // Not the heaviest plate first (4 + 1 + 1): 3 + 3 are fewer plates
    expect(weights(loadPlates(12, 0, many([4, 3, 1])).platesPerSide)).toEqual([3, 3]);
  });

  it("puts the heaviest plates inside of equally few", () => {
    expect(weights(loadPlates(12, 0, many([5, 3, 1])).platesPerSide)).toEqual([5, 1]);
  });

  it("gives each side half of every plate", () => {
    // One of each per side: 25 + 10 + 5 instead of 2 × 20
    const without15 = DEFAULT_PLATES.filter((entry) => entry.weight !== 15);
    expect(weights(loadPlates(100, 20, without15).platesPerSide)).toEqual([25, 10, 5]);
    // Two 20s per side, then the 10 and the 5: 130 at most
    const loading = loadPlates(140, 20, [plate(20, "#000000", 4), plate(10), plate(5)]);
    expect(weights(loading.platesPerSide)).toEqual([20, 20, 10, 5]);
    expect(loading).toMatchObject({ total: 130, isExact: false });
    // Of three plates one is left over
    expect(loadPlates(60, 20, [plate(10, "#000000", 3)]).total).toBe(40);
  });

  it("loads the olympic set up to 185 kg", () => {
    const loading = loadPlateSet(200, olympic, UnitSystem.metric);
    expect(weights(loading.platesPerSide)).toEqual([25, 20, 15, 10, 5, 2.5, 2, 1.5, 1, 0.5]);
    expect(loading).toMatchObject({ total: 185, isExact: false });
  });

  it("loads nothing onto an empty bar", () => {
    expect(loadPlateSet(20, olympic, UnitSystem.metric)).toEqual({ platesPerSide: [], total: 20, isExact: true });
  });

  it("can't go below the bar", () => {
    expect(loadPlateSet(10, olympic, UnitSystem.metric)).toEqual({ platesPerSide: [], total: 20, isExact: false });
  });

  it("takes the closest weight, the lower one of two equally close", () => {
    const loading = loadPlateSet(100.6, olympic, UnitSystem.metric);
    expect(loading).toMatchObject({ total: 101, isExact: false });
    expect(loadPlates(25, 20, [plate(5)])).toMatchObject({ total: 20, isExact: false });
    expect(loadPlates(26, 20, [plate(5)])).toMatchObject({ total: 30, isExact: false });
  });

  it("loads nothing without plates", () => {
    expect(loadPlates(60, 20, [])).toEqual({ platesPerSide: [], total: 20, isExact: false });
  });

  it("uses each weight once, with the color of the first", () => {
    const loading = loadPlates(30, 20, [plate(5, "#FF0000"), plate(5, "#00FF00")]);
    expect(loading.platesPerSide).toEqual([plate(5, "#FF0000")]);
  });

  it("calculates in pounds with a set stored in kilograms", () => {
    const pounds = [45, 25, 10, 5, 2.5].map((weight) => plate(weight / 2.20462262185, "#000000", 4));
    const bar = 45 / 2.20462262185;
    const loading = loadPlateSet(225, { deadweight: bar, plates: pounds }, UnitSystem.imperial);
    expect(weights(loading.platesPerSide)).toEqual([45, 45]);
    expect(loading).toMatchObject({ total: 225, isExact: true });
    expect(weights(loadPlateSet(140, { deadweight: bar, plates: pounds }, UnitSystem.imperial).platesPerSide)).toEqual([45, 2.5]);
  });

  it("calculates the olympic set in pounds", () => {
    const loading = loadPlateSet(220.5, olympic, UnitSystem.imperial);
    expect(Math.abs(loading.total - 220.5)).toBeLessThan(0.05);
  });

  it("stays fast for a huge weight", () => {
    const start = performance.now();
    // 20 plates of 100 each, which are 0.01 apart: the most the server takes
    const plates = Array.from({ length: 20 }, (_, index) => plate(100 - index / 100, "#000000", 100));
    const loading = loadPlates(99_999, 20, plates);
    expect(loading.isExact).toBe(false);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe("checkPlateSetDraft", () => {
  const draft = (weights: string[], deadweight = "20", name = "Home") => ({
    name,
    deadweight,
    plates: weights.map((weight, index) => ({ key: String(index), color: "#ff0000", weight, count: index === 0 ? 6 : 2 })),
  });

  it("converts the weights to kilograms", () => {
    const check = checkPlateSetDraft(draft(["45", "2,5"], "45", " Garage "), UnitSystem.imperial);
    expect(check.values).toEqual({
      name: "Garage",
      deadweight: 20.412,
      plates: [
        { color: "#FF0000", weight: 20.412, count: 6 },
        { color: "#FF0000", weight: 1.134, count: 2 },
      ],
    });
  });

  it("explains what is invalid", () => {
    expect(checkPlateSetDraft(draft([]), UnitSystem.metric).platesProblem).toBe("Add at least one plate.");
    expect(checkPlateSetDraft(draft(["0"]), UnitSystem.metric).invalidPlates).toEqual([true]);
    expect(checkPlateSetDraft(draft(["5", "5.0"]), UnitSystem.metric).platesProblem).toBe("Every weight can only be in the set once.");
    expect(checkPlateSetDraft(draft(["5"], "201"), UnitSystem.metric).barProblem).toMatch(/at most 200 kg/);
    expect(checkPlateSetDraft(draft(["5"], "20", "x".repeat(26)), UnitSystem.metric).barProblem).toMatch(/at most 25 characters/);
    expect(checkPlateSetDraft(draft(["5"], "20", "  "), UnitSystem.metric).values).toBeNull();
    expect(checkPlateSetDraft(draft(["abc"]), UnitSystem.metric).values).toBeNull();
  });

  it("shows the stored weights in the user's unit", () => {
    expect(draftWeight(20.412, UnitSystem.imperial)).toBe("45");
    expect(draftWeight(1.5, UnitSystem.metric)).toBe("1.5");
  });
});

describe("duplicatePlateSetName", () => {
  it("adds 2 like a duplicated workout scheme, within the 25 characters of the server", () => {
    expect(duplicatePlateSetName("Olympic Men's Barbell")).toBe("Olympic Men's Barbell 2");
    expect(duplicatePlateSetName("Olympic Women's Barbell")).toBe("Olympic Women's Barbell 2");
    expect(duplicatePlateSetName("A very long plate set nam")).toBe("A very long plate set n 2");
  });
});
