"use client";

import type { MediaPage } from "../../../models/media";
import Rail from "../shared/Rail";
import MediaBrowser from "./MediaBrowser";

export default function MediaLibrary({initial}:{initial:MediaPage}) {
  return <div className="studio workspace media-studio">
    <Rail page="media"/>
    <main><MediaBrowser initial={initial}/></main>
  </div>;
}
