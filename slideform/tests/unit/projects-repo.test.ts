import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import type { Deck } from "@/core/model/types";
import { DB_NAME, resetDbConnection } from "@/store/db";
import * as repo from "@/store/projects-repo";

function deck(id: string, title: string, updatedAt = Date.now()): Deck {
  return {
    id,
    title,
    createdAt: updatedAt,
    updatedAt,
    styleId: "swiss",
    language: "ru",
    slides: [],
    version: 1,
  };
}

beforeEach(async () => {
  await resetDbConnection();
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
});

describe("projects repository", () => {
  it("lists decks by last update", async () => {
    await repo.putDeck(deck("a", "Старая", 1000));
    await repo.putDeck(deck("b", "Новая", 2000));
    expect((await repo.listDecks()).map((d) => d.id)).toEqual(["b", "a"]);
  });

  it("renames, ignores empty titles and bumps updatedAt", async () => {
    await repo.putDeck(deck("a", "Черновик", 1000));
    const r = await repo.renameDeck("a", "  Итоги года ");
    expect(r?.title).toBe("Итоги года");
    expect(r!.updatedAt).toBeGreaterThan(1000);
    expect((await repo.renameDeck("a", "   "))?.title).toBe("Итоги года");
  });

  it("duplicates with a new id and a deep copy", async () => {
    await repo.putDeck(deck("a", "Отчёт"));
    const copy = await repo.duplicateDeck("a");
    expect(copy?.id).not.toBe("a");
    expect(copy?.title).toBe("Отчёт (копия)");
    expect(await repo.listDecks()).toHaveLength(2);
  });

  it("deletes with snapshots and can undo", async () => {
    const d = deck("a", "Отчёт");
    await repo.putDeck(d);
    await repo.createSnapshot(d, "Создано");
    const deleted = await repo.deleteDeck("a");
    expect(await repo.getDeck("a")).toBeUndefined();
    expect(await repo.listSnapshots("a")).toHaveLength(0);
    await repo.restoreDeleted(deleted!);
    expect((await repo.getDeck("a"))?.title).toBe("Отчёт");
    expect(await repo.listSnapshots("a")).toHaveLength(1);
  });

  it("keeps at most MAX_SNAPSHOTS and restores reversibly", async () => {
    const d = deck("a", "v1");
    await repo.putDeck(d);
    const first = await repo.createSnapshot(d, "v1");
    for (let i = 0; i < repo.MAX_SNAPSHOTS + 3; i++)
      await repo.createSnapshot({ ...d, title: `v${i + 2}` }, `v${i + 2}`);
    expect((await repo.listSnapshots("a")).length).toBe(repo.MAX_SNAPSHOTS);

    const s = (await repo.listSnapshots("a"))[3];
    await repo.putDeck({ ...d, title: "Текущая" });
    const restored = await repo.restoreSnapshot(s.id);
    expect(restored?.title).toBe(s.deck.title);
    const labels = (await repo.listSnapshots("a")).map((x) => x.label);
    expect(labels[0]).toBe("Перед восстановлением");
    expect(first.id).toBeTruthy();
  });

  it("migrates incomplete records", () => {
    const m = repo.migrateDeck({ id: "x" });
    expect(m.title).toBe("Без названия");
    expect(m.styleId).toBe("editorial");
    expect(m.slides).toEqual([]);
    expect(m.version).toBe(1);
  });

  it("numbers copies instead of stacking suffixes", () => {
    expect(repo.copyTitle("Отчёт", [])).toBe("Отчёт (копия)");
    expect(repo.copyTitle("Отчёт", ["Отчёт (копия)"])).toBe("Отчёт (копия 2)");
    expect(repo.copyTitle("Отчёт (копия)", ["Отчёт", "Отчёт (копия)"])).toBe("Отчёт (копия 2)");
    expect(repo.copyTitle("Отчёт (копия 2)", ["Отчёт (копия)", "Отчёт (копия 2)"])).toBe("Отчёт (копия 3)");
  });
});
