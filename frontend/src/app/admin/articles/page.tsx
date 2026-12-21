import type { ComponentProps } from "react";
import { adminData } from "../../../api/read";
import { createDraft } from "../../../models/manuscript";
import Library from "../../../features/admin/articles/Library";

export default async function Articles({searchParams}:{searchParams:Promise<{id?:string;new?:string}>}) {
  const params = await searchParams;
  const data = await adminData<ComponentProps<typeof Library>>("articles?id="+encodeURIComponent(params.id ?? ""),"articles");
  return <Library {...data} opened={params.new==="1" && data.initial ? createDraft() : data.opened}/>;
}
