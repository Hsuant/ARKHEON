import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { communityPlugins, pluginFiles } from "./plugins.mjs";
import builtins from "../backend/src/content/plugins.json" with {type:"json"};
import pkg from "../package.json" with {type:"json"};

const { zipSync } = createRequire(new URL("../frontend/package.json",import.meta.url))("fflate");
const files = {};
function include(path) {
  if (!lstatSync(path).isFile()) throw Error("仅允许普通文件 "+path);
  files["arkheon/"+path] = readFileSync(path);
}

function sources(dir) {
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const path = dir+"/"+entry.name;
    if (entry.name.startsWith(".") || entry.name==="node_modules" || path==="frontend/src/plugins/community") continue;
    if (entry.isDirectory()) sources(path);
    else if (/\.(ts|tsx|mjs|cjs|css|md|ps1|svg)$/.test(path) || (path.startsWith("docs/community/") && path.endsWith(".json"))) include(path);
  }
}

for (const file of ["LICENSE","README.md",".gitignore","package.json","start-blog.vbs",
  "frontend/AGENTS.md","frontend/next.config.ts","frontend/postcss.config.mjs","frontend/server.mjs","frontend/response.mjs",
  "backend/src/content/plugins.json"]) include(file);
for (const side of ["backend","frontend"]) {
  for (const name of ["package.json","package-lock.json","tsconfig.json","README.md",".gitignore",".env.example"]) include(side+"/"+name);
  sources(side+"/src");
  sources(side+"/tests");
}
for (const dir of ["frontend/build","backend/docs","docs","scripts","tests"]) sources(dir);
for (const image of ["archive.webp","cover.webp","embedding.webp","feature.webp","footer-rings.svg","toping.png","topics.webp"]) include("frontend/public/"+image);

// Never copy the site's generated registry, npm lock or local plugin sources.
const examples = communityPlugins("frontend/src/plugins/examples",builtins);
for (const {id} of examples) include("frontend/src/plugins/examples/"+id+"/plugin.json");
include("frontend/src/themes/examples/arkheon-theme-minimal.json");
for (const [path,text] of Object.entries(pluginFiles(builtins,[],[],examples))) files["arkheon/"+path] = Buffer.from(text);
if (builtins.some(p=>p.source!=="builtin")) throw Error("内置清单中不应包含社区插件。");

mkdirSync("release",{recursive:true});
const path = "release/ARKHEON-"+pkg.version+"-source.zip";
writeFileSync(path,zipSync(files,{level:6}));
console.log(path+" · "+Object.keys(files).length+" 个文件");
