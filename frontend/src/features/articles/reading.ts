const clamp = (n: number) => Math.min(1, Math.max(0,n));

export function readingState(y: number, end: number, height: number, tops: number[]) {
  const progress = y + height >= end - 1 ? 1 : clamp(y / (end-height));
  const slides = tops.map(top => clamp((.85 - (top-y)/height) / .30));
  const active = progress === 1 ? tops.length-1 :
    Math.max(0,tops.findLastIndex(top => top-y <= height*.38));
  return { progress, slides, active };
}
