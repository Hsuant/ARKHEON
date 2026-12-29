import type { MotionPlugin } from "../../plugins/motion";
import type { SceneMotion } from "../../scene/SceneMotion";
import { readingState } from "./reading";

export class ReadingDirector {
  constructor(private scene: SceneMotion, private effects:MotionPlugin) {}

  attach(root: HTMLElement, reduced: boolean, select: (index: number) => void) {
    const chapters = Array.from(root.querySelectorAll<HTMLElement>(".chapter"));
    const article = root.querySelector("article")!;
    const headings = chapters.map(el=>el.querySelector("h2")!);
    const cover = root.querySelector<HTMLElement>(".essay-figure");
    const margin = root.querySelector<HTMLElement>(".note-figure");
    const bar = root.querySelector<HTMLProgressElement>("progress");
    const label = root.querySelector<HTMLElement>("output");
    let active = -1;

    const update = () => {
      const height = window.innerHeight;
      const y = window.scrollY;
      const tops = chapters.map(el => el.getBoundingClientRect().top + y);
      const end = article.getBoundingClientRect().bottom + y;
      const state = readingState(y,end,height,tops);
      if (cover && margin) {
        const hero = cover.getBoundingClientRect();
        const side = margin.getBoundingClientRect();
        const dock = side.width ? Math.max(0,Math.min(1,y / Math.max(1,tops[0]-height*.32))) : 0;
        const mix = (a:number,b:number) => a+(b-a)*dock;
        const phase = state.slides.reduce((sum,value) => sum+value,0);

        this.scene.show("article",{
          x:mix(hero.left+hero.width/2, side.left+side.width/2),
          y:mix(hero.top+hero.height/2, side.top+side.height/2),
          size:mix(Math.min(hero.width,hero.height),Math.min(side.width,side.height)),
          yaw:-.62 + phase*1.15,
          pitch:.39+.26*Math.sin(phase*Math.PI),
          roll:-.10+.15*Math.sin(phase*1.4),
          gap:.68+.23*Math.sin(phase*1.8),
          spread:.11+.22*Math.cos(phase*1.6), focus:-1,
        },reduced);
      }

      if (active !== state.active) {
        active = state.active;
        select(active);
      }
      if (bar) bar.value = state.progress;
      if (label) label.textContent = Math.round(state.progress*100)+"%";
      headings.forEach((el,index) => {
        const offset = reduced ? 0 : 1-state.slides[index];
        const frame = this.effects.chapter(offset);
        el.style.transform = frame.transform;
        el.style.opacity = String(frame.opacity);
      });
    };

    const observer = new ResizeObserver(update);
    observer.observe(root);
    window.addEventListener("scroll",update,{ passive:true });
    window.addEventListener("resize",update);
    update();
    return () => {
      window.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
      observer.disconnect();
      this.scene.hide();
    };
  }
}
