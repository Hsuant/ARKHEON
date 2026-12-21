import { type Report, count } from "./model";

const kinds:Record<string,[string,string]> = {
  direct:["直接访问","#284f8c"],search:["搜索引擎","#489080"],internal:["站内跳转","#86acd8"],
  social:["社交平台","#ce8c53"],external:["其他外链","#9286b4"],
};

export default function Sources({items}:{items:Report["sources"]}) {
  const sum = items.reduce((n,item)=>n+item.views,0);
  let start = 0;
  const slices = items.map(({source,views})=>{
    const end = start+views/sum*100;
    const slice = kinds[source][1]+" "+start+"% "+end+"%";
    start=end;
    return slice;
  });
  return <section className="dash-sources">
    <div className="dash-heading"><h2>访问来源</h2><span>按浏览量</span></div>
    <div className="dash-ring" style={{background:sum ? "conic-gradient("+slices.join(",")+")" : "#e7eaee"}}>
      <div><strong>{count(sum)}</strong><span>总浏览量</span></div>
    </div>
    <ul>{Object.entries(kinds).map(([id,[label,color]])=>{
      const n = items.find(item=>item.source===id)?.views ?? 0;
      return <li key={id}><b style={{background:color}}/>{label}<span>{count(n)}</span>
        <small>{sum ? (100*n/sum).toFixed(1)+"%" : "—"}</small>
      </li>;
    })}</ul>
  </section>;
}
