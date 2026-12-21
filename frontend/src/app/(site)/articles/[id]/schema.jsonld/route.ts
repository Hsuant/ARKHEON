import { loadArticle, siteOrigin } from "../../../../../api/read";
import { articlePath } from "../../../../../shared/paths";

export async function GET(_:Request,{params}:{params:Promise<{id:string}>}) {
  const {id} = await params;
  const article = await loadArticle(id);
  if (!article || id!==article.articleId) return new Response(null,{status:404});
  const origin = await siteOrigin();
  const url = origin+articlePath(id);
  const post = {
    "@context":"https://schema.org","@type":"BlogPosting",
    "@id":url+"#article",identifier:id,mainEntityOfPage:url,
    headline:article.title,description:article.summary,
    datePublished:article.date,articleSection:article.category ?? article.topic,inLanguage:"zh-CN",
    author:article.author ? {"@type":"Person",name:article.author} : undefined,
    image:article.cover ? new URL(article.cover,origin).href : undefined,
  };
  return new Response(JSON.stringify(post,null,2)+"\n",{headers:{
    "Content-Type":"application/ld+json; charset=utf-8","Cache-Control":"no-store",
  }});
}
