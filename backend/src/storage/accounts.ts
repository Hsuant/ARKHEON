import { database, hasDatabase, transaction } from "./database.ts";

export function configured() {
  return hasDatabase() && !!database().prepare("SELECT 1 FROM administrator").get();
}

export function accountStatus() {
  if (hasDatabase()) return database().prepare("SELECT username,mustReset FROM administrator").get();
}

export function replaceAccount(salt:string,hash:string,reset:boolean) {
  const db = database();
  transaction(()=>{
    if (configured() && !reset) throw new Error("管理员已存在。需要重置时请使用 --reset。");
    db.prepare("INSERT OR REPLACE INTO administrator (id,salt,hash,mustReset) VALUES (1,?,?,1)").run(salt,hash);
    db.exec("DELETE FROM sessions");
  });
}

export function reserveAttempt(now:number) {
  // Reserve an attempt before the asynchronous password check, including concurrent requests.
  return database().prepare(`UPDATE administrator SET
    attempts=CASE WHEN retry<=? THEN 1 ELSE attempts+1 END,
    retry=CASE WHEN retry<=? THEN ? ELSE retry END
    WHERE attempts<5 OR retry<=? RETURNING username,salt,hash,mustReset`).get(now,now,now+60000,now);
}

export function clearAttempts(hash:string) {
  return database().prepare("UPDATE administrator SET attempts=0,retry=0 WHERE hash=?").run(hash).changes;
}

export function updateAccount(previous:string,username:string,salt:string,hash:string,initial:boolean) {
  return transaction(()=>{
    const result = database().prepare(`UPDATE administrator SET username=?,salt=?,hash=?,mustReset=0,attempts=0,retry=0
      WHERE mustReset=? AND hash=?`).run(username,salt,hash,Number(initial),previous);
    if (result.changes) database().exec("DELETE FROM sessions");
    return !!result.changes;
  });
}

export function issueSession(digest:string,hash:string,now:number,expires:number) {
  const db = database();
  db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  const issued = db.prepare("INSERT INTO sessions SELECT ?,? FROM administrator WHERE hash=?")
    .run(digest,expires,hash);
  return !!issued.changes;
}

export function sessionAccount(digest:string,initial:boolean) {
  return database().prepare(`SELECT username,salt,hash,mustReset FROM sessions CROSS JOIN administrator
    WHERE digest=? AND expires>? AND mustReset=?`).get(digest,Date.now(),Number(initial));
}

export function deleteSession(digest:string) {
  database().prepare("DELETE FROM sessions WHERE digest=?").run(digest);
}
