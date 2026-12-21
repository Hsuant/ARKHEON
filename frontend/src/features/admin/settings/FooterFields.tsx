import type { FooterGroup, FooterLink } from "../../../contracts/footerConfig";
import type { Documents } from "../../../contracts/documents";
import { Add, Field, Order, Toggle, type EditorProps } from "../shared/Controls";

function Links({data,edit}:EditorProps<FooterLink[]>) {
  return <>
    {data.map((link,i)=><div className="link-row" key={i}>
      <Field label="链接名称" value={link.label} change={v=>edit(d=>d[i].label=v)}/>
      <Field label="地址" hint="/about 或 https://…" value={link.href} change={v=>edit(d=>d[i].href=v)}/>
      <Order<FooterLink> label={"链接 "+(link.label || i+1)} index={i} count={data.length} update={edit}/>
    </div>)}
    <Add label="添加链接" click={()=>edit(d=>d.push({label:"",href:""}))}/>
  </>;
}

export default function FooterFields({data,edit}:EditorProps<Documents["footer"]>) {
  return <div className="fields">
    <div className="row">显示全站页脚<Toggle label="显示全站页脚" on={data.enabled} change={()=>edit(d=>d.enabled=!d.enabled)}/></div>
    <div className="pair">
      <Field label="品牌名称" value={data.brand} change={v=>edit(d=>d.brand=v)}/>
      <Field label="标语" value={data.tagline} change={v=>edit(d=>d.tagline=v)}/>
    </div>
    <Field label="站点描述" rows={2} value={data.description} change={v=>edit(d=>d.description=v)}/>
    <div className="pair">
      <Field label="版权信息" value={data.copyright} change={v=>edit(d=>d.copyright=v)}/>
      <Field label="回顶文字" value={data.topLabel} change={v=>edit(d=>d.topLabel=v)}/>
    </div>
    <div className="row tools"><h3>导航分组</h3>
      <Add label="添加分组" click={()=>edit(d=>d.groups.push({title:"",links:[]}))}/></div>
    {data.groups.map((group,i)=><div className="nested" key={i}>
      <div className="row">
        <Field label="分组名称" value={group.title} change={v=>edit(d=>d.groups[i].title=v)}/>
        <Order<FooterGroup> label={"分组 "+(group.title || i+1)} index={i} count={data.groups.length}
          update={fn=>edit(d=>fn(d.groups))}/>
      </div>
      <Links data={group.links} edit={fn=>edit(d=>fn(d.groups[i].links))}/>
    </div>)}
    <h3>底部附加链接</h3>
    <Links data={data.links} edit={fn=>edit(d=>fn(d.links))}/>
  </div>;
}
