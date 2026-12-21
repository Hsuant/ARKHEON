import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { changePackage } from "./services/npmPlugins.ts";

const [action,spec,...extra] = process.argv.slice(2);
try {
  if (!spec || extra.length) throw Error("请传入一个 npm 插件包名或安装包路径。");
  const target = spec.endsWith(".tgz") ? resolve(spec) : spec;
  process.chdir(fileURLToPath(new URL("../",import.meta.url)));
  const result = await changePackage(action,target,undefined,true);
  console.log(action==="remove" ? "插件包已卸载。" : result.id+" @ "+result.version+(action==="install" ? " 已加入草稿，请在后台预览并发布。" : " 已更新。"));
} catch (error) {
  console.error(error instanceof Error ? error.message : "插件操作失败。");
  process.exitCode=1;
}
