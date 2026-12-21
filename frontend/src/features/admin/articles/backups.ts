import type { Manuscript } from "../../../models/manuscript";

export type Backup = {key:string;at:number;revision:number;data:Manuscript};
let connection:Promise<IDBDatabase>|undefined;

function open() {
  return connection ??= new Promise<IDBDatabase>((resolve,reject)=>{
    const request = indexedDB.open("arkheon-writer",1);
    request.onupgradeneeded = ()=>{
      request.result.createObjectStore("drafts",{keyPath:"key"}).createIndex("at","at");
    };
    request.onsuccess = ()=>resolve(request.result);
    request.onerror = ()=>reject(request.error);
  });
}

async function run<T>(mode:IDBTransactionMode,action:(store:IDBObjectStore)=>IDBRequest<T>) {
  const db = await open();
  return new Promise<T>((resolve,reject)=>{
    const tx = db.transaction("drafts",mode);
    const request = action(tx.objectStore("drafts"));
    tx.oncomplete = ()=>resolve(request.result);
    tx.onabort = ()=>reject(tx.error);
  });
}

export function countBackups() {
  return run("readwrite",store=>{
    const cutoff = Date.now()-7*86400000;
    const expired = store.index("at").openKeyCursor(IDBKeyRange.upperBound(cutoff,true));
    expired.onsuccess = ()=>{
      const cursor = expired.result;
      if (cursor) { store.delete(cursor.primaryKey); cursor.continue(); }
    };
    return store.index("at").count(IDBKeyRange.lowerBound(cutoff));
  });
}

export const listBackups = ()=>run<Backup[]>("readonly",store=>store.index("at").getAll()).then(rows=>rows.reverse());
export const saveBackup = (entry:Backup)=>run("readwrite",store=>store.put(entry));
export function removeBackup(key:string,at?:number) {
  return run("readwrite",store=>{
    const request = store.get(key);
    // Recovery may be looking at a snapshot from a still-active tab.
    request.onsuccess = ()=>{ if (at===undefined || request.result?.at===at) store.delete(key); };
    return request;
  });
}
