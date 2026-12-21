import { mediaData } from "../../../api/read";
import MediaLibrary from "../../../features/admin/media/MediaLibrary";

export default async function Page() {
  return <MediaLibrary initial={await mediaData()}/>;
}
