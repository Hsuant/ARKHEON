import { loadCatalog } from "../../../api/read";
import Catalog from "../../../features/catalog/Catalog";
import { catalogMetadata } from "../../../shared/metadata";

export const generateMetadata = ()=>catalogMetadata("archive");

export default async function Page() {
  return <Catalog view="archive" data={await loadCatalog("archive")} />;
}
