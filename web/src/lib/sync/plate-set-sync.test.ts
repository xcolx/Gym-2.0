import "fake-indexeddb/auto";

import { describe, expect, it, vi } from "vitest";

import { currentUser, createPlateSet, deletePlateSet, selectPlateSet, updatePlateSet } from "@/lib/repo";
import { notFound, rejected } from "./testing/fake-server";
import { db, server, service, setupSyncTest, status } from "./testing/harness";

setupSyncTest();

const values = {
  name: "Home gym",
  deadweight: 15,
  plates: [
    { color: "#ff0000", weight: 10, count: 6 },
    { color: "#00FF00", weight: 20, count: 2 },
  ],
};

describe("plate sets", () => {
  it("pulls the public sets and the selection", async () => {
    const men = server.addPublicPlateSet();
    const women = server.addPublicPlateSet("Olympic Women's Barbell", 15);
    server.me = { ...server.me, plateSetId: women.id };
    await service.sync();

    const stored = await db.plateSets.toArray();
    expect(stored.map((plateSet) => [plateSet.serverId, plateSet.isPublic, plateSet.syncState])).toEqual(
      expect.arrayContaining([
        [men.id, true, "synced"],
        [women.id, true, "synced"],
      ]),
    );
    const selected = (await currentUser(db))!.plateSetId;
    expect((await db.plateSets.get(selected!))?.serverId).toBe(women.id);
  });

  it("takes 2 of a plate whose count the server doesn't send", async () => {
    const dto = server.addPublicPlateSet();
    dto.plates = dto.plates.map(({ color, weight }) => ({ color, weight }));
    await service.sync();
    expect((await db.plateSets.toArray())[0].plates.map((plate) => plate.count)).toEqual([2, 2, 2]);
  });

  it("pushes a set created offline before selecting it", async () => {
    server.addPublicPlateSet();
    await service.sync();
    const plateSet = await createPlateSet(values);
    await service.sync();

    const serverId = (await db.plateSets.get(plateSet.id))!.serverId!;
    expect(server.plateSets.get(serverId)).toMatchObject({
      name: "Home gym",
      deadweight: 15,
      clientUuid: plateSet.clientUUID,
      plates: [
        { color: "#00FF00", weight: 20, count: 2 },
        { color: "#FF0000", weight: 10, count: 6 },
      ],
    });
    expect(server.me.plateSetId).toBe(serverId);
    expect((await currentUser(db))?.syncState).toBe("synced");
  });

  it("updates and deletes a set, the default is used again", async () => {
    const men = server.addPublicPlateSet();
    await service.sync();
    const plateSet = await createPlateSet(values);
    await service.sync();
    const serverId = (await db.plateSets.get(plateSet.id))!.serverId!;

    await updatePlateSet(plateSet.id, { ...values, name: "Garage" });
    await service.sync();
    expect(server.api.plateSets.update).toHaveBeenCalledTimes(1);
    expect(server.plateSets.get(serverId)?.name).toBe("Garage");

    await deletePlateSet(plateSet.id);
    expect((await currentUser(db))?.plateSetId).toBeNull();
    await service.sync();
    expect(server.plateSets.has(serverId)).toBe(false);
    expect(server.me.plateSetId).toBeNull();

    await selectPlateSet((await db.plateSets.where("serverId").equals(men.id).first())!.id);
    await service.sync();
    expect(server.me.plateSetId).toBe(men.id);
  });

  it("keeps the stored sets if the server has no plate sets", async () => {
    server.addPublicPlateSet();
    await service.sync();
    vi.mocked(server.api.plateSets.all).mockRejectedValueOnce(notFound("NotFoundError"));
    await service.sync();
    expect(await db.plateSets.count()).toBe(1);
    expect(status().state).toBe("idle");
  });

  it("removes a set deleted on another device", async () => {
    const plateSet = await createPlateSet(values);
    await service.sync();
    const serverId = (await db.plateSets.get(plateSet.id))!.serverId!;
    server.plateSets.delete(serverId);
    server.me = { ...server.me, plateSetId: null };
    await service.sync();
    expect(await db.plateSets.get(plateSet.id)).toBeUndefined();
    expect((await currentUser(db))?.plateSetId).toBeNull();
  });

  it("reports a rejected create once and keeps the set", async () => {
    vi.mocked(server.api.plateSets.create).mockRejectedValue(rejected(400, "Too many plate sets"));
    const plateSet = await createPlateSet(values);
    await service.sync();
    await service.sync();
    expect(status().rejectedChanges.filter((message) => message.includes("Home gym"))).toHaveLength(1);
    expect(await db.plateSets.get(plateSet.id)).toMatchObject({ serverId: null, syncState: "created" });
    // The selection isn't sent while the set has no server id
    expect(server.me.plateSetId).toBeUndefined();
  });
});
