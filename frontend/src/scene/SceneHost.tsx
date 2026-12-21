"use client";

import { createContext, useContext, useLayoutEffect, useState } from "react";
import type { MotionPlugin } from "../plugins/motion";
import type { ScenePlugin } from "./plugin";
import dynamic from "next/dynamic";
import { SceneMotion } from "./SceneMotion";

const Stage = dynamic(() => import("./Stage"), { ssr:false });
const Scene = createContext<{ motion:SceneMotion; effects:MotionPlugin; ready:boolean; reduced:boolean } | null>(null);
export const useScene = () => useContext(Scene)!;

export default function SceneHost({ children, plugin, effects, theme, reduced, scale }: {
  children:React.ReactNode; plugin:ScenePlugin|null; effects:MotionPlugin; theme:string; reduced:boolean; scale:number;
}) {
  const [motion] = useState(() => new SceneMotion());
  const [ready, setReady] = useState(false);
  useLayoutEffect(()=>{ motion.route = effects.route; },[motion,effects]);
  const active = ready && !reduced;
  return <Scene.Provider value={{ motion, effects, ready:active, reduced }}>
    <div className={active ? "stage active" : "stage"} aria-hidden="true">
      {!reduced && plugin && <Stage scale={scale} plugin={plugin} theme={theme} director={motion} onReady={setReady} />}
    </div>
    {children}
  </Scene.Provider>;
}
