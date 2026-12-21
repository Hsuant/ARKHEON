import type { ScenePlugin } from "../scene/plugin";
import type { MotionPlugin } from "./motion";
import { curves } from "./motion/easing";

async function moduleFor(id:string,preview:boolean) {
  const url = (preview ? "/admin/api/module?id=" : "/api/site/plugin?id=")+encodeURIComponent(id);
  return (await import(/* webpackIgnore: true */ url)).default;
}

export async function sceneModule(id:string,preview:boolean):Promise<ScenePlugin> {
  const plugin = await moduleFor(id,preview);
  if (typeof plugin?.create!=="function") throw Error("无效的场景插件");
  return plugin;
}

export async function motionModule(id:string,preview:boolean):Promise<MotionPlugin> {
  const plugin = await moduleFor(id,preview);
  const route = plugin?.route;
  if (!Number.isFinite(route?.duration) || route.duration<0 ||
      !(typeof route.ease==="function" || Object.hasOwn(curves,route.ease)) ||
      typeof plugin.sheet!=="function" || typeof plugin.chapter!=="function") throw Error("无效的转场插件");
  return plugin;
}
