"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { IssueIndex } from "../../contracts/article";
import { useScene } from "../../scene/SceneHost";
import { ScrollDirector } from "../../scene/ScrollDirector";
import { Sheet, Cover, LeadStory, Topics, Archive } from "./sections";
import { useAppearance } from "../appearance/Experience";
import { HomeNavigation } from "../../shared/Navigation";
import "./home.css";

export default function Journal({ issue }: { issue: IssueIndex }) {
  const { motion, ready, effects } = useScene();
  const { settings, policy } = useAppearance();
  const model = policy.options.scene.find(item=>item.id===settings.scene)?.label;
  const [director] = useState(() => new ScrollDirector(motion));
  const main = useRef<HTMLElement>(null);

  useLayoutEffect(() => director.attach(main.current!,!ready,effects),[director,ready,effects]);

  return <>
    <HomeNavigation />
    <main ref={main} className={ready ? "rendered" : ""}>
      <Sheet id="cover" caption={<><i>Fig. 01</i>　{model}</>}>
        <Cover issue={issue} />
      </Sheet>
      <Sheet id="feature" caption={<><i>Fig. 02</i>　Self-attention</>}>
        <LeadStory lead={issue.articles[0]} />
      </Sheet>
      <Sheet id="topics" caption={<><i>Fig. 03</i>　Hidden layers</>}>
        <Topics issue={issue} highlight={index => director.highlight(index)} />
      </Sheet>
      <Sheet id="archive" caption={<><i>Fig. 04</i>　Index</>}>
        <Archive issue={issue} />
      </Sheet>
    </main>
  </>;
}
