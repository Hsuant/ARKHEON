import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)),"..");
const runtimeDir = join(root,".arkheon","run");
const logDir = join(root,".arkheon","logs");
const stateFile = join(runtimeDir,"services.json");
const isWindows = process.platform==="win32";
const nextCli = join(root,"frontend","node_modules","next","dist","bin","next");
const services = [
  {
    id:"api",
    name:"后端",
    port:4000,
    url:"http://127.0.0.1:4000/healthz",
    cwd:join(root,"backend"),
    script:join(root,"backend","src","server.ts"),
    args:["--env-file-if-exists=.env.local",join(root,"backend","src","server.ts")],
  },
  {
    id:"web",
    name:"前端",
    port:3000,
    url:"http://127.0.0.1:3000/",
    cwd:join(root,"frontend"),
    script:join(root,"frontend","server.mjs"),
    args:[join(root,"frontend","server.mjs")],
  },
];

const sleep = ms=>new Promise(resolve=>setTimeout(resolve,ms));
const [api,web] = services;

function needsBuild() {
  const built = statSync(join(web.cwd,".next","BUILD_ID"),{throwIfNoEntry:false});
  if (!built) return true;
  function newer(path) {
    const info = statSync(path,{throwIfNoEntry:false});
    if (!info) return false;
    if (info.mtimeMs>built.mtimeMs) return true;
    return info.isDirectory() && readdirSync(path).some(name=>newer(join(path,name)));
  }
  return ["src","build","plugins","public","package.json","package-lock.json","next.config.ts","postcss.config.mjs","tsconfig.json",
    ".env",".env.local",".env.production",".env.production.local"].some(name=>newer(join(web.cwd,name)));
}

function readState() {
  try {
    return JSON.parse(readFileSync(stateFile,"utf8"));
  } catch {
    return null;
  }
}

function writeState(state) {
  mkdirSync(runtimeDir,{recursive:true});
  writeFileSync(stateFile,JSON.stringify(state,null,2)+"\n");
}

function isAlive(pid) {
  try {
    process.kill(pid,0);
    return true;
  } catch (error) {
    return error.code==="EPERM";
  }
}

function isManaged(service,entry) {
  if (!entry||!Number.isSafeInteger(entry.pid)||!isAlive(entry.pid)) return false;
  try {
    let commandLine;
    if (isWindows) {
      const result = spawnSync("powershell.exe",[
        "-NoProfile","-NonInteractive","-Command",
        `(Get-CimInstance Win32_Process -Filter "ProcessId = ${entry.pid}").CommandLine`,
      ],{encoding:"utf8",windowsHide:true,timeout:5000});
      if (result.status!==0) return false;
      commandLine = result.stdout;
    } else {
      commandLine = readFileSync(`/proc/${entry.pid}/cmdline`,"utf8");
    }
    return commandLine.toLowerCase().includes(service.script.toLowerCase()) ||
      (service.id==="web" && commandLine.toLowerCase().includes(nextCli.toLowerCase()) && commandLine.includes("start"));
  } catch {
    return false;
  }
}

function logPath(service) {
  return join(logDir,`${service.id}.log`);
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function requireFreePort(service) {
  await new Promise((resolve,reject)=>{
    const server = createServer();
    server.once("error",error=>{
      reject(error.code==="EADDRINUSE"
        ? new Error(`${service.name}端口 ${service.port} 已被占用，请先停止占用该端口的程序。`)
        : error);
    });
    server.listen({host:"127.0.0.1",port:service.port,exclusive:true},()=>server.close(resolve));
  });
}

async function probe(service) {
  try {
    const response = await fetch(service.url,{redirect:"manual",signal:AbortSignal.timeout(2000)});
    await response.body?.cancel();
    return response.status;
  } catch {
    return null;
  }
}

function killTree(pid) {
  if (isWindows) {
    spawnSync("taskkill",["/PID",String(pid),"/T","/F"],{stdio:"ignore",windowsHide:true});
  } else {
    try {
      process.kill(-pid,"SIGTERM");
    } catch {}
  }
}

async function stopTracked(state) {
  const entries = services.map(service=>state?.services?.[service.id]).filter((entry,index)=>isManaged(services[index],entry));
  for (const entry of entries.reverse()) killTree(entry.pid);
  for (let attempt=0;attempt<20&&entries.some(entry=>isAlive(entry.pid));attempt++) await sleep(100);
  rmSync(stateFile,{force:true});
  return entries.length;
}

function printLogTail(service) {
  const file = logPath(service);
  if (!existsSync(file)) return;
  const lines = readFileSync(file,"utf8").trimEnd().split(/\r?\n/).slice(-20);
  if (lines.length) console.error(`--- ${service.name}日志 ${file} ---\n${lines.join("\n")}`);
}

function launch(service,file) {
  appendFileSync(file,`\n[${new Date().toISOString()}] 启动 ${service.name}\n`);
  if (!isWindows) {
    const fd = openSync(file,"a");
    const child = spawn(process.execPath,service.args,{
      cwd:service.cwd,
      env:{...process.env,NO_COLOR:"1"},
      stdio:["ignore",fd,fd],
      detached:true,
    });
    closeSync(fd);
    if (!child.pid) throw new Error(`${service.name}启动失败。`);
    child.unref();
    return {pid:child.pid,child};
  }

  const quote = value=>`"${value}"`;
  const cmd = process.env.ComSpec||join(process.env.SystemRoot,"System32","cmd.exe");
  const commandLine = `${quote(cmd)} /d /s /c "${[process.execPath,...service.args].map(quote).join(" ")} >> ${quote(file)} 2>&1"`;
  const result = spawnSync("powershell.exe",[
    "-NoProfile","-NonInteractive","-ExecutionPolicy","Bypass",
    "-File",join(root,"scripts","launch-hidden.ps1"),
    "-CommandLine",commandLine,
    "-WorkingDirectory",service.cwd,
  ],{encoding:"utf8",windowsHide:true,timeout:20000});
  if (result.error) throw new Error(`${service.name}启动失败：${result.error.message}`);
  if (result.status!==0) throw new Error(`${service.name}启动失败：${result.stderr.trim()||`退出码 ${result.status}`}`);
  const pid = Number(result.stdout.trim());
  if (!Number.isSafeInteger(pid)||pid<=0) throw new Error(`${service.name}启动失败：未取得进程号。`);
  return {pid};
}

async function waitReady(service,{pid,child}) {
  const deadline = Date.now()+60000;
  while (true) {
    if ((child&&(child.exitCode!==null||child.signalCode!==null))||!isAlive(pid)) {
      const reason = child?.exitCode??child?.signalCode??"未知";
      throw new Error(`${service.name}进程提前退出（退出码 ${reason}）。`);
    }
    if (await probe(service)===200) return;
    if (Date.now()>=deadline) throw new Error(`等待${service.name}就绪超时（60 秒）。`);
    await sleep(300);
  }
}

function buildWeb(file) {
  const result = spawnSync(process.execPath,[nextCli,"build","--webpack"],{
    cwd:web.cwd,encoding:"utf8",windowsHide:true,stdio:file?"pipe":"inherit",
  });
  if (file) appendFileSync(file,(result.stdout ?? "")+(result.stderr ?? ""));
  if (result.error) throw result.error;
  if (result.status!==0) throw new Error("前端静态页面构建失败。");
}

async function build() {
  if (isManaged(web,readState()?.services?.web)) throw new Error("前端正在运行，请用 npm restart 更新整站。");
  const env = {...process.env};
  createRequire(nextCli)("@next/env").loadEnvConfig(web.cwd);
  const origin = process.env.ARKHEON_API_ORIGIN || "http://127.0.0.1:4000";
  if (origin!==new URL(api.url).origin || await probe(api)===200) return buildWeb();

  await requireFreePort(api);
  console.log("构建期间临时启动后端…");
  const child = spawn(process.execPath,api.args,{cwd:api.cwd,env,stdio:"inherit",windowsHide:true});
  try {
    await waitReady(api,{pid:child.pid,child});
    buildWeb();
  } finally {
    if (child.exitCode===null && child.signalCode===null) child.kill();
  }
}

async function start() {
  const previous = readState();
  const running = services.map(service=>previous?.services?.[service.id]).filter((entry,index)=>isManaged(services[index],entry));
  if (running.length===services.length) {
    console.log(`ARKHEON 已在后台运行（PID ${running.map(entry=>entry.pid).join("、")}）。`);
    if (needsBuild()) console.log("前端文件有更新，请运行 npm restart 重新构建并启动。");
    return;
  }
  if (running.length) {
    console.log("清理上次未完全退出的服务…");
    await stopTracked(previous);
  }
  if (!existsSync(join(root,"backend","node_modules"))||!existsSync(nextCli)) {
    throw new Error("未找到项目依赖，请先在根目录运行 npm run setup。");
  }
  const check = spawnSync(process.execPath,["scripts/plugins.mjs"],{cwd:root,stdio:"inherit",windowsHide:true});
  if (check.status!==0) throw new Error("插件注册校验失败，请运行 npm run plugins:check 查看详情。");
  for (const service of services) await requireFreePort(service);

  mkdirSync(logDir,{recursive:true});
  const state = {services:{},startedAt:new Date().toISOString()};
  try {
    for (const service of services) {
      const file = logPath(service);
      if (service.id==="web" && needsBuild()) buildWeb(file);
      const launched = launch(service,file);
      state.services[service.id] = {pid:launched.pid,name:service.name,log:file};
      writeState(state);
      await waitReady(service,launched);
    }
  } catch (error) {
    await stopTracked(state);
    for (const service of services) printLogTail(service);
    throw error;
  }

  console.log("ARKHEON 已在后台启动。");
  for (const service of services) console.log(`${service.name}  ${service.url.replace(/\/healthz$/,"")}  PID ${state.services[service.id].pid}`);
  console.log(`日志目录：${logDir}`);
}

async function stop() {
  const state = readState();
  const stopped = await stopTracked(state);
  rmSync(stateFile,{force:true});
  console.log(stopped ? `已停止 ARKHEON 后台服务（${stopped} 个进程组）。` : "ARKHEON 当前没有后台服务。");
}

async function status() {
  const state = readState();
  let healthy = true;
  for (const service of services) {
    const entry = state?.services?.[service.id];
    if (!isManaged(service,entry)) {
      healthy = false;
      console.log(`${service.name}  未运行`);
      continue;
    }
    const code = await probe(service);
    const available = code!==null&&(service.id==="api"?code===200:code<500);
    if (!available) healthy = false;
    console.log(`${service.name}  ${available?"运行中":"进程存在但暂未响应"}  ${service.url.replace(/\/healthz$/,"")}  PID ${entry.pid}`);
  }
  if (!healthy) process.exitCode = 1;
}

function logs() {
  const requested = process.argv[3];
  const selected = requested?services.filter(service=>service.id===requested):services;
  if (!selected.length) throw new Error(`未知服务 ${requested}，可选 api 或 web。`);
  for (const service of selected) {
    const file = logPath(service);
    console.log(`--- ${service.name} ${file} ---`);
    if (!existsSync(file)) {
      console.log("暂无日志。");
      continue;
    }
    const lines = readFileSync(file,"utf8").trimEnd().split(/\r?\n/).slice(-30);
    console.log(lines.join("\n"));
  }
}

const actions = {start,stop,status,logs,build};
const action = process.argv[2];
if (!Object.hasOwn(actions,action)) {
  fail("用法：node scripts/blog.mjs <start|stop|status|logs|build>");
} else {
  try {
    await actions[action]();
  } catch (error) {
    fail(error.message);
  }
}
