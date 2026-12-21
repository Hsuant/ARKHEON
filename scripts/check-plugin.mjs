import { readFileSync } from "node:fs";
import { validateCatalog } from "../backend/src/domain/manifest.ts";
import { packages as catalog } from "../backend/src/domain/plugins.ts";

const file = process.argv[2];
const candidate = file && JSON.parse(readFileSync(file,"utf8"));
if (file && candidate?.source!=="community") throw Error("提交的插件必须标记为 community。");
const entries = validateCatalog(file ? [...catalog,candidate] : catalog);
console.log(file ? "清单校验通过 "+candidate.id : "本地清单校验通过 "+entries.length);
