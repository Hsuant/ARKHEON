"use client";

import { useLayoutEffect, useRef, useState } from "react";
import type { HomeIssue } from "../../contracts/home";
import { useScene } from "../../scene/SceneHost";
import { ScrollDirector } from "../../scene/ScrollDirector";
import { Sheet } from "./sections";
import { useAppearance } from "../appearance/Experience";
import { HomeNavigation } from "../../shared/Navigation";
import "./home.css";

export default function Journal({ issue }: { issue: HomeIssue }) {
  const { blocks } = issue.home;
  const { motion, ready, effects } = useScene();
  const { settings, policy } = useAppearance();
  const model = policy.options.scene.find(item=>item.id===settings.scene)?.label;
  const [director] = useState(() => new ScrollDirector(motion));
  const main = useRef<HTMLElement>(null);

  const layout = blocks.map(b=>b.id+":"+b.type).join("/");
  useLayoutEffect(() => director.attach(main.current!,!ready,effects),[director,ready,effects,layout]);

  return <>
    <HomeNavigation blocks={blocks}/>
    <main ref={main} className={ready ? "rendered" : ""}>
      {blocks.map((block,index)=><Sheet key={block.id} block={block} index={index} issue={issue}
        model={model} highlight={i=>director.highlight(i)}/>)}
    </main>
  </>;
}
