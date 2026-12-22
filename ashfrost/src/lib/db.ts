/** Files the visitor adds. They stay in this browser (IndexedDB) and are never uploaded. */
export type Store = "music" | "images";

const request = <T,>(r: IDBRequest<T>) => new Promise<T>((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });

async function open(name: Store, mode: IDBTransactionMode) {
  const r = indexedDB.open("ashfrost", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("music"); r.result.createObjectStore("images"); };
  return (await request(r)).transaction(name, mode).objectStore(name);
}

export async function dbGet<T>(name: Store, key: string): Promise<T | undefined> {
  try { return (await request((await open(name, "readonly")).get(key))) as T | undefined; }
  catch { return undefined; }
}

/** Saves a value, or removes it when undefined. False means the browser refused to store it. */
export async function dbPut(name: Store, key: string, value: unknown): Promise<boolean> {
  try {
    const s = await open(name, "readwrite");
    if (value === undefined) await request(s.delete(key));
    else await request(s.put(value, key));
    return true;
  } catch { return false; }
}
