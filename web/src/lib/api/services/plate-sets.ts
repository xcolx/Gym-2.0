// Port of ios/Gym 2.0/Core/Services/PlateSetService.swift

import { send, sendVoid } from "../client";
import type { PlateSetDTO, PlateSetListDTO, PlateSetRequest } from "../dto";

export const plateSetApi = {
  /** The public sets and the user's own, always all of them */
  all: () => send<PlateSetListDTO>({ method: "GET", path: "/plate-sets" }),

  create: (plateSet: PlateSetRequest) => send<PlateSetDTO>({ method: "POST", path: "/plate-sets", json: plateSet }),

  /** Replaces the name, deadweight and plates. Only the user's own sets can be changed. */
  update: (id: number, plateSet: PlateSetRequest) =>
    send<PlateSetDTO>({ method: "PUT", path: `/plate-sets/${id}`, json: plateSet }),

  delete: (id: number) => sendVoid({ method: "DELETE", path: `/plate-sets/${id}` }),
};
