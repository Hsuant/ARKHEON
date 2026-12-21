import type { ComponentProps } from "react";
import { adminData } from "../../../api/read";
import PluginStudio from "../../../features/admin/plugins/PluginStudio";

export default async function Plugins({searchParams}:{searchParams:Promise<{id?:string}>}) {
  const {id} = await searchParams;
  return <PluginStudio {...await adminData<ComponentProps<typeof PluginStudio>>("plugins","plugins")} selected={id}/>;
}
