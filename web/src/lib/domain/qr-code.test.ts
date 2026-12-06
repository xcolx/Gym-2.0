import { describe, expect, it } from "vitest";

import { encodeQrCode, isDarkEnoughForQrCode, isFinderModule, reedSolomonDivisor, reedSolomonRemainder } from "./qr-code";

// The encoder was checked by decoding its codes (all levels, versions 1 to 21, UTF-8) with Apple's Vision framework.
// These tests guard its structure.

describe("encodeQrCode", () => {
  it("picks the smallest version that fits", () => {
    expect(encodeQrCode("a", "H")?.version).toBe(1);
    // 7 bytes fit into version 1 at H, 8 don't
    expect(encodeQrCode("1234567", "H")?.version).toBe(1);
    expect(encodeQrCode("12345678", "H")?.version).toBe(2);
    expect(encodeQrCode("https://gym2.app/chat/friends?search=colin", "H")?.version).toBe(5);
  });

  it("has 4 × version + 17 modules per side", () => {
    const qr = encodeQrCode("https://gym2.app/chat/friends?search=colin", "H")!;
    expect(qr.size).toBe(37);
    expect(qr.modules).toHaveLength(37);
    expect(qr.modules.every((row) => row.length === 37)).toBe(true);
  });

  it("draws the finder patterns and the timing pattern", () => {
    const { modules, size } = encodeQrCode("finder", "M")!;
    for (const [left, top] of [
      [0, 0],
      [size - 7, 0],
      [0, size - 7],
    ]) {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3));
          expect(modules[top + y][left + x]).toBe(ring !== 2);
        }
      }
    }
    for (let i = 8; i < size - 8; i++) {
      expect(modules[6][i]).toBe(i % 2 === 0);
      expect(modules[i][6]).toBe(i % 2 === 0);
    }
    // The dark module
    expect(modules[size - 8][8]).toBe(true);
  });

  it("is null when the text doesn't fit into version 40", () => {
    expect(encodeQrCode("x".repeat(1274), "H")).toBeNull();
    expect(encodeQrCode("x".repeat(1273), "H")?.version).toBe(40);
  });
});

describe("Reed-Solomon", () => {
  it("computes the error correction of \"HELLO WORLD\" in version 1-M", () => {
    const data = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
    expect(reedSolomonRemainder(data, reedSolomonDivisor(10))).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  });
});

describe("isFinderModule", () => {
  it("is true in the three corners only", () => {
    expect(isFinderModule(21, 0, 0)).toBe(true);
    expect(isFinderModule(21, 6, 6)).toBe(true);
    expect(isFinderModule(21, 7, 7)).toBe(false);
    expect(isFinderModule(21, 14, 0)).toBe(true);
    expect(isFinderModule(21, 0, 14)).toBe(true);
    expect(isFinderModule(21, 14, 14)).toBe(false);
  });
});

describe("isDarkEnoughForQrCode", () => {
  it("accepts dark and saturated colors and refuses light ones", () => {
    expect(isDarkEnoughForQrCode("#FF0000")).toBe(true);
    expect(isDarkEnoughForQrCode("#0000FF")).toBe(true);
    expect(isDarkEnoughForQrCode("#FFFF00")).toBe(false);
    expect(isDarkEnoughForQrCode("#00FF00")).toBe(false);
    expect(isDarkEnoughForQrCode("not a color")).toBe(false);
  });
});
