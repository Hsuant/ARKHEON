import { marked, type Token, type Tokens } from "marked";
import type { Chapter } from "../contracts/article.ts";

function plain(tokens:Token[]):string {
  return tokens.map(t=>{
    if (t.type==="table") return [t.header,...t.rows].flat().map((c:Tokens.TableCell)=>plain(c.tokens)).join(" ");
    if (t.type==="list") return t.items.map((item:Tokens.ListItem)=>plain(item.tokens)).join(" ");
    if (t.type==="br" || t.type==="space") return " ";
    if (t.type==="image") return t.text || "图片";
    if ("tokens" in t && t.tokens) return plain(t.tokens);
    return "text" in t ? t.text : "";
  }).join("");
}

export type ParsedChapter = Chapter & {markdown:string};

export function parseMarkdown(source:string) {
  const chapters:ParsedChapter[] = [];
  let current:ParsedChapter|undefined;
  const ids = new Set<string>();
  for (const token of marked.lexer(source.replace(/\r\n?/g,"\n"))) {
    if (token.type==="heading" && token.depth===2) {
      const heading = plain(token.tokens ?? []).trim();
      const anchor = heading.match(/\s+\{#([a-zA-Z0-9_-]+)\}$/);
      const title = heading.slice(0,anchor?.index).trim();
      const base = anchor?.[1] ?? (title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"-").replace(/^-|-$/g,"") || "section");
      let id = base;
      for (let i=2;ids.has(id);i++) id=base+"-"+i;
      ids.add(id);
      current={title,id,paragraphs:[],markdown:""};
      chapters.push(current);
      continue;
    }
    if (!current && token.type==="space") continue;
    if (!current) {
      current={title:"正文",id:"body",paragraphs:[],markdown:""};
      ids.add("body");
      chapters.push(current);
    }
    if (token.type==="blockquote" && /^\[!note\]\s+\S/i.test(token.text) && !current.note) {
      current.note=token.text.replace(/^\[!note\]\s+/i,"").trim();
      continue;
    }
    current.markdown+=token.raw;
    const text = plain([token]).trim();
    if (text) current.paragraphs.push(text);
  }
  return chapters;
}

export function articleImages(cover:string,markdown:string[]) {
  const refs = [{slot:"封面",url:cover}];
  for (const text of markdown) {
    if (!text.includes("/api/media/")) continue;
    marked.walkTokens(marked.lexer(text),token=>{
      if (token.type==="image") refs.push({slot:"正文",url:token.href});
    });
  }
  return refs;
}
