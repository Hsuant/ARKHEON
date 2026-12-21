import "./filters.css";
import type { Filters, optionsFor } from "./filters";

const empty = { date:"",category:"",tags:[] };

export function FilterBar({ options, filters, change, count }: {
  options:ReturnType<typeof optionsFor>;
  filters:Filters;
  change:(next:Filters) => void;
  count:number;
}) {
  const { date, category, tags } = filters;
  const years = options.dates.filter(d => d.length===4);
  function toggle(tag:string) {
    change({ ...filters,tags:tags.includes(tag) ? tags.filter(t => t!==tag) : [...tags,tag] });
  }

  return <section className="filter-bar" aria-label="筛选文章">
    <div className="filter-line">
      <select aria-label="按时间筛选" value={date} onChange={e => change({...filters,date:e.target.value})}>
        <option value="">全部时间</option>
        {years.map(year => <optgroup key={year} label={year+" 年"}>
          <option value={year}>{year} 全年</option>
          {options.dates.filter(d => d.startsWith(year+"-")).map(month =>
            <option key={month} value={month}>{month}</option>)}
        </optgroup>)}
      </select>
      <select aria-label="按分类筛选" value={category} onChange={e => change({...filters,category:e.target.value})}>
        <option value="">全部分类</option>
        {options.categories.map(c => <option key={c}>{c}</option>)}
      </select>
      <button disabled={!date && !category && !tags.length} onClick={() => change(empty)}>重置</button>
      <span role="status">共 {count} 篇</span>
    </div>
    {options.tags.length>0 && <div className="tag-line" role="group" aria-label="标签，需同时包含所选标签">
      {options.tags.map(tag => <button key={tag} aria-pressed={tags.includes(tag)}
        onClick={() => toggle(tag)}>#{tag}</button>)}
    </div>}
  </section>;
}
