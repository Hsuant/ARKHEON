import { notFound } from "next/navigation";
import { loadCatalog, type PageQuery } from "../../../../api/read";
import Catalog from "../../../../features/catalog/Catalog";
import { catalogMetadata } from "../../../../shared/metadata";

type Props = {params:Promise<{view:string}>;searchParams:Promise<PageQuery>};

async function listing({params,searchParams}:Props) {
  const {view} = await params;
  const {page} = await searchParams;
  if (view!=="archive" && view!=="topics") notFound();
  if (typeof page!=="string" || !/^[1-9]\d*$/.test(page) || !Number.isSafeInteger(Number(page))) notFound();
  const data = await loadCatalog(view,Number(page));
  if (data.page!==Number(page)) notFound();
  return {view,data} as const;
}

export async function generateMetadata(props:Props) {
  const {view,data} = await listing(props);
  return catalogMetadata(view,data.page);
}

export default async function Page(props:Props) {
  const {view,data} = await listing(props);
  return <Catalog view={view} data={data}/>;
}
