import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { characterById, characters } from "@/data/characters";
import { compareRows } from "@/data/compare";
import { gameById, games } from "@/data/games";
import { greekPlaces, placeById } from "@/data/greek-places";
import { chapters, eventById, events } from "@/data/history";
import { media } from "@/data/media";
import { collectibleKeys, collectibles, locationById, locations, realmById, realmCount, realms } from "@/data/norse-map";
import { familyTree, relationshipGraphs } from "@/data/relationships";
import { secrets } from "@/data/secrets";
import { relics, weaponById, weapons } from "@/data/weapons";

const unique = (ids: string[]) => new Set(ids).size === ids.length;

/** Walks any data structure and returns the path of every bilingual string with a missing side. */
function missingTranslations(value: unknown, path = "$"): string[] {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) return value.flatMap((v, i) => missingTranslations(v, `${path}[${i}]`));
  const o = value as Record<string, unknown>;
  const keys = Object.keys(o);
  if (keys.length === 2 && "ru" in o && "en" in o) {
    const bad = typeof o.ru !== "string" || !o.ru.trim() || typeof o.en !== "string" || !o.en.trim();
    return bad ? [path] : [];
  }
  return keys.flatMap((k) => missingTranslations(o[k], `${path}.${k}`));
}

describe("bilingual content", () => {
  const sets = { characters, events, chapters, games, greekPlaces, realms, locations, collectibles, weapons, relics, secrets, compareRows, media, relationshipGraphs, familyTree };
  for (const [name, data] of Object.entries(sets)) {
    it(`${name}: every RU/EN pair has both languages`, () => {
      expect(missingTranslations(data)).toEqual([]);
    });
  }
});

describe("characters", () => {
  it("have unique ids", () => expect(unique(characters.map((c) => c.id))).toBe(true));
  it("cover both eras with full major profiles", () => {
    const major = characters.filter((c) => c.major);
    expect(major.filter((c) => c.era === "greek").length).toBeGreaterThanOrEqual(20);
    expect(major.filter((c) => c.era === "norse").length).toBeGreaterThanOrEqual(15);
    for (const c of major) {
      for (const field of ["intro", "bio", "myth", "role", "relationship"] as const) expect(c[field], `${c.id}.${field}`).toBeTruthy();
      for (const field of ["powers", "events", "facts"] as const) expect(c[field]?.length, `${c.id}.${field}`).toBeGreaterThan(0);
    }
  });
  it("reference existing games", () => {
    for (const c of characters) {
      for (const g of c.games) expect(gameById[g], `${c.id} game ${g}`).toBeDefined();
      if (c.encounter) expect(gameById[c.encounter.game], `${c.id} encounter`).toBeDefined();
    }
  });
});

describe("history", () => {
  it("events have unique ids and known participants", () => {
    expect(unique(events.map((e) => e.id))).toBe(true);
    for (const e of events) {
      expect(gameById[e.game], e.id).toBeDefined();
      for (const w of e.who) expect(characterById[w], `${e.id} → ${w}`).toBeDefined();
    }
  });
  it("every event sits in exactly one chapter", () => {
    const listed = chapters.flatMap((c) => c.events);
    expect(unique(listed)).toBe(true);
    for (const id of listed) expect(eventById[id], id).toBeDefined();
    expect(new Set(listed)).toEqual(new Set(events.map((e) => e.id)));
  });
});

describe("relationships and family", () => {
  it("graph edges join existing nodes, and nodes are characters", () => {
    for (const g of relationshipGraphs) {
      const ids = new Set(g.nodes.map((n) => n.id));
      for (const n of g.nodes) expect(characterById[n.id], n.id).toBeDefined();
      for (const e of g.edges) {
        expect(ids.has(e.a), `${g.id}: ${e.a}`).toBe(true);
        expect(ids.has(e.b), `${g.id}: ${e.b}`).toBe(true);
      }
    }
  });
  it("family tree edges join existing nodes, and nodes stay inside the frame", () => {
    const ids = new Set(familyTree.nodes.map((n) => n.id));
    for (const e of familyTree.edges) expect(ids.has(e.from) && ids.has(e.to), `${e.from}-${e.to}`).toBe(true);
    for (const n of familyTree.nodes) {
      expect(characterById[n.id] || n.label, n.id).toBeTruthy();
      expect(n.x - 68).toBeGreaterThanOrEqual(0);
      expect(n.x + 68).toBeLessThanOrEqual(familyTree.width);
    }
  });
});

describe("Nine Realms map", () => {
  it("locations belong to realms and connect to existing locations", () => {
    expect(realms).toHaveLength(9);
    expect(unique(locations.map((l) => l.id))).toBe(true);
    for (const l of locations) {
      expect(realmById[l.realm], l.id).toBeDefined();
      for (const c of l.connections) expect(locationById[c], `${l.id} → ${c}`).toBeDefined();
      for (const e of l.events ?? []) expect(eventById[e], `${l.id} event ${e}`).toBeDefined();
      for (const c of l.characters ?? []) expect(characterById[c], `${l.id} character ${c}`).toBeDefined();
      expect(l.x).toBeGreaterThanOrEqual(0);
      expect(l.x).toBeLessThanOrEqual(1000);
      expect(l.y).toBeGreaterThanOrEqual(0);
      expect(l.y).toBeLessThanOrEqual(640);
    }
  });
  it("connections are two-way within a realm", () => {
    for (const l of locations)
      for (const c of l.connections) {
        const other = locationById[c];
        if (other.realm === l.realm) expect(other.connections, `${c} should link back to ${l.id}`).toContain(l.id);
      }
  });
  it("per-region collectible counts never exceed the game totals", () => {
    for (const game of ["gow2018", "ragnarok"] as const)
      for (const key of collectibleKeys) {
        const meta = collectibles.find((c) => c.key === key)!;
        if (!meta.perRegion[game] || meta.total[game] === null) continue;
        const sum = realms.reduce((s, r) => s + (realmCount(r.id, game, key) ?? 0), 0);
        expect(sum, `${game} ${key}`).toBeLessThanOrEqual(meta.total[game]!);
      }
  });
  it("counts are only given for games the location appears in", () => {
    for (const l of locations) for (const g of Object.keys(l.counts ?? {})) expect(l.games, `${l.id} counts for ${g}`).toContain(g);
  });
});

describe("media", () => {
  const pub = join(process.cwd(), "public");
  it("every item is an official image with a credit, a source and both image files", () => {
    expect(unique(media.map((m) => m.id))).toBe(true);
    for (const m of media) {
      expect(m.credit, m.id).toMatch(/Sony Interactive Entertainment/);
      if (m.supplied) expect(m.sourceUrl, m.id).toBeUndefined();
      else expect(m.sourceUrl, m.id).toMatch(/^https:\/\/(store\.steampowered\.com|www\.playstation\.com|store\.playstation\.com|blog\.playstation\.com|sms\.playstation\.com)\//);
      expect(m.width, m.id).toBeGreaterThan(0);
      expect(m.height, m.id).toBeGreaterThan(0);
      expect(existsSync(join(pub, m.src)), m.src).toBe(true);
      expect(existsSync(join(pub, m.src.replace(/\.webp$/, "-sm.webp"))), m.id).toBe(true);
      for (const g of m.games ?? []) expect(gameById[g], `${m.id} → ${g}`).toBeDefined();
      for (const c of m.characters ?? []) expect(characterById[c], `${m.id} → ${c}`).toBeDefined();
      for (const w of m.weapons ?? []) expect(weaponById[w], `${m.id} → ${w}`).toBeDefined();
      for (const l of m.locations ?? []) expect(placeById[l] || realmById[l] || locationById[l] || l === "valhalla", `${m.id} → ${l}`).toBeTruthy();
    }
  });
  it("each character has at most one portrait, and every portrait belongs to a character", () => {
    const portraits = media.filter((m) => m.portrait);
    expect(unique(portraits.map((m) => m.portrait!))).toBe(true);
    for (const m of portraits) expect(characterById[m.portrait!], m.id).toBeDefined();
  });
  it("no two characters share the same portrait picture", () => {
    const hashes = media.filter((m) => m.portrait).map((m) => createHash("sha1").update(readFileSync(join(pub, m.src))).digest("hex"));
    expect(unique(hashes)).toBe(true);
  });
  it("large images ship a 1920 px variant for responsive loading", () => {
    for (const m of media) {
      if (m.md) expect(existsSync(join(pub, m.src.replace(/\.webp$/, "-md.webp"))), m.id).toBe(true);
      if (!m.portrait && m.width > 2000) expect(m.md, m.id).toBe(true);
    }
  });
});

describe("other collections", () => {
  it("greek places, weapons and secrets reference real ids", () => {
    for (const p of greekPlaces) {
      for (const g of p.games) expect(gameById[g], p.id).toBeDefined();
      for (const e of p.events ?? []) expect(eventById[e], `${p.id} → ${e}`).toBeDefined();
      for (const c of p.characters ?? []) expect(characterById[c], `${p.id} → ${c}`).toBeDefined();
    }
    expect(unique(weapons.map((w) => w.id))).toBe(true);
    for (const w of weapons) for (const c of w.characters) expect(characterById[c], `${w.id} → ${c}`).toBeDefined();
    for (const s of secrets) {
      expect(["confirmed", "developer", "myth", "theory"]).toContain(s.label);
      for (const c of s.characters ?? []) expect(characterById[c], `${s.id} → ${c}`).toBeDefined();
      if (s.label === "developer") expect(s.source, `${s.id} needs a source`).toBeDefined();
    }
  });
});
