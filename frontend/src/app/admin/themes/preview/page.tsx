import type { ComponentProps } from "react";
import { adminData } from "../../../../api/read";
import ThemePreview from "../../../../features/admin/preview/ThemePreview";
import "lenis/dist/lenis.css";

export default async function Preview() {
  return <ThemePreview {...await adminData<ComponentProps<typeof ThemePreview>>("preview","themes")}/>;
}
