import { loadCatalog } from "../../../api/read";
import Catalog from "../../../features/catalog/Catalog";
import { catalogMetadata } from "../../../shared/metadata";

export const generateMetadata = ()=>catalogMetadata("topics");

export default async function Page() {
  return <Catalog view="topics" data={await loadCatalog("topics")} />;
}
