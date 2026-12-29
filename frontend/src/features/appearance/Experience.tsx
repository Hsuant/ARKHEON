"use client";

import { createContext, useContext, useEffect, useEffectEvent, useLayoutEffect, useMemo, useState } from "react";
import { scenes } from "../../plugins/scene";
import { sceneModule, motionModule } from "../../plugins/runtime";
import { motions } from "../../plugins/motion";
import type { Plugins } from "../../contracts/plugins";
import { configureMotion } from "../../plugins/motion/configure";
import { flip } from "../../plugins/motion/flip";
import SceneHost from "../../scene/SceneHost";
import type { ScenePlugin } from "../../scene/plugin";
import type { ThemeConfig } from "../../models/theme";
import type { PageLink } from "../../contracts/pages";
import { preferenceKey, preferences, type Policy, type Settings } from "../../contracts/appearance";

type Choices = Partial<Settings>;
type Props = { plugins:Plugins; config:ThemeConfig; preview?:boolean; policy:Policy; children:React.ReactNode;pages?:PageLink[] };
type Controls = {
  pages:PageLink[];
  plugins:Plugins;
  comments:boolean;
  setStaticPage:(value:boolean)=>void;
  config:ThemeConfig;
  preview:boolean;
  policy:Policy;
  settings:Settings;
  change:(patch:Choices|null)=>void;
  loading:boolean;
  notice:string;
};

const Appearance = createContext<Controls|null>(null);
export const useAppearance = () => useContext(Appearance)!;

function save(choices:Choices) {
  const reset = !Object.keys(choices).length;
  const value = reset ? "" : encodeURIComponent(JSON.stringify(choices));
  try {
    document.cookie = `${preferenceKey}=${value}; Max-Age=${reset ? 0 : 31536000}; Path=/; SameSite=Lax`;
    const stored = document.cookie.split("; ").find(s=>s.startsWith(preferenceKey+"="));
    return reset ? !stored : stored===preferenceKey+"="+value;
  } catch { return false; }
}

export default function Experience({ plugins, config, preview=false, policy, children, pages=[] }:Props) {
  const [choices,setChoices] = useState<Choices>({});
  function applyChoices(next:Choices) {
    const {theme,scene} = {...policy.defaults,...next};
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.scene = scene;
    setChoices(next);
  }
  useLayoutEffect(()=>{
    if (preview) return;
    try {
      const key = preferenceKey+"=";
      const cookie = document.cookie.split("; ").find(s=>s.startsWith(key));
      applyChoices(preferences(cookie?.slice(key.length),policy));
    } catch { /* Cookies may be disabled. */ }
  },[policy,config,plugins,preview]);
  const settings = {...policy.defaults,...choices};
  const [systemReduced,setReduced] = useState<boolean>();
  useEffect(()=>{
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = ()=>setReduced(media.matches);
    update();
    media.addEventListener("change",update);
    return ()=>media.removeEventListener("change",update);
  },[]);
  const [staticPage,setStaticPage] = useState(false);
  const reduced = staticPage || !config.animated || !!systemReduced;
  const [webgl,setWebgl] = useState(false);
  const [plugin,setPlugin] = useState<ScenePlugin|null>(null);
  const [effects,setEffects] = useState(flip);
  const [notice,setNotice] = useState("");
  const [loading,setLoading] = useState(true);

  const initialScene = policy.defaults.scene;
  const initialMotion = policy.defaults.motion;
  const activeSettings = useEffectEvent(()=>settings);
  useEffect(()=>{
    if (systemReduced===undefined) return;
    if (reduced) {
      setPlugin(null);
      setWebgl(false);
      setLoading(false);
      return;
    }
    let current = true;
    let idle:number|undefined;
    let timer:number|undefined;
    async function load() {
      const target = activeSettings();
      const probe = document.createElement("canvas").getContext("webgl2");
      setWebgl(!!probe);
      probe?.getExtension("WEBGL_lose_context")?.loseContext();
      const [model,animation] = await Promise.allSettled([
        probe ? scenes.load(target.scene,id=>sceneModule(id,preview)) : null, motions.load(target.motion,id=>motionModule(id,preview)),
      ]);
      if (!current) return;
      if (model.status==="fulfilled") setPlugin(model.value);
      if (animation.status==="fulfilled") setEffects(animation.value);
      if (model.status==="rejected" || animation.status==="rejected")
        setNotice("部分插件未能加载，请重新选择。");
      setLoading(false);
    }
    // Give the static illustration and text a paint before probing WebGL.
    setLoading(true);
    let frame = requestAnimationFrame(()=>{
      frame = requestAnimationFrame(()=>{
        if (preview || location.pathname==="/") void load();
        else if (window.requestIdleCallback) idle = window.requestIdleCallback(load,{timeout:900});
        else timer = window.setTimeout(load,100);
      });
    });
    return ()=>{
      current=false;
      cancelAnimationFrame(frame);
      if (idle!==undefined) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
    };
  },[initialScene,initialMotion,reduced,systemReduced,preview]);

  async function change(patch:Choices|null) {
    if (loading || preview) return;
    const next = patch ? {...choices,...patch} : {};
    const target = {...policy.defaults,...next};
    setLoading(true);
    try {
      const [model,animation] = await Promise.all([
        webgl && (!patch || patch.scene) ? scenes.load(target.scene,id=>sceneModule(id,false)) : plugin,
        !reduced && (!patch || patch.motion) ? motions.load(target.motion,id=>motionModule(id,false)) : effects,
      ]);
      setPlugin(model);
      setEffects(animation);
      applyChoices(next);
      setNotice(save(next) ? "" : "浏览器无法保存偏好，设置仅对当前页面生效。");
    } catch {
      setNotice("插件加载失败，已保留当前设置。可再次选择重试。");
    } finally {
      setLoading(false);
    }
  }

  const {version,amount} = plugins[settings.motion];
  const motion = useMemo(()=>configureMotion(effects,version,amount),[effects,version,amount]);
  const scene = plugins[settings.scene];
  const {circuit,mist,gold} = config.colors[settings.theme];
  return <Appearance.Provider value={{ plugins,pages,setStaticPage,comments:plugins.comments?.enabled===true, config, preview, settings, policy, change, loading, notice }}>
    <SceneHost scale={scene.amount/100} plugin={plugin} effects={motion} reduced={reduced} theme={settings.theme+circuit+mist+gold}>{children}</SceneHost>
  </Appearance.Provider>;
}
