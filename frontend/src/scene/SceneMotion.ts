import { flip } from "../plugins/motion/flip";
import { curves } from "../plugins/motion/easing";
import type { IndexView } from "./IndexDirector";
import type { Pose } from "./pose";

// One object and one render subscription survive client-side page changes.
export class SceneMotion {
  private listeners = new Set<() => void>();
  private owner?: "home" | "article" | IndexView;
  private transition?: number;
  pose?: Pose;
  private target?: Pose;
  private hidden = true;
  homeSection = "cover";
  route = flip.route;

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private draw = () => {
    if (this.hidden || !this.pose) return;
    const stage = document.querySelector<HTMLElement>(".stage")!;
    stage.style.visibility = "visible";
    stage.style.setProperty("--x",this.pose.x+"px");
    stage.style.setProperty("--y",this.pose.y+"px");
    stage.style.setProperty("--glow-scale",String(1.22*this.pose.size/500));
    this.listeners.forEach(fn => fn());
  };

  show(owner: "home" | "article" | IndexView, target: Pose, reduced: boolean) {
    this.hidden = false;
    this.target = target;
    if (reduced || owner!==this.owner) this.stop();
    if (!reduced && this.pose && owner!==this.owner && this.listeners.size) {
      const start = this.pose;
      const {duration,ease} = this.route;
      const curve = typeof ease==="function" ? ease : curves[ease];
      const began = performance.now();
      const step = (now:number)=>{
        const time = Math.max(0,(now-began)/(duration*1000));
        // Scroll restoration and font layout may update the landing point mid-flight.
        const end = this.target!;
        if (time>=1) {
          this.pose = end;
          this.transition = undefined;
        } else {
          const progress = curve(time);
          const pose = {...end};
          for (const key of Object.keys(end) as (keyof Pose)[]) {
            if (key!=="focus") pose[key] = start[key]+(end[key]-start[key])*progress;
          }
          this.pose = pose;
          this.transition = requestAnimationFrame(step);
        }
        this.draw();
      };
      this.transition = requestAnimationFrame(step);
    }
    this.owner = owner;
    if (this.transition===undefined) this.pose = target;
    this.draw();
  }

  private stop() {
    if (this.transition!==undefined) cancelAnimationFrame(this.transition);
    this.transition = undefined;
  }

  hide() {
    this.stop();
    this.hidden = true;
    const stage = document.querySelector<HTMLElement>(".stage");
    if (stage) stage.style.visibility = "hidden";
  }
}
