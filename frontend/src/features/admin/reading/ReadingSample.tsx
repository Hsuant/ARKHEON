import type { ReadingConfig } from "../../../contracts/reading";
import ArticleContent from "../../articles/ArticleContent";

export default function ReadingSample({settings}:{settings:ReadingConfig}) {
  return <ArticleContent query="" catalog="" article={{
    id:"sample",articleId:"sample",title:"沿河而行",topic:"城市手记",date:"2026-06-18",author:"林舟",
    summary:"从清晨的码头走到旧城，在河岸的石阶上读一座城的时间。",
    cover:"/embedding.webp",presentation:settings,chapters:[
      {id:"pier",title:"清晨的码头",paragraphs:["六点的渡船刚刚离岸。水面还留着两道浅白的波纹，卖早点的人已经把蒸笼搬到街口。","我沿着旧堤向北走。石栏杆上有一道深浅分明的水痕，正好与手掌齐平。"],note:"旧码头在上世纪八十年代以前一直是过河的主要通道。"},
      {id:"bridge",title:"桥下的书摊",paragraphs:["桥洞下支着两块木板，几摞旧书压着一张手绘的街巷图。图上那条通往渡口的小路，今天还在。"]},
    ],
  }}/>;
}
