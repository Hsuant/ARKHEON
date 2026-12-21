import { database } from "./database.ts";

export function logActivity(area:string,action:string,detail:string) {
  const db = database();
  db.prepare("INSERT INTO activity(at,area,action,detail) VALUES(?,?,?,?)")
    .run(Date.now(),area,action,detail.slice(0,100));
  db.exec("DELETE FROM activity WHERE id <= (SELECT max(id)-100 FROM activity)");
}
