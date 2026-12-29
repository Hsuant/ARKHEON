import type { ArticleSummary, IssueIndex } from "./article.ts";

import type { ProfileItem } from "./profile.ts";

export const blockDefaults = {
  cover:{label:"封面",title:"",brand:"ARKHEON",intro:"",button:"展开本期"},
  feature:{label:"选读",title:"Featured essay",article:"",button:"阅读全文"},
  topics:{label:"专题",title:"本期专题",limit:3},
  archive:{label:"归档",title:"",limit:"all" as number|"all"},
  text:{label:"随笔",title:"随笔",text:""},
  block:{label:"扩展",title:"",plugin:"",text:"",subtitle:"",items:[] as ProfileItem[]},
  list:{label:"最新",title:"最新文章",limit:6},
};
export type BlockType = keyof typeof blockDefaults;
export type HomeBlock = {id:string;enabled:boolean} & {
  [K in BlockType]:{type:K} & typeof blockDefaults[K]
}[BlockType];
export type HomeConfig = {schemaVersion:1;blocks:HomeBlock[]};
export type HomeIssue = IssueIndex & {home:HomeConfig;picks:ArticleSummary[]};

export function newBlock(type:BlockType,id:string):HomeBlock {
  return {id,type,enabled:true,...blockDefaults[type]} as HomeBlock;
}
export const initialHome:HomeConfig = {
  schemaVersion:1,
  blocks:(["cover","feature","topics","archive"] as const).map(type=>newBlock(type,type)),
};
