// Mirrors backend/app/schemas/plate_sets.py (PlateSetDTOs.swift)

/** One plate of a plate set */
export interface PlateDTO {
  /** Hex code, e.g. "#E31B23" */
  color: string;
  /** In kilograms */
  weight: number;
  /** How many there are for both sides together, 2 to 100. Missing (2) from a server that doesn't send it. */
  count?: number;
}

/** A barbell of the plate calculator with the plates that can be loaded onto it */
export interface PlateSetDTO {
  id: number;
  /** The UUID sent when creating it, null for the public sets */
  clientUuid: string | null;
  name: string;
  /** The weight of the empty bar, in kilograms */
  deadweight: number;
  /** Heaviest first */
  plates: PlateDTO[];
  /** Shown to every user and can't be changed */
  public: boolean;
}

/** The public sets first, then the user's own. Always the complete list, there is no delta. */
export interface PlateSetListDTO {
  plateSets: PlateSetDTO[];
}

/** The complete set: created with POST (with the client UUID), replaced with PUT. Weights in kilograms. */
export interface PlateSetRequest {
  clientUuid?: string;
  name: string;
  deadweight: number;
  plates: PlateDTO[];
}
