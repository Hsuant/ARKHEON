import { notFound } from "next/navigation";
import { loadPage } from "../../../../api/read";
import { customPage } from "../../../../contracts/pages";
import IndexLayout from "../../../../shared/IndexLayout";
import { pageMetadata } from "../../../../shared/metadata";

type Props = {params:Promise<{slug:string}>};
export function generateStaticParams() { return []; }

async function content({params}:Props) {
  const id = "p/"+(await params).slug;
  if (!customPage(id)) notFound();
  const layout=await loadPage(id);
  if (!layout) notFound();
  return {id,layout};
}

export async function generateMetadata(props:Props) {
  const {id,layout}=await content(props);
  return pageMetadata("/"+id,layout.title+" — ARKHEON",layout.before[0]?.text?.slice(0,160) || layout.title);
}

export default async function Page(props:Props) {
  return <IndexLayout view="custom" layout={(await content(props)).layout}/>;
}
