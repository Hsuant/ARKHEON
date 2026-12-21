import { loadAbout } from "../../../api/read";
import ProfileCopy from "../../../features/about/ProfileCopy";
import IndexLayout from "../../../shared/IndexLayout";
import { pageMetadata } from "../../../shared/metadata";

export async function generateMetadata() {
  const profile = await loadAbout();
  return pageMetadata("/about","关于我 — ARKHEON",profile.intro);
}

export default async function Page() {
  return <IndexLayout view="about"><ProfileCopy content={await loadAbout()}/></IndexLayout>;
}
