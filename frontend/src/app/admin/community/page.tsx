import { adminData } from "../../../api/read";
import type { RepositoryState } from "../../../contracts/community";
import Community from "../../../features/admin/community/Community";

export default async function CommunityPage() {
  return <Community initial={await adminData<RepositoryState>("community","community")}/>;
}
