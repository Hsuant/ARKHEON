import type { SceneMotion } from "./SceneMotion";

export type IndexView = "archive" | "topics" | "search" | "about";

const poses = {
  archive:(t:number) => ({pitch:.24+.14*t,yaw:.36-.64*t,roll:-1.43+.25*t,gap:.47+.25*t,spread:.06}),
  topics:(t:number) => ({pitch:.49+.18*t,yaw:-.62+1.36*t,roll:-.12+.24*t,gap:.95-.27*t,spread:.24+t*.18}),
  search:(t:number) => ({pitch:.38+.27*t,yaw:.72-.9*t,roll:.11-.18*t,gap:.66+.15*t,spread:.46-.34*t}),
  about:(t:number) => ({pitch:.63-.27*t,yaw:-.76+.57*t,roll:-.14+.32*t,gap:.46+.42*t,spread:.07}),
};

export class IndexDirector {
  constructor(private scene:SceneMotion, private view:IndexView) {}

  attach(figure:HTMLElement, reduced:boolean) {
    const update = () => {
      const rect = figure.getBoundingClientRect();
      const travel = Math.min(1, Math.max(0,window.scrollY / Math.max(1,document.documentElement.scrollHeight-window.innerHeight)));
      this.scene.show(this.view,{
        x:rect.left+rect.width/2, y:rect.top+rect.height/2,
        size:Math.min(rect.width,rect.height),
        ...poses[this.view](travel),focus:-1,
      },reduced);
    };
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    observer.observe(figure);
    window.addEventListener("scroll",update,{ passive:true });
    window.addEventListener("resize",update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll",update);
      window.removeEventListener("resize",update);
      this.scene.hide();
    };
  }
}
