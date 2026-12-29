"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { queryLimit } from "../../contracts/keywords";
import Pagination from "../../shared/Pagination";
import { articlePath } from "../../shared/paths";
import IndexLayout from "../../shared/IndexLayout";
import { Highlight } from "../../shared/Highlight";
import { FilterBar } from "../../shared/filters/FilterBar";
import { useListing } from "../../shared/filters/useListing";
import { filterQuery, type CatalogPage, type Filters } from "../../shared/filters/filters";
import type { SearchHit } from "../../contracts/match";
import type { PageConfig } from "../../contracts/pages";
import "./search.css";

function searchParams(query:string, filters:Filters) {
  const params = new URLSearchParams(filterQuery(filters));
  if (query) params.set("q",query);
  return params.size ? "?"+params : "";
}

type Results = Omit<CatalogPage<SearchHit>,"items"> & {hits:SearchHit[];incomplete:boolean;layout:PageConfig};

export default function SearchView({initial}:{initial:Results}) {
  const {observer,data,query,error,pending} = useListing("search",initial);
  const {hits:results,incomplete,options,filters,page,pages,total} = data;
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number>(undefined);
  const selected = filterQuery(filters);
  const params = searchParams(query,filters);
  const from = "?from=search"+(params ? "&"+params.slice(1) : "")+(page>1 ? "&page="+page : "");

  useEffect(() => () => window.clearTimeout(timer.current),[]);

  function submit(value:string, next=filters) {
    window.clearTimeout(timer.current);
    const url = "/search"+searchParams(value.trim(),next);
    router.replace(url,{scroll:false});
  }

  function change(next:Filters) {
    const value = input.current?.value.trim() ?? query;
    submit(value,next);
  }

  return <IndexLayout view="search" suffix={selected ? "?"+selected : ""} layout={data.layout} tags={options.tags}>
    {observer}
    <form className="search-form" role="search" onSubmit={event=>{
      event.preventDefault();
      submit(input.current!.value);
    }}>
      <input id="query" ref={input} type="search" name="q" maxLength={queryLimit} aria-label="全站搜索" defaultValue={query}
        placeholder={data.layout.placeholder} autoComplete="off"
        onChange={e=>{
          window.clearTimeout(timer.current);
          if (!(e.nativeEvent as InputEvent).isComposing)
            timer.current = window.setTimeout(()=>submit(e.target.value),300);
        }}
        onCompositionEnd={e=>submit(e.currentTarget.value)} />
      <button type="submit" aria-label="搜索">
        <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="1.5" fill="none">
          <circle cx="10" cy="10" r="7.4"/><path d="m15.4 15.4 6 6"/>
        </svg>
      </button>
    </form>
    {error && <p role="alert">{error}</p>}
    {(data.layout.filters || selected) && <FilterBar options={options} filters={filters} count={total} change={change}/>}
    <section className="search-results" aria-busy={pending} aria-label="搜索结果">
      <div className="search-status" aria-live="polite">
        {pending ? "正在搜索…" : query ? "“"+query+"” 的搜索结果" : "全部文章"}
      </div>
      {incomplete && <p>部分文章暂时无法读取，结果可能不完整。</p>}
      {results.map(hit => <Link className="search-hit" key={hit.id}
        href={articlePath(hit.articleId ?? hit.id)+from+(hit.chapterId ? "#chapter-"+encodeURIComponent(hit.chapterId) : "")}>
        <div className="hit-meta">
          <Highlight text={hit.topic} query={query}/>
          {hit.chapterTitle && <span> / <Highlight text={hit.chapterTitle} query={query}/></span>}
          <time dateTime={hit.date}>{hit.date}</time>
        </div>
        <h2><Highlight text={hit.title} query={query}/></h2>
        {!data.layout.compact && <p><Highlight text={hit.excerpt} query={query}/></p>}
        <div className="hit-meta">
          <Highlight text={[hit.author,hit.category,...(hit.tags ?? []).map(tag=>"#"+tag)].filter(Boolean).join("　")} query={query}/>
        </div>
      </Link>)}
      {!results.length && !pending && <div className="catalog-empty">
        <p>没有符合条件的文章。</p>
        {selected && <button onClick={()=>change({date:"",category:"",tags:[]})}>清除筛选</button>}
        {query && <button onClick={()=>{
          input.current!.value = "";
          input.current!.focus();
          submit("");
        }}>清空关键词</button>}
      </div>}
    </section>
    <Pagination page={page} pages={pages} change={n=>router.push("/search"+params+(params ? "&" : "?")+"page="+n)}/>
  </IndexLayout>;
}
