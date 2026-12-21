import { copyFileSync, mkdirSync, readFileSync, readdirSync } from "node:fs";

const source = new URL("../backend/src/contracts/",import.meta.url);
const target = new URL("../frontend/src/contracts/",import.meta.url);
const sync = process.argv.includes("--sync");
const read = file=>readFileSync(file,"utf8").replaceAll("\r\n","\n");
const names = readdirSync(source);
if (sync) mkdirSync(target,{recursive:true});
const copies = readdirSync(target);
for (const name of names) {
  const original = new URL(name,source);
  const copy = new URL(name,target);
  if (sync) copyFileSync(original,copy);
  else if (!copies.includes(name) || read(original)!==read(copy))
    throw Error(name+" 契约不一致，请运行 npm run contracts:sync");
}
for (const name of copies) {
  if (!names.includes(name)) throw Error("请核对前端多余的契约文件 "+name);
}
