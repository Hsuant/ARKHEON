import { filterLimit, wordLimit } from "../contracts/comments.ts";

const fold = (text:string)=>text.normalize("NFKC").toLowerCase().replace(/\s+/gu," ")
  .replace(/(?<=\p{Script=Han})[ ·]+(?=\p{Script=Han})/gu,"");
const latin = /[\p{Script=Latin}\d_]/u;

export function parseWords(input:unknown) {
  if (typeof input!=="string") return;
  const words = new Map<string,string>();
  for (const line of input.replace(/\r\n?/g,"\n").split("\n")) {
    if (/[\p{C}\p{Default_Ignorable_Code_Point}\p{Zl}\p{Zp}]/u.test(line)) return;
    const word = line.trim();
    if (!word) continue;
    const key = fold(word);
    if (word.length>wordLimit || key.length>wordLimit || (key.match(/[\p{L}\p{N}]/gu)?.length ?? 0)<2) return;
    if (!words.has(key)) words.set(key,word);
    if (words.size>filterLimit) return;
  }
  return Array.from(words.values()).join("\n");
}

export function matchesFilter(words:string,value:string) {
  if (!words) return false;
  const text = fold(value);
  return words.split("\n").some(line=>{
    const term = fold(line);
    if (!term) return false;
    // Literal search only. A short Latin word must not match inside a longer identifier.
    for (let i=text.indexOf(term);i>=0;i=text.indexOf(term,i+1)) {
      if (latin.test(term[0]) && latin.test(text[i-1] ?? "")) continue;
      if (latin.test(term.at(-1)!) && latin.test(text[i+term.length] ?? "")) continue;
      return true;
    }
    return false;
  });
}

export function spam(value:string,name="") {
  const text = fold(value).replace(/\s/g,"");
  if (text.length>=40 && /^(.{2,16})\1{7,}$/u.test(text)) return true;
  const promotion = /刷单返利|日赚\d+|代开发票|领取佣金|稳赚不赔|高薪兼职|免费领红包|博彩开户|贷款秒批|加群领福利/u;
  const contact = /(?:微信号?|加微|加v|\+v|vx|qq[群号]?|联系(?:我)?|电话)[:：]?([a-z][a-z0-9_-]{5,19}|\d{5,12})(?![a-z0-9_-])/u;
  const combined = fold(name).replace(/\s/g,"")+"\n"+text;
  return promotion.test(combined) && contact.test(combined);
}
