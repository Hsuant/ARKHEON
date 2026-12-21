export function sizeLabel(n:number) {
  if (n<1024) return n+" B";
  return n<1048576 ? (n/1024).toFixed(1)+" KB" : (n/1048576).toFixed(1)+" MB";
}

export const message = (e:unknown)=>e instanceof Error ? e.message : "操作失败，请稍后重试。";
