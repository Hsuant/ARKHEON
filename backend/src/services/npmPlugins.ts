import { execFile } from "node:child_process";
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { parse } from "acorn";
import { databasePath } from "../storage/database.ts";
import { siteContent } from "../storage/content.ts";
import { bundled, initialPlugins, install, parsePlugins, usePackages, type Manifest } from "../domain/plugins.ts";
import { validateCatalog } from "../domain/manifest.ts";
import { RevisionConflict } from "../domain/conflict.ts";
import { commit, edition, published } from "./documentsService.ts";

type Module = {name:string;version:string;manifest:Manifest;code:string};
const root = ()=>join(dirname(databasePath()),"plugins");
const run = promisify(execFile);
let current:Module[] = [];
let stamp = "";
let retryAfter = 0;
let busy = false;
export let npmError = "";

export function packageSpec(spec:unknown) {
  const match = typeof spec==="string" && spec.length<=240 &&
    /^((?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*)(?:@(\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?))?$/.exec(spec);
  if (!match) throw Error("请填写 npm 包名，可附加完整版本号，例如 @studio/paper@1.2.0。");
  return {name:match[1],version:match[2]};
}

export function preparePlugins() {
  const dir = root();
  mkdirSync(dir,{recursive:true,mode:0o700});
  if (!lstatSync(dir).isDirectory()) throw Error("请使用独立的本地插件目录。");
  for (const [name,content] of [["package.json",'{"private":true,"type":"module"}\n'],[".npmrc","ignore-scripts=true\nsave-exact=true\n"]]) {
    if (!existsSync(join(dir,name))) writeFileSync(join(dir,name),content,{flag:"wx"});
  }
}

function read(dir:string,name:string,limit=65536) {
  const path = join(dir,name);
  const stat = lstatSync(path,{throwIfNoEntry:false});
  if (!stat?.isFile() || stat.size>limit) throw Error("插件缺少有效的 "+name+" 或文件过大。");
  return readFileSync(path,"utf8");
}

function readModules(dir:string):Module[] {
  if (!existsSync(join(dir,"package.json"))) return [];
  const dependencies = JSON.parse(read(dir,"package.json")).dependencies ?? {};
  return Object.keys(dependencies).sort().map(name=>{
    if (packageSpec(name).name!==name) throw Error("插件包名无效。");
    let folder = dir;
    for (const part of ["node_modules",...name.split("/")]) {
      folder = join(folder,part);
      if (!lstatSync(folder,{throwIfNoEntry:false})?.isDirectory()) throw Error("请检查 "+name+" 的安装目录。");
    }
    const pkg = JSON.parse(read(folder,"package.json"));
    if (pkg.name!==name || typeof pkg.version!=="string" || !packageSpec(name+"@"+pkg.version).version)
      throw Error("npm 包名或版本不匹配。");
    const manifest = JSON.parse(read(folder,"plugin.json"));
    if (manifest?.source!=="community") throw Error("请安装 ARKHEON 社区插件。");
    if (manifest.kind==="block") throw Error("页面模块需要审核源码并重新构建。");
    const entry = pkg.main ?? "index.js";
    if (typeof entry!=="string" || !/^(?:\.\/)?(?:[\w-]+\/)*[\w.-]+\.m?js$/.test(entry))
      throw Error("插件入口必须是包内浏览器模块。");
    let base = folder;
    for (const part of entry.split("/").slice(0,-1)) {
      base = join(base,part);
      if (!lstatSync(base).isDirectory()) throw Error("插件入口路径无效。");
    }
    const code = read(folder,entry,2*1024*1024);
    const program = parse(code,{ecmaVersion:"latest",sourceType:"module"});
    if (program.body.some(n=>n.type==="ImportDeclaration" || ("source" in n && n.source)) ||
        !program.body.some(n=>n.type==="ExportDefaultDeclaration" ||
          n.type==="ExportNamedDeclaration" && n.specifiers.some(s=>s.exported.type==="Identifier" && s.exported.name==="default")))
      throw Error("请提供自包含、带默认导出的浏览器 ES 模块。");
    return {name,version:pkg.version,manifest,code};
  });
}

function signature() {
  return root()+["package.json","package-lock.json"].map(file=>{
    const info = lstatSync(join(root(),file),{throwIfNoEntry:false});
    return info && [info.size,info.mtimeMs,info.ino];
  }).join(":");
}

function catalog(modules:Module[]) {
  for (const mod of modules) {
    const old = current.find(p=>p.name===mod.name);
    if (old && (old.manifest.id!==mod.manifest.id || old.manifest.kind!==mod.manifest.kind))
      throw Error("更新不能更换插件 ID 或类型。");
  }
  return validateCatalog([...bundled,...modules.map(p=>p.manifest)]);
}

// npm can rewrite both files during an install. Only expose a complete, valid snapshot.
export function refreshNpm(force=false) {
  const next = signature();
  if (busy || (!force && next===stamp && Date.now()<retryAfter)) return;
  try {
    const modules = readModules(root());
    const registry = catalog(modules);
    if (current.length || modules.length) {
      const state = edition("plugins",initialPlugins);
      parsePlugins(state.draft,registry);
      parsePlugins(state.published,registry);
    }
    usePackages(registry);
    current = modules;
    stamp = next;
    retryAfter = Infinity;
    npmError = "";
  } catch (error) {
    stamp = next;
    retryAfter = Date.now()+5000;
    npmError = message(error);
  }
}

function message(error:unknown) {
  return error instanceof Error && error.constructor===Error && !("code" in error)
    ? error.message : "插件文件无效或 npm 操作失败，请检查包名、版本与网络。";
}

export function runtimePackages() {
  return current.map(({name,version,manifest})=>({name,version,id:manifest.id}));
}

export function marketCatalog(installed:{name:string}[]) {
  try {
    const entries = siteContent<unknown>("market",[]);
    if (!Array.isArray(entries)) throw Error();
    const seen = new Set<string>();
    const market:{spec:string;label:string;description:string}[] = [];
    for (const {spec,label,description} of entries) {
      const {name,version} = packageSpec(spec);
      if (!version || seen.has(name) || typeof label!=="string" || !label.trim() || label.length>80 ||
          typeof description!=="string" || !description.trim() || description.length>500) throw Error();
      seen.add(name);
      if (!installed.some(p=>p.name===name)) market.push({spec,label,description});
    }
    return {market};
  } catch {
    return {market:[],marketError:"无法读取推荐插件，请检查站点 content/market.json 中的包名、版本和说明。"};
  }
}

export function pluginModule(id:string|null,preview=false) {
  const mod = current.find(p=>p.manifest.id===id);
  if (!mod || (!preview && !published("plugins")?.[mod.manifest.id]?.enabled)) return new Response(null,{status:404});
  return new Response(mod.code,{headers:{"Content-Type":"text/javascript; charset=utf-8","Cache-Control":"private, no-store"}});
}

export async function changePackage(action:string,spec:string,revision?:number,local=false) {
  if (busy) throw Error("有其他安装任务正在执行。");
  if (!["install","update","remove"].includes(action)) throw Error("不支持的 npm 操作。");
  const archive = local && action==="install" && spec.endsWith(".tgz");
  const {name,version} = archive ? {name:"",version:""} : packageSpec(spec);
  preparePlugins();
  refreshNpm(true);
  const old = current.find(p=>p.name===name);
  if (action!=="remove" && npmError) throw Error(npmError);
  if (!archive && action==="install" && old) throw Error("包已安装，请使用更新。");
  if (action==="update" && !old) throw Error("没有找到已安装的包。");
  const dir = root();
  const managed = ["package.json","package-lock.json",".npmrc","node_modules"];
  if (readdirSync(dir).some(file=>!managed.includes(file))) throw Error("插件目录包含其他文件，请先移出。");
  if (action==="remove" && !old && !Object.hasOwn(JSON.parse(read(dir,"package.json")).dependencies ?? {},name))
    throw Error("没有找到已安装的包。");
  const start = signature();
  const stage = mkdtempSync(dir+"-stage-");
  const prior = stage+"-old";
  busy = true;
  try {
    for (const file of ["package.json","package-lock.json",".npmrc"]) {
      if (existsSync(join(dir,file))) copyFileSync(join(dir,file),join(stage,file));
    }
    const bin = dirname(process.execPath);
    const cli = [process.env.npm_execpath,join(bin,"node_modules/npm/bin/npm-cli.js"),join(bin,"../lib/node_modules/npm/bin/npm-cli.js"),"/usr/share/nodejs/npm/bin/npm-cli.js"]
      .find((file):file is string=>!!file && existsSync(file));
    if (!cli) throw Error("服务端未找到 npm CLI。");
    const target = archive ? resolve(spec) : action==="remove" ? name : name+"@"+(version ?? "latest");
    const {PATH,SystemRoot,TEMP,TMP,HOME,USERPROFILE,npm_config_registry} = process.env;
    await run(process.execPath,[cli,action==="remove" ? "uninstall" : "install","--ignore-scripts","--save-exact","--no-audit","--no-fund",
      "--fetch-retries=0","--fetch-timeout=20000","--",target],{
      cwd:stage,windowsHide:true,timeout:35000,env:{PATH,SystemRoot,TEMP,TMP,HOME,USERPROFILE,npm_config_registry},
    });
    const modules = readModules(stage);
    if (action==="remove" && modules.some(p=>p.name===name)) throw Error("卸载失败，已保留原目录。");
    const registry = catalog(modules);
    const mod = modules.find(p=>archive ? !current.some(c=>c.name===p.name) : p.name===name);
    if (action!=="remove" && !mod) throw Error("未找到新的插件入口。");
    if (mod && version && mod.version!==version) throw Error("实际安装版本与指定版本不一致。");
    const state = edition("plugins",initialPlugins);
    if (signature()!==start || readdirSync(dir).some(file=>!managed.includes(file)) ||
        (revision!==undefined && state.revision!==revision)) throw new RevisionConflict("插件已变更，请刷新后再试。");
    const draft = {...state.draft};
    const live = {...state.published};
    let publish = false;
    if (action==="install" && mod) draft[mod.manifest.id]=install(mod.manifest.versions[0]);
    if (action==="remove" && old) {
      const id = old.manifest.id;
      publish = !!live[id];
      delete draft[id];
      delete live[id];
      if (publish && JSON.stringify(draft)!==JSON.stringify(live)) throw Error("请先发布或还原其他插件的草稿。");
    }
    parsePlugins(draft,registry);
    parsePlugins(live,registry);
    renameSync(dir,prior);
    try {
      renameSync(stage,dir);
      // Keep the removed manifest available while commit clears its media references.
      if (action!=="remove") usePackages(registry);
      if (publish || JSON.stringify(draft)!==JSON.stringify(state.draft)) commit("plugins",state.revision,draft,publish);
      usePackages(registry);
    } catch (err) {
      usePackages(catalog(current));
      if (existsSync(dir)) renameSync(dir,stage);
      renameSync(prior,dir);
      throw err;
    }
    current = modules;
    npmError = "";
    stamp = signature();
    retryAfter = Infinity;
    try { rmSync(prior,{recursive:true,force:true}); }
    catch { console.warn("旧插件目录暂时被占用，已保留。"); }
    return {id:mod?.manifest.id,version:mod?.version};
  } catch (err) {
    if (err instanceof RevisionConflict) throw err;
    throw Error(message(err));
  } finally {
    busy = false;
    rmSync(stage,{recursive:true,force:true});
  }
}
