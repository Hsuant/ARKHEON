import type { MotionPlugin } from "./index";

function frame(turn:number) {
  return {transform:"scale("+(1-turn*.09)+")",opacity:(1-Math.abs(turn))**2};
}

export const dissolve:MotionPlugin = {
  route:{duration:.64,ease:"power1.inOut"},
  sheet:frame,chapter:frame,
};
