/** Progress in the browser. Works without storage too: then it lasts until the page is closed. */
import { EVENTS, levelOf } from "../data/career.js";

const KEY = "razryad.v1";
const fresh = () => ({
  rep: 0, stars: {}, won: [], car: "osa", looks: {}, mods: [], seen: {}, best: {},
  set: { quality: "auto", music: 0.55, sfx: 0.8, assist: true, shake: 1, camera: 0, blur: true, dyn: true, hud: true },
});
let data = fresh();
try {
  const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
  if (raw) data = { ...fresh(), ...raw, set: { ...fresh().set, ...raw.set } };
} catch {
  /* Private windows may refuse storage. */
}
export const save = data;
export function store() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* Nothing to do: the game goes on without saving. */
  }
}
export const totalStars = () => Object.entries(data.stars).reduce((s, [id, n]) => s + (EVENTS[id] && !EVENTS[id].boss ? n : 0), 0);
export const level = () => levelOf(data.rep);
export const lookOf = (id) => data.looks[id] ?? { color: 0, livery: 0, rim: 0 };
export function wipe() {
  const set = data.set;
  for (const k of Object.keys(data)) delete data[k];
  Object.assign(data, fresh(), { set });
  store();
}
