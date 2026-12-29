import { enabledBlock } from "../services/blocks.ts";
import { initialHome, type HomeIssue } from "../contracts/home.ts";
import { published } from "../storage/documentStore.ts";
import { loadIssue, loadCatalog, summary } from "./source.ts";

export async function homeIssue():Promise<HomeIssue> {
  const config = published("home") ?? initialHome;
  const blocks = config.blocks.filter(b=>b.enabled && (b.type!=="block" || enabledBlock(b.plugin)));
  if (!blocks.length) blocks.push(initialHome.blocks[0]);
  const issue = await loadIssue();
  const articles = issue.articles.map(summary);
  const ids = new Set(blocks.flatMap(b=>b.type==="feature" && b.article ? [b.article] : []));
  for (const article of articles) ids.delete(article.id);
  const picks = ids.size ? (await loadCatalog()).filter(a=>ids.has(a.id)).map(summary) : [];
  return {...issue,articles,picks,home:{...config,blocks}};
}
