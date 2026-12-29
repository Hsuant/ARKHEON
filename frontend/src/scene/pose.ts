export type Anchor = { x: number; y: number; size: number };
export type Pose = Anchor & {
  pitch: number;
  yaw: number;
  roll: number;
  gap: number;
  spread: number;
  focus: number;
};

// Angles in radians, distances in the model's local coordinate system.
const keyframes = {
  cover:{ pitch: .50, yaw: -.66, roll: -.09, gap: .54, spread: 0 },
  feature:{ pitch: .26, yaw: .78, roll: .12, gap: .76, spread: .59 },
  topics:{ pitch: .64, yaw: -.48, roll: 0, gap: 1.12, spread: .08 },
  archive:{ pitch: .19, yaw: .22, roll: -1.53, gap: .39, spread: 0 },
};
export type SheetAnchor = Anchor & {frame:keyof typeof keyframes};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
export function progressAt(y: number, tops: number[], viewport = Infinity) {
  const i = tops.findIndex(top => top > y);
  if (i < 0) return tops.length - 1;
  if (!i) return 0;
  // Leave taller pages in normal flow until their last screen is reached.
  const length = Math.min(viewport, tops[i]-tops[i-1]);
  return i - 1 + clamp(1 - (tops[i] - y) / length);
}

// Only finish a deliberate turn. Small wheel steps and overflow stay scrollable.
export function settleAt(y:number, direction:number, tops:number[], viewport:number) {
  const progress = progressAt(y,tops,viewport);
  const i = Math.floor(progress);
  const part = progress-i;
  if (!part || !direction) return;
  if (direction>0 && part>=.28) return tops[i+1];
  if (direction<0 && part<=.72) return Math.max(tops[i],tops[i+1]-viewport);
}

export function poseAt(progress: number, anchors: SheetAnchor[], mobile: boolean, focus = -1): Pose {
  const i = Math.floor(progress);
  const t = clamp(progress - i);
  const u = t * t * (3 - 2 * t);
  const mix = (a: number, b: number) => a + (b - a) * u;
  const a = anchors[i], b = anchors[i + 1] ?? a;
  const from = keyframes[a.frame], to = keyframes[b.frame];
  const flip = Math.sin(Math.PI * u);
  return {
    x: mix(a.x, b.x), y: mix(a.y, b.y),
    size: mix(a.size, b.size) * (1 - (mobile ? .36 : .39) * flip),
    pitch: mix(from.pitch, to.pitch) + flip * (mobile ? .44 : .9),
    yaw: mix(from.yaw, to.yaw),
    roll: mix(from.roll, to.roll) + flip * .16,
    gap: mix(from.gap, to.gap),
    spread: mix(from.spread, to.spread),
    focus: (t<=.12 && a.frame==="topics") || (t>=.88 && b.frame==="topics") ? focus : -1,
  };
}
