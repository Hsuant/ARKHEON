"use client";

import IndexLayout from "../../shared/IndexLayout";
import { useRouter } from "next/navigation";
import Pagination from "../../shared/Pagination";
import type { ArticleSummary } from "../../contracts/article";
import type { PageConfig } from "../../contracts/pages";
import { filterQuery, type CatalogPage, type CatalogView, type Filters } from "../../shared/filters/filters";
import { FilterBar } from "../../shared/filters/FilterBar";
import { useListing } from "../../shared/filters/useListing";
import ArticleCard from "./ArticleCard";
import "./catalog.css";

type Props = { view:CatalogView; data:CatalogPage<ArticleSummary> & {sizes:Record<string,number>;layout:PageConfig} };

export default function Catalog({ view, data:initial }:Props) {
  const {observer,data,pending,error} = useListing(view,initial);
  const router = useRouter();
  const topics = view === "topics";
  const {items,options,filters,total:count,page,pages,sizes} = data;
  const groups = new Map<string,ArticleSummary[]>();
  for (const a of items) {
    const key = topics ? a.topic : a.date.slice(0,4);
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(a);
  }
  const query = filterQuery(filters);
  const suffix = query ? "?"+query : "";
  const from = view+(query ? "&"+query : "")+(page>1 ? "&page="+page : "");

  function change(next:Filters) {
    const search = filterQuery(next);
    router.replace("/"+view+(search ? "?"+search : ""),{scroll:false});
  }

  return <IndexLayout view={view} suffix={suffix} layout={data.layout} tags={options.tags}>
        {observer}
        {pending && <p role="status">正在筛选…</p>}
        {error && <p role="alert">{error}</p>}
        {(data.layout.filters || query) && <FilterBar options={options} filters={filters} count={count} change={change}/>}
        {Array.from(groups,([label,items]) =>
          <section className="catalog-group" key={label}>
            <h2>{label}<small>{sizes[label]} 篇</small></h2>
            <div className="catalog-cards">
              {items.map(a => <ArticleCard key={a.id} article={a} from={from} illustrated={topics && !data.layout.compact} />)}
            </div>
          </section>)}
        {!count && <div className="catalog-empty">
          <p>{options.dates.length ? "没有同时符合这些条件的文章。" : "暂无文章。"}</p>
          {options.dates.length>0 && <button onClick={() => change({date:"",category:"",tags:[]})}>清除筛选</button>}
        </div>}
        <Pagination page={page} pages={pages} href={n=>"/"+view+(n===1 ? suffix : "?page="+n+(query ? "&"+query : ""))}/>
  </IndexLayout>;
}
