import type { ComponentProps } from "react";
import { adminData } from "../../../api/read";
import ReadingStudio from "../../../features/admin/reading/ReadingStudio";

export default async function Reading() {
  return <ReadingStudio {...await adminData<ComponentProps<typeof ReadingStudio>>("reading","reading")}/>;
}
