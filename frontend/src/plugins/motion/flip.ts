import type { MotionPlugin } from "./index";

export const flip:MotionPlugin = {
  route:{duration:.72,ease:"power2.inOut"},
  sheet(turn,mobile,height) {
    const distance = Math.abs(turn);
    const shift = -turn*height*(mobile ? .56 : .55);
    return {
      transform:`translateY(${shift}px) perspective(1750px) rotateX(${-turn*(mobile ? 65 : 102)}deg) scale(${1-distance*(mobile ? .12 : .49)})`,
      opacity:1-distance*distance*(3-2*distance),
    };
  },
  chapter(offset) {
    return {
      transform:`perspective(900px) translateY(${24*offset}px) rotateX(${8*offset}deg)`,
      opacity:1-offset*.75,
    };
  },
};
