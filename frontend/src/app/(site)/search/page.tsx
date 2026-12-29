import { searchSite } from "../../../api/read";
import SearchView from "../../../features/search/SearchView";

export async function generateMetadata() {
  return {title:(await searchSite()).layout.title+" — ARKHEON",robots:{index:false,follow:true}};
}

export default async function Page() {
  return <SearchView initial={await searchSite()} />;
}
