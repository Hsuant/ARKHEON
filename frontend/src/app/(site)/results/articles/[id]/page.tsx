import { notFound, permanentRedirect } from "next/navigation";
import { articlePath } from "../../../../../shared/paths";
import { loadArticle, type PageQuery } from "../../../../../api/read";
import ArticleContent from "../../../../../features/articles/ArticleContent";
export { generateMetadata } from "../../../articles/[id]/page";

type Props = { params:Promise<{id:string}>; searchParams:Promise<PageQuery> };

export default async function SearchArticle({params,searchParams}:Props) {
  const {id} = await params;
  const article = await loadArticle(id);
  if (!article) notFound();
  const filters = new URLSearchParams();
  for (const [name,value] of Object.entries(await searchParams)) {
    if (name==="from" || !value) continue;
    for (const item of Array.isArray(value) ? value : [value]) filters.append(name,item);
  }
  const catalog = "/search"+(filters.size ? "?"+filters : "");
  if (article.articleId && id!==article.articleId) {
    filters.set("from","search");
    permanentRedirect(articlePath(article.articleId)+"?"+filters);
  }
  return <ArticleContent key={article.id} article={article} query={filters.get("q") ?? ""} catalog={catalog}/>;
}
