import Link from "next/link";

export default function MissingArticle() {
  return <main className="min-h-screen grid place-content-center gap-8">
    <h1 className="text-3xl">未找到这篇文章</h1>
    <Link href="/#archive" className="underline">返回文章归档</Link>
  </main>;
}
