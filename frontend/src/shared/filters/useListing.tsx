"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { request } from "../../api/response";
import type { CatalogView } from "./filters";

// Unfiltered catalogs already contain the requested page in the server HTML.
function WatchQuery({update}:{update:(value:string)=>void}) {
  const params = useSearchParams();
  useEffect(()=>update(params.toString()),[params,update]);
  return null;
}

export function useListing<T>(view:CatalogView|"search",initial:T) {
  const [search,setSearch] = useState("");
  const [result,setResult] = useState<{data:T;query:string;error?:string}>();
  const [pending,setPending] = useState(false);
  useEffect(()=>{
    const params = new URLSearchParams(search);
    const query = view==="search" ? params.get("q")?.trim() ?? "" : "";
    const filters = new URLSearchParams();
    for (const key of ["date","category","tag"])
      for (const value of params.getAll(key)) filters.append(key,value);
    if ((filters.size || view==="search") && params.has("page")) filters.set("page",params.get("page")!);
    if (query) filters.set("q",query);
    if (!filters.size) {
      setResult(undefined);
      setPending(false);
      return;
    }
    if (view!=="search") filters.set("view",view);
    const url = view==="search" ? "/api/site/search?" : "/api/site/catalog?";
    const controller = new AbortController();
    const {signal} = controller;
    setPending(true);
    request<T>(url+filters,{signal,cache:"no-store"}).then(data=>{
      if (!signal.aborted) setResult({data,query});
    },err=>{
      if (!signal.aborted) setResult({data:initial,query:"",error:err.message});
    }).finally(()=>{ if (!signal.aborted) setPending(false); });
    return ()=>controller.abort();
  },[view,search,initial]);
  const observer = <Suspense fallback={null}><WatchQuery update={setSearch}/></Suspense>;
  return {observer,pending,data:result?.data ?? initial,query:result?.query ?? "",error:result?.error};
}
