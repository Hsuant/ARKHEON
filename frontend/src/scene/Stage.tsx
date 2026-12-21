"use client";

import { useLayoutEffect, useRef } from "react";
import { ACESFilmicToneMapping, AmbientLight, DirectionalLight, OrthographicCamera, Scene, WebGLRenderer } from "three";
import type { SceneMotion } from "./SceneMotion";
import type { Subject, ScenePlugin } from "./plugin";

type Props = {
  director: SceneMotion;
  plugin: ScenePlugin;
  theme:string;
  scale:number;
  onReady: (ready: boolean) => void;
};

export default function Stage({director,plugin,theme,scale,onReady}:Props) {
  const factor = useRef(scale);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene|null>(null);
  const subject = useRef<Subject|null>(null);
  const invalidate = useRef(()=>{});

  useLayoutEffect(()=>{
    const element = canvas.current!;
    const context = element.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"high-performance"});
    if (!context) return;
    const renderer = new WebGLRenderer({canvas:element,context,alpha:true,antialias:true});
    renderer.toneMapping = ACESFilmicToneMapping;
    const world = new Scene();
    scene.current = world;
    const camera = new OrthographicCamera(-1,1,1,-1,1,4000);
    camera.position.z = 1800;
    const key = new DirectionalLight(0xffffff,2.7);
    const rim = new DirectionalLight(0xf6d5b5,1.8);
    key.position.set(-3,6,4);
    rim.position.set(4,1,-2);
    world.add(new AmbientLight(0xffffff,1.35),key,rim);

    let frame = 0, width = 0, height = 0, ready = false;
    function draw() {
      frame = 0;
      const model = subject.current;
      const pose = director.pose;
      if (!pose || !model || !width || !height || context!.isContextLost()) return;
      model.position.set(pose.x-width/2,height/2-pose.y,0);
      model.scale.setScalar(pose.size*factor.current/3.5);
      model.applyPose(pose);
      renderer.render(world,camera);
      if (!ready) { ready=true; onReady(true); }
    }
    const schedule = ()=>{ if (!frame) frame=requestAnimationFrame(draw); };
    invalidate.current = schedule;
    const unsubscribe = director.subscribe(schedule);
    const observer = new ResizeObserver(([entry])=>{
      ({width,height}=entry.contentRect);
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(1.5,Math.max(1,devicePixelRatio)));
      renderer.setSize(width,height,false);
      camera.left = -width/2;
      camera.right = width/2;
      camera.top = height/2;
      camera.bottom = -height/2;
      camera.updateProjectionMatrix();
      schedule();
    });
    observer.observe(element);
    const lost = ()=>{ ready=false; onReady(false); };
    element.addEventListener("webglcontextlost",lost);
    element.addEventListener("webglcontextrestored",schedule);
    return ()=>{
      observer.disconnect();
      unsubscribe();
      cancelAnimationFrame(frame);
      element.removeEventListener("webglcontextlost",lost);
      element.removeEventListener("webglcontextrestored",schedule);
      scene.current = null;
      renderer.dispose();
      onReady(false);
    };
  },[director,onReady]);

  useLayoutEffect(()=>{
    const world = scene.current;
    if (!world) return;
    const css = getComputedStyle(document.documentElement);
    const token = (name:string)=>css.getPropertyValue(name).trim();
    const model = plugin.create({ink:token("--circuit"),light:token("--mist"),edge:token("--gold")});
    subject.current = model;
    world.add(model);
    invalidate.current();
    return ()=>{
      world.remove(model);
      subject.current = null;
      model.dispose();
    };
  },[director,onReady,plugin,theme]);

  useLayoutEffect(()=>{ factor.current=scale; invalidate.current(); },[scale]);

  return <canvas ref={canvas} style={{position:"relative",display:"block",width:"100%",height:"100%"}}/>;
}
