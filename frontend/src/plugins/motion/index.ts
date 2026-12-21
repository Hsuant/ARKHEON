import type { curves } from "./easing";
import { Registry } from "../Registry.ts";
import { registerMotions } from "../../../plugins/registry.ts";
import { flip } from "./flip.ts";

type Frame = { transform:string; opacity:number };
export interface MotionPlugin {
  route:{ duration:number; ease:keyof typeof curves | ((progress:number)=>number) };
  sheet(turn:number, mobile:boolean, height:number):Frame;
  chapter(offset:number):Frame;
}

export const motions = new Registry<MotionPlugin>()
  .register("flip","立体翻页",async ()=>flip)
  .register("glide","平移淡入",async ()=>(await import("./glide")).glide)
  .register("dissolve","柔焦叠化",async ()=>(await import("./dissolve")).dissolve);
registerMotions(motions);
