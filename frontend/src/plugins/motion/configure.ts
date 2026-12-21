import type { MotionPlugin } from "./index";

export function configureMotion(base:MotionPlugin,version:string,amount:number):MotionPlugin {
  if (version==="1.0.0") return {...base,route:{duration:.72,ease:"none"}};
  if (amount===100) return base;
  const power = amount/100;
  function tune(frame:ReturnType<MotionPlugin["chapter"]>) {
    return {...frame,opacity:frame.opacity**power};
  }
  return {
    route:{...base.route,duration:base.route.duration*power},
    sheet:(...args)=>tune(base.sheet(...args)),
    chapter:offset=>tune(base.chapter(offset)),
  };
}
