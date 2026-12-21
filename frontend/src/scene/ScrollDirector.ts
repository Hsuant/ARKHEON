import type { MotionPlugin } from "../plugins/motion";
import Lenis from "lenis";
import { poseAt, progressAt, settleAt, type Anchor } from "./pose";

import type { SceneMotion } from "./SceneMotion";

export class ScrollDirector {
  constructor(private readonly motion: SceneMotion) {}
  private effects!:MotionPlugin;
  private focus = -1;
  private tops: number[] = [];
  private anchors: Anchor[] = [];
  private pages: HTMLElement[] = [];
  private mobile = false;
  private reduced = false;
  private current = -1;
  private height = 0;
  highlight(index: number) {
    this.focus = index;
    this.update(window.scrollY);
  }

  private update = (y:number) => {
    if (!this.tops.length) return;
    y = Math.max(0,y);
    const progress = progressAt(y,this.tops,this.height);
    const current = Math.round(progress);
    const sampled = this.reduced ? current : progress;
    const pose = poseAt(sampled,this.anchors,this.mobile,this.focus);
    const index = Math.floor(progress);
    const overflow = Math.max(0,(this.tops[index + 1] ?? y+this.height)-this.tops[index]-this.height);
    const travel = Math.min(overflow,y-this.tops[index]);
    const fraction = progress-index;
    pose.y -= travel*(1-fraction);
    if (this.mobile) {
      const lift = Math.max(0,pose.y-64-pose.size/2);
      pose.y -= lift*Math.sin(Math.PI*fraction)**2;
    }
    this.motion.homeSection = this.pages[current].id;
    this.motion.show("home",pose,this.reduced);
    if (this.current !== current) {
      this.current = current;
      document.querySelectorAll(".mast nav a").forEach((el,i) => {
        if (i === current) el.setAttribute("aria-current","location");
        else el.removeAttribute("aria-current");
      });
    }
    this.pages.forEach((page,i) => {
      const d = Math.max(-1,Math.min(1, i-progress));
      const turn = this.reduced ? 0 : d;
      // The archive starts near the top, so let it enter below the topic list.
      const room = page.id==="archive" ? (this.mobile ? 0 : .5) : 1;
      const { opacity, transform } = this.effects.sheet(turn,this.mobile,this.height*room);
      const paper = page.querySelector<HTMLElement>(".paper")!;
      paper.style.transform = transform;
      paper.style.opacity = String(opacity);
      paper.style.pointerEvents = opacity > .3 ? "" : "none";
      page.querySelector("footer")!.style.opacity = String(Math.max(0, 1-Math.abs(turn)*12));
    });
  };

  private measure = () => {
    this.mobile = matchMedia("(max-width: 760px)").matches;
    this.height = Math.min(window.innerHeight,this.pages[0].offsetHeight);
    this.tops = this.pages.map(page => page.offsetTop);
    const last = this.tops.length-1;
    this.tops[last] = Math.min(this.tops[last],document.documentElement.scrollHeight-window.innerHeight);
    this.anchors = this.pages.map(page => {
      const anchor = page.querySelector<HTMLElement>(".anchor")!;
      return { x:anchor.offsetLeft+anchor.offsetWidth/2, y:anchor.offsetTop+anchor.offsetHeight/2,
        size:Math.min(anchor.offsetWidth,anchor.offsetHeight) };
    });
    this.update(window.scrollY);
  };

  attach(main: HTMLElement, reduced: boolean, effects:MotionPlugin) {
    this.effects = effects;
    this.pages = Array.from(main.querySelectorAll(".sheet"));
    this.reduced = reduced;
    const resize = new ResizeObserver(this.measure);
    this.pages.forEach(page => resize.observe(page));
    this.measure();
    const focusSection = (event: FocusEvent) => {
      const target = event.target as HTMLElement;
      const page = target.closest<HTMLElement>(".sheet");
      if (page && target.matches(":focus-visible") && (this.pages.indexOf(page) !== this.current || page.querySelector<HTMLElement>(".paper")!.style.pointerEvents === "none"))
        window.scrollTo(0, page.offsetTop);
    };
    main.addEventListener("focusin",focusSection);
    window.addEventListener("resize",this.measure);
    const lerp = .14;
    const smooth = !reduced && matchMedia("(pointer:fine)").matches
      ? new Lenis({ lerp, anchors:true, autoRaf:true }) : null;
    let timer:number;
    const cancel = () => window.clearTimeout(timer);
    const interrupt = () => {
      cancel();
      if (smooth?.isScrolling==="smooth") smooth.reset();
    };
    const settle = (y:number,direction:number) => {
      const top = settleAt(y,direction,this.tops,this.height);
      if (top===undefined || Math.abs(top-y)<1) return;
      if (!smooth) return window.scrollTo({top,behavior:"smooth"});
      // Match the remaining Lenis velocity at handoff, then ease to rest.
      const duration = .46;
      const distance = top-smooth.animatedScroll;
      if (Math.abs(distance)<1) return;
      const slope = Math.max(0,Math.min(3,(y-smooth.animatedScroll)*lerp*60*duration/distance));
      smooth.scrollTo(top,{duration,easing:t=>t*t*(3-2*t)+slope*t*(1-t)**2});
    };

    // Lenis emits in the same tick as its scroll write. Do not wait another
    // browser frame for the native scroll event to move the paper and model.
    let previous = window.scrollY;
    let direction = 0;
    const nativeScroll = () => {
      const y = window.scrollY;
      direction = Math.sign(y-previous);
      previous = y;
      this.update(y);
    };
    const nativeEnd = () => {
      if (!smooth || smooth.isScrolling==="native") settle(window.scrollY,smooth?.direction ?? direction);
    };
    if (!reduced) window.addEventListener("scrollend",nativeEnd);
    if (smooth) {
      smooth.on("scroll",state=>this.update(state.scroll));
      smooth.on("virtual-scroll",({deltaY,event})=>{
        if (event.type!=="wheel" || !deltaY || event.ctrlKey
          || (event.target as Element)?.closest?.("[data-lenis-prevent]")) return;
        cancel();
        if ((smooth.targetScroll-smooth.animatedScroll)*deltaY<0) smooth.reset();
        timer = window.setTimeout(()=>settle(smooth.targetScroll,deltaY),160);
      });
      window.addEventListener("pointerdown",interrupt);
      window.addEventListener("keydown",interrupt);
    } else {
      window.addEventListener("scroll",nativeScroll,{passive:true});
    }
    return () => {
      resize.disconnect();
      this.motion.hide();
      main.removeEventListener("focusin",focusSection);
      window.removeEventListener("resize",this.measure);
      cancel();
      window.removeEventListener("pointerdown",interrupt);
      window.removeEventListener("keydown",interrupt);
      window.removeEventListener("scroll",nativeScroll);
      window.removeEventListener("scrollend",nativeEnd);
      smooth?.destroy();
    };
  }
}
