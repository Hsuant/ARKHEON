import { database, hasDatabase, transaction } from "./database.ts";

export function configured() {
  return hasDatabase() && !!database().prepare("SELECT 1 FROM administrator").get();
}

export function replaceAccount(salt:string,hash:string,reset:boolean) {
  const db = database();
  transaction(()=>{
    if (configured() && !reset) throw new Error("管理员已存在。需要重置时请使用 --reset。");
    db.prepare("INSERT OR REPLACE INTO administrator (id,salt,hash) VALUES (1,?,?)").run(salt,hash);
    db.exec("DELETE FROM sessions");
  });
}

export function reserveAttempt(now:number) {
  // Reserve an attempt before the asynchronous password check, including concurrent requests.
  return database().prepare(`UPDATE administrator SET
    attempts=CASE WHEN retry<=? THEN 1 ELSE attempts+1 END,
    retry=CASE WHEN retry<=? THEN ? ELSE retry END
    WHERE attempts<5 OR retry<=? RETURNING salt,hash`).get(now,now,now+60000,now);
}

export function issueSession(digest:string,hash:string,now:number,expires:number) {
  const db = database();
  db.prepare("DELETE FROM sessions WHERE expires<=?").run(now);
  const issued = db.prepare("INSERT INTO sessions SELECT ?,? FROM administrator WHERE hash=?")
    .run(digest,expires,hash);
  if (issued.changes) db.prepare("UPDATE administrator SET attempts=0,retry=0").run();
  return !!issued.changes;
}

export function sessionExists(digest:string) {
  return !!database().prepare("SELECT 1 FROM sessions WHERE digest=? AND expires>?").get(digest,Date.now());
}

export function deleteSession(digest:string) {
  database().prepare("DELETE FROM sessions WHERE digest=?").run(digest);
}
