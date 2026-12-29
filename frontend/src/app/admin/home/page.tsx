import type { ComponentProps } from "react";
import { adminData } from "../../../api/read";
import HomeStudio from "../../../features/admin/home/HomeStudio";

export default async function Home() {
  return <HomeStudio {...await adminData<ComponentProps<typeof HomeStudio>>("home","home")}/>;
}
