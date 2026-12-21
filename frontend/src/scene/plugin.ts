import type { Group } from "three";
import type { Pose } from "./pose";

export type Palette = { ink: string; light: string; edge: string };

export interface Subject extends Group {
  applyPose(pose: Pose): void;
  dispose(): void;
}

export interface ScenePlugin {
  create(palette: Palette): Subject;
}
