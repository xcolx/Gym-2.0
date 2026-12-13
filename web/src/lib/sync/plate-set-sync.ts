// Port of ios/Gym 2.0/Core/Services/Sync/PlateSetSync.swift: pushes the plate sets the user created or changed and
// pulls all plate sets of the server, the public ones and the user's own. The backend has no delta for them, the list
// is short, so every pull loads all of them.

import {
  errorMessage,
  findMatching,
  isRejection,
  plateSetFromDTO,
  plateSetRequest,
  type PlateSetDTO,
  type PlateSetListDTO,
} from "@/lib/api";
import { addPendingDeletion } from "@/lib/db";
import type { LocalId, PlateSet } from "@/types/models";
import { sameJSON, type SyncContext } from "./context";
import { logSync } from "./log";
import { deleteLocally, didReject } from "./rejections";

export class PlateSetSync {
  constructor(private readonly ctx: SyncContext) {}

  private get db() {
    return this.ctx.db;
  }

  // MARK: - Push

  async push(): Promise<void> {
    const pending = await this.db.plateSets.where("syncState").notEqual("synced").toArray();
    for (const plateSet of pending) {
      if (plateSet.isPublic) continue;
      this.ctx.ensureRunning();
      try {
        if (plateSet.serverId !== null) {
          const sent = plateSetRequest(plateSet, false);
          const dto = await this.ctx.api.plateSets.update(plateSet.serverId, sent);
          await this.ctx.transaction(async () => {
            const current = await this.db.plateSets.get(plateSet.id);
            if (current && sameJSON(plateSetRequest(current, false), sent)) {
              await this.db.plateSets.put(plateSetFromDTO(dto, current));
            }
          });
        } else {
          const sent = plateSetRequest(plateSet, true);
          const dto = await this.ctx.api.plateSets.create(sent);
          await this.ctx.transaction(async () => {
            const current = await this.db.plateSets.get(plateSet.id);
            if (!current) {
              await addPendingDeletion(this.db, "plateSet", dto.id);
              return;
            }
            if (sameJSON(plateSetRequest(current, true), sent)) {
              await this.db.plateSets.put(plateSetFromDTO(dto, current));
            } else {
              await this.db.plateSets.put({ ...current, serverId: dto.id, syncState: "updated" });
            }
          });
        }
      } catch (error) {
        if (!isRejection(error)) throw error;
        const current = await this.db.plateSets.get(plateSet.id);
        if (!current) continue;
        await didReject(this.ctx, { type: "plateSet", row: current }, error);
      }
    }
  }

  // MARK: - Pull

  /** Replaces the stored sets with the server's. Sets with unpushed changes are kept as they are. */
  async pull(): Promise<void> {
    let list: PlateSetListDTO;
    try {
      list = await this.ctx.api.plateSets.all();
    } catch (error) {
      // e.g. a server from before the plate sets: the stored ones are kept
      if (!isRejection(error)) throw error;
      logSync.error(`Loading the plate sets failed: ${errorMessage(error)}`);
      return;
    }

    await this.ctx.transaction(async () => {
      const local = await this.db.plateSets.toArray();
      const kept = new Set<LocalId>();
      for (const dto of list.plateSets) {
        kept.add((await this.upsert(dto, findMatching(local, dto.id, dto.clientUuid))).id);
      }
      for (const plateSet of local) {
        if (plateSet.syncState === "synced" && !kept.has(plateSet.id)) await deleteLocally(this.ctx, "plateSet", plateSet.id);
      }
    });
  }

  private async upsert(dto: PlateSetDTO, match: PlateSet | undefined): Promise<PlateSet> {
    if (match && match.syncState !== "synced") {
      // A create whose response got lost: it's on the server, the local changes are sent as an update
      if (match.serverId !== null) return match;
      const updated: PlateSet = { ...match, serverId: dto.id, syncState: "updated" };
      await this.db.plateSets.put(updated);
      return updated;
    }
    const plateSet = plateSetFromDTO(dto, match);
    if (!match || !sameJSON(match, plateSet)) await this.db.plateSets.put(plateSet);
    return plateSet;
  }
}
