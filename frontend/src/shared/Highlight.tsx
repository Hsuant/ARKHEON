import { segments } from "../models/keywords";

export function Highlight({ text, query }: {text:string; query:string}) {
  if (!query) return text;
  return segments(text,query).map((part,i) => part.match ? <mark key={i}>{part.text}</mark> : part.text);
}
