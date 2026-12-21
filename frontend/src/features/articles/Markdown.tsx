import { memo, type ReactNode } from "react";
import { marked, type MarkedToken, type Token, type Tokens } from "marked";
import { Highlight } from "../../shared/Highlight";
import { validHref } from "../../contracts/links";
import { previewUrl } from "../../models/media";
import { validImage } from "../../models/manuscript";
import "./markdown.css";

// Only render known elements. Raw HTML stays text, including during preview.
function Markdown({text,query="",preview=false,links}:{text:string;query?:string;preview?:boolean;links?:Record<string,string>}) {
  function render(tokens:Token[]):ReactNode {
    return tokens.map((token,key)=>{
      const t = token as MarkedToken;
      const inner = ()=>"tokens" in t && t.tokens ? render(t.tokens) : null;
      switch (t.type) {
        case "paragraph": return <p key={key}>{inner()}</p>;
        case "strong": return <strong key={key}>{inner()}</strong>;
        case "em": return <em key={key}>{inner()}</em>;
        case "del": return <del key={key}>{inner()}</del>;
        case "blockquote": return <blockquote key={key}>{inner()}</blockquote>;
        case "heading": return <h3 key={key}>{inner()}</h3>;
        case "hr": return <hr key={key}/>;
        case "br": return <br key={key}/>;
        case "list": return t.ordered ? <ol key={key} start={Number(t.start)}>{render(t.items)}</ol> :
          <ul key={key}>{render(t.items)}</ul>;
        case "list_item": return <li key={key}>{inner()}</li>;
        case "checkbox": return <input key={key} type="checkbox" checked={t.checked} readOnly disabled/>;
        case "code": return <pre key={key}><code><Highlight text={t.text} query={query}/></code></pre>;
        case "codespan": return <code key={key}><Highlight text={t.text} query={query}/></code>;
        case "link": {
          const href = t.href.replace(/^\/articles\/[\w-]+(?=[?#]|$)/,path=>links?.[path] ?? path);
          return <a key={key} href={!preview && validHref(href) ? href : undefined}>{inner()}</a>;
        }
        case "image": return validImage(t.href) ? <img key={key} loading="lazy" src={preview ? previewUrl(t.href) : t.href} alt={t.text}/> : t.text;
        case "table": {
          const cells = (row:Tokens.TableCell[],Tag:"th"|"td")=>row.map((c,i)=><Tag key={i}>{render(c.tokens)}</Tag>);
          return <div key={key} className="md-table"><table><thead><tr>{cells(t.header,"th")}</tr></thead>
            <tbody>{t.rows.map((row,i)=><tr key={i}>{cells(row,"td")}</tr>)}</tbody></table></div>;
        }
        case "text": if (t.tokens) return <span key={key}>{inner()}</span>;
        case "escape": case "html": return <Highlight key={key} text={t.text} query={query}/>;
        default: return null;
      }
    });
  }
  return <div className="md-copy">{render(marked.lexer(text))}</div>;
}

export default memo(Markdown);
