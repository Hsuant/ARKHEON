import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { databasePath } from "./database.ts";

export function siteContent<T>(name:"issue"|"backlist"|"profile"|"settings"|"market",fallback:T):T {
  const file = join(dirname(databasePath()),"content",name+".json");
  return existsSync(file) ? JSON.parse(readFileSync(file,"utf8")) : fallback;
}
