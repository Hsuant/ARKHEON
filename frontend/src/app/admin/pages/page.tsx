import type { ComponentProps } from "react";
import { adminData } from "../../../api/read";
import PageStudio from "../../../features/admin/pages/PageStudio";

export default async function Pages({searchParams}:{searchParams:Promise<{id?:string}>}) {
  const {id}=await searchParams;
  const data=await adminData<ComponentProps<typeof PageStudio>>("pages?id="+encodeURIComponent(id || "topics"),"pages");
  return <PageStudio key={data.id} {...data}/>;
}
