import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const article = (id,chapter,title,paragraph,note)=>({
  id,title,summary:"摘要",date:"2026-01-01",topic:"测试",tags:["Transformer"],
  chapters:[{id:chapter,title,paragraphs:[paragraph],note}],
});
export const fixtures = [
  article("attention","context","两种语境","试着补完苹果。","测试旁注"),
  article("causal-mask","normalize","夹角","单位圆。","测试旁注"),
  {...article("encoding","position","位置","编码。","RoPE"),tags:[]},
];

export function writeFixtures(dir) {
  const folder = join(dir,"content");
  mkdirSync(folder);
  writeFileSync(join(folder,"issue.json"),JSON.stringify({volume:"01",year:"2026",title:"测试",intro:"测试",articles:fixtures.slice(0,1)}));
  writeFileSync(join(folder,"backlist.json"),JSON.stringify(fixtures.slice(1)));
}
