import { keywords } from "../contracts/keywords.ts";
export { keywords };

// Search input is literal text. Merge overlapping hits and preserve original case.
export function segments(text:string, query:string) {
  const lower = text.toLowerCase();
  const ranges: { start:number; end:number }[] = [];
  for (const word of keywords(query)) {
    let start = lower.indexOf(word);
    while (start !== -1) {
      ranges.push({ start, end:start+word.length });
      start = lower.indexOf(word,start+1);
    }
  }
  const parts:{ text:string; match:boolean }[] = [];
  let cursor = 0;
  for (const {start,end} of ranges.sort((a,b) => a.start-b.start)) {
    if (end<=cursor) continue;
    if (start>cursor) parts.push({ text:text.slice(cursor,start), match:false });
    if (start<cursor) parts[parts.length-1].text += text.slice(cursor,end);
    else parts.push({ text:text.slice(start,end), match:true });
    cursor = end;
  }
  if (cursor<text.length) parts.push({ text:text.slice(cursor), match:false });
  return parts;
}
