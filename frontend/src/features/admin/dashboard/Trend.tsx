import { useState } from "react";
import { count, type Day } from "./model";

const metrics = [
  {key:"views",label:"页面浏览",color:"#284f8c"},
  {key:"reads",label:"文章阅读",color:"#227568"},
  {key:"sessions",label:"会话次数",color:"#98572d"},
] as const;
const date = (row:Day)=>row.day.slice(5).replace("-","/");

export default function Trend({series,previous}:{series:Day[];previous:number}) {
  const [metric,select] = useState(0);
  const [hover,point] = useState<number>();
  const {key,label,color} = metrics[metric];
  const total = (field:typeof key)=>series.reduce((sum,d)=>sum+d[field],0);
  const peak = Math.max(...series.map(row=>row[key]));
  const step = Math.max(1,Math.ceil(peak/4));
  const x = (i:number)=>i*1000/(series.length-1);
  const y = (row:Day)=>160-row[key]*40/step;
  const line = series.map((row,i)=>(i ? "L" : "M")+x(i)+" "+y(row)).join(" ");
  const index = hover ?? series.length-1;
  const current = series[index];
  const delta = total("views")-previous;
  return <section className="dash-trend">
    <div className="dash-heading">
      <h2>访问趋势</h2>
      <span>浏览量较前 {series.length} 天 {delta>0 ? "+" : ""}{count(delta)}</span>
    </div>
    <div className="dash-metrics">
      {metrics.map(({key,label,color},i)=><button key={key} aria-pressed={i===metric}
        style={{borderColor:i===metric ? color : "transparent"}} onClick={()=>select(i)}>
        <span>{label}</span><strong style={{color:i===metric ? color : undefined}}>{count(total(key))}</strong>
      </button>)}
    </div>
    <div className="dash-graph" style={{color}}>
      <div className="dash-scale">{[4,3,2,1,0].map(n=><span key={n}>{count(n*step)}</span>)}</div>
      <div className="dash-plot" role="slider" tabIndex={0} aria-label={label+"每日数据"} aria-valuemin={1}
        aria-valuemax={series.length} aria-valuenow={index+1} aria-valuetext={current.day+" "+current[key]}
        onBlur={()=>point(undefined)} onFocus={()=>point(series.length-1)}
        onKeyDown={e=>{
          if (["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) {
            e.preventDefault();
            point(e.key==="Home" ? 0 : e.key==="End" ? series.length-1 :
              Math.max(0,Math.min(series.length-1,index+(e.key==="ArrowRight" ? 1 : -1))));
          }
        }} onPointerMove={e=>{
          const box = e.currentTarget.getBoundingClientRect();
          point(Math.round(Math.min(1,Math.max(0,(e.clientX-box.left)/box.width))*(series.length-1)));
        }} onPointerLeave={()=>point(undefined)}>
        <svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="visit-fill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={color} stopOpacity=".18"/><stop offset="1" stopColor={color} stopOpacity=".02"/>
          </linearGradient></defs>
          {[0,40,80,120,160].map(y=><path key={y} d={"M0 "+y+"H1000"} stroke="#dce0e4" strokeDasharray={y===160 ? "" : "4 5"}/>)}
          <path d={line+"L1000 160H0Z"} fill="url(#visit-fill)"/>
          <path d={line} vectorEffect="non-scaling-stroke" fill="none" stroke={color} strokeWidth="2.3" strokeLinejoin="round"/>
        </svg>
        {!peak && hover===undefined && <span className="dash-empty">所选时段暂无{label}数据</span>}
        {hover!==undefined && <div className="dash-marker" style={{left:x(index)/10+"%"}}>
          <b style={{top:y(current)/1.6+"%"}}/>
          <output style={{transform:index>series.length/2 ? "translateX(-100%)" : ""}}>
            {date(current)}　{label} {count(current[key])}
          </output>
        </div>}
      </div>
      <div className="dash-dates">{Array.from({length:series.length===7 ? 7 : 5},(_,i)=>{
        const pos = Math.round(i*(series.length-1)/(series.length===7 ? 6 : 4));
        return <span key={i} style={{left:x(pos)/10+"%"}}>{date(series[pos])}</span>;
      })}</div>
    </div>
    <p>按北京时间统计。会话在同一标签页内按日去重，文章阅读按详情页浏览计。</p>
  </section>;
}
