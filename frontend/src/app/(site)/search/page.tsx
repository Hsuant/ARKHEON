import { searchSite } from "../../../api/read";
import SearchView from "../../../features/search/SearchView";

export const metadata = { title:"全站搜索 — ARKHEON",robots:{index:false,follow:true} };

export default async function Page() {
  return <SearchView initial={await searchSite()} />;
}
