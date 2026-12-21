import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "../backend/src/storage/database.ts";
import { postPage, savePost } from "../backend/src/services/articlesService.ts";
import { searchSite } from "../backend/src/sources/search.ts";
import { writePost } from "../backend/src/http/posts.ts";

using temp = mkdtempDisposableSync(join(tmpdir(),"arkheon-benchmark-"));
for (const key of Object.keys(process.env)) if (key.startsWith("ARKHEON_")) delete process.env[key];
process.env.ARKHEON_DATA_DIR = temp.path;

const sample = i=>({
  id:"bench"+i,title:"测试文章"+i,topic:"随笔",author:"作者",category:"技术",tags:"标签,技术",
  summary:"摘要".repeat(30),date:"2026-12-01",cover:"",
  markdown:"## 小节\n\n"+"这是用于博客系统性能测试的一段内容，测试结果只代表模拟数据。".repeat(70),
});

async function measure(run) {
  const times = [];
  let bytes;
  for (let i=0;i<9;i++) {
    const start = performance.now();
    bytes = Buffer.byteLength(JSON.stringify(await run()));
    if (i>=2) times.push(performance.now()-start);
  }
  return {medianMs:Number(times.sort((a,b)=>a-b)[3].toFixed(2)),bytes};
}

const db = database();
try {
  let count = 0, revision = 1;
  for (const max of [100,1000,3000]) {
    while (count<max) savePost(sample(count++),0,"publish");
    const data = sample(0);
    console.log({
      count,chars:data.markdown.length,
      empty:await measure(()=>searchSite("")),
      noMatch:await measure(()=>searchSite("no_result_92345")),
      common:await measure(()=>searchSite("性能测试")),
      short:await measure(()=>searchSite("未见")),
      list:await measure(()=>postPage(new URLSearchParams())),
      save:await measure(()=>writePost(data,revision++,"draft")),
    });
  }
} finally {
  db.close();
}
