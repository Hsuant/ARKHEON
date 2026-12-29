import { useEffect, useState, type ComponentProps } from "react";
import { request } from "../../../api/response";
import { fixedPages, type PageConfig } from "../../../contracts/pages";
import type { AboutContent } from "../../../contracts/profile";
import IndexLayout from "../../../shared/IndexLayout";
import ProfileCopy from "../../about/ProfileCopy";
import Catalog from "../../catalog/Catalog";
import SearchView from "../../search/SearchView";

type Content = AboutContent | ComponentProps<typeof Catalog>["data"] | ComponentProps<typeof SearchView>["initial"];

export default function PagePreview({id,layout}:{id:string;layout:PageConfig}) {
  const [data,setData]=useState<Content>();
  const [error,warn]=useState("");
  const fixed=Object.hasOwn(fixedPages,id);
  const {size,priority}=layout;
  useEffect(()=>{
    if (!fixed) return;
    const controller=new AbortController();
    const params=new URLSearchParams({id,view:id,size:String(Math.min(48,Math.max(1,Math.floor(size)))),priority});
    const timer=setTimeout(()=>{
      request<Content>("/admin/api/pagepreview?"+params,{signal:controller.signal}).then(next=>{
        setData(next);
        warn("");
      },e=>{if (!controller.signal.aborted) warn(e.message);});
    },180);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[fixed,id,size,priority]);
  if (!fixed) return <IndexLayout view="custom" layout={layout}/>;
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p>正在读取页面…</p>;
  if ("sections" in data) return <IndexLayout view="about" layout={layout}><ProfileCopy content={data} preview/></IndexLayout>;
  return <div inert>
    {"hits" in data ? <SearchView initial={{...data,layout}}/> :
      <Catalog view={id==="topics" ? "topics" : "archive"} data={{...data,layout}}/>}
  </div>;
}
