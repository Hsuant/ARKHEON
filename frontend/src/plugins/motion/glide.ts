import type { MotionPlugin } from "./index";

export const glide:MotionPlugin = {
  route:{duration:.56,ease:"sine.inOut"},
  sheet(turn,mobile,height) {
    const glide = Math.abs(turn);
    return {
      transform:`translate3d(${turn*(mobile ? 12 : 18)}vw,${-turn*height*.56}px,0) scale(${1-(mobile ? .48 : .42)*glide})`,
      opacity:(1+Math.cos(Math.PI*glide))/2,
    };
  },
  chapter(offset) {
    return { transform:`translateX(${offset*36}px)`, opacity:1-offset*.8 };
  },
};
