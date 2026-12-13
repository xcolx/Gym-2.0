"use client";

// Port of PlateCalculatorStore (PlateCalculatorPanel.swift): whether the plate calculator is shown. Hidden until the
// "Plates" button above the keyboard is pressed, and then shown for every weight field of a barbell exercise until it
// is hidden again.

import { createStore, useStore } from "@/lib/store";

const shown = createStore(false);

export function usePlateCalculatorShown(): boolean {
  return useStore(shown);
}

export function setPlateCalculatorShown(value: boolean): void {
  shown.set(value);
}
