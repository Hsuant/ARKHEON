import { loadAbout } from "../../../api/read";
import ProfileCopy from "../../../features/about/ProfileCopy";
import IndexLayout from "../../../shared/IndexLayout";
import { pageMetadata } from "../../../shared/metadata";

export async function generateMetadata() {
  const profile = await loadAbout();
  return pageMetadata("/about",profile.layout.title+" — ARKHEON",profile.intro);
}

export default async function Page() {
  const profile=await loadAbout();
  return <IndexLayout view="about" layout={profile.layout}><ProfileCopy content={profile}/></IndexLayout>;
}
