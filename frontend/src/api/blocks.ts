import type { ArticleSummary } from "../contracts/article";
import { request } from "./response";

let pending:Promise<ArticleSummary[]>|undefined;

export function blockArticles() {
  return pending??=request<ArticleSummary[]>("/api/site/blockarticles").finally(()=>{pending=undefined;});
}
