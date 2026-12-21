import type { ScenePlugin } from "../scene/plugin";
import { Registry } from "./Registry.ts";
import { registerScenes } from "../../plugins/registry.ts";

export const scenes = new Registry<ScenePlugin>()
  .register("transformer","Transformer",async () => {
    const { Transformer } = await import("./transformer/Transformer");
    return { create:palette=>new Transformer(palette) };
  })
  .register("embedding","Embedding",async () => {
    const { Embedding } = await import("./embedding/Embedding");
    return { create:palette=>new Embedding(palette) };
  })
  .register("orbit","星轨",async () => {
    const { Orbit } = await import("./embedding/Orbit");
    return { create:palette=>new Orbit(palette) };
  });
registerScenes(scenes);
