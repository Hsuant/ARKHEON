import { adminData } from "../../../api/read";
import SiteSettings from "../../../features/admin/settings/SiteSettings";

export default async function Page() {
  return <SiteSettings initial={await adminData("settings","settings")} storage={await adminData("storage","settings")}/>;
}
