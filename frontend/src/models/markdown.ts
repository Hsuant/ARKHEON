import { marked, type Token, type Tokens } from "marked";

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

export type ParsedChapter = {
  id:number; title:string; markdown:string; offset:number; excerpt?:string; note?:string;
};

export function parseMarkdown(source:string) {
  const chapters:ParsedChapter[] = [];
  let offset = 0;
  let current:ParsedChapter|undefined;
  for (const token of marked.lexer(source.replace(/\r\n?/g,"\n"))) {
    const start = offset;
    offset+=token.raw.length;
    if (token.type==="heading" && token.depth===2) {
      const heading = plain(token.tokens ?? []).trim();
      const title = heading.replace(/\s+\{#[a-zA-Z0-9_-]+\}$/,"").trim();
      current={title,id:chapters.length,markdown:"",offset:start};
      chapters.push(current);
      continue;
    }
    if (!current && token.type==="space") continue;
    if (!current) {
      current={title:"正文",id:0,markdown:"",offset:0};
      chapters.push(current);
    }
    if (token.type==="blockquote" && /^\[!note\]\s+\S/i.test(token.text) && !current.note) {
      current.note=token.text.replace(/^\[!note\]\s+/i,"").trim();
      continue;
    }
    current.markdown+=token.raw;
    if (current.id===0 && !current.excerpt) current.excerpt=plain([token]).trim().slice(0,120);
  }
  return chapters;
}
