import { notFound, permanentRedirect } from "next/navigation";
import { loadArticle } from "../../../../api/read";
import { articlePath } from "../../../../shared/paths";
import { pageMetadata } from "../../../../shared/metadata";
import ArticleContent from "../../../../features/articles/ArticleContent";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props) {
  const article = await loadArticle((await params).id);
  return article ? pageMetadata(articlePath(article.articleId ?? article.id),article.title+" — ARKHEON",article.summary,article) : {};
}

export default async function ArticlePage({ params }: Props) {
  const {id} = await params;
  const article = await loadArticle(id);
  if (!article) notFound();
  if (article.articleId && id!==article.articleId) permanentRedirect(articlePath(article.articleId));
  return <ArticleContent key={article.id} article={article} query="" catalog=""/>;
}
