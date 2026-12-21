import type { ComponentProps } from "react";
import { adminData } from "../../../api/read";
import ThemeStudio from "../../../features/admin/themes/ThemeStudio";

export default async function Themes() {
  return <ThemeStudio {...await adminData<ComponentProps<typeof ThemeStudio>>("themes","themes")}/>;
}
