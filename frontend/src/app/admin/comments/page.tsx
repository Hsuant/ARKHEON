import { adminData } from "../../../api/read";
import { notFound } from "next/navigation";
import { ApiError } from "../../../api/response";
import type { Queue } from "../../../contracts/comments";
import CommentDesk from "../../../features/admin/comments/CommentDesk";

export default async function Comments() {
  const initial = await adminData<Queue>("comments","comments").catch(err=>{
    if (err instanceof ApiError && err.status===404) notFound();
    throw err;
  });
  return <CommentDesk initial={initial}/>;
}
