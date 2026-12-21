export const queryLimit = 512;
export function queryError(q:string) {
  if (q.length>queryLimit || q.includes("\0")) return "请缩短搜索内容或移除无效字符。";
}

export function keywords(query:string) {
  return Array.from(new Set(query.toLowerCase().trim().split(/\s+/).filter(Boolean)));
}
