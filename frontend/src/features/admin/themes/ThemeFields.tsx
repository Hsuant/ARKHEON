import { useState } from "react";
import type { Options } from "../../../models/appearance";
import { fonts, type ThemeConfig } from "../../../models/theme";
import { colorNames, type Palette } from "../../../contracts/palettes";
import { mediaUrl, previewUrl } from "../../../models/media";
import { MediaPicker } from "../media/MediaPicker";
import { Toggle, type EditorProps } from "../shared/Controls";
import Icon from "../shared/Icon";

type Props = EditorProps<ThemeConfig>;
type Group = keyof ThemeConfig["defaults"];
const tabs = ["配色","字体","布局","动效"];
const colorKeys = Object.keys(colorNames) as (keyof Palette)[];

function contrast(a:string,b:string) {
  function luminance(hex:string) {
    const [r,g,b] = hex.slice(1).match(/../g)!.map(pair=>{
      const s = parseInt(pair,16)/255;
      return s<=.04045 ? s/12.92 : ((s+.055)/1.055)**2.4;
    });
    return .2126*r+.7152*g+.0722*b;
  }
  const x = luminance(a), y = luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}

function ColorInput({name,value,change}:{name:string;value:string;change:(color:string)=>void}) {
  const [text,type] = useState<string>();
  return <div>{name}
    <span>
      <input type="color" aria-label={name} value={value} onChange={e=>change(e.target.value)}/>
      <input type="text" value={text ?? value.toUpperCase()} maxLength={7} aria-label={name+"色值"}
        onFocus={e=>e.target.select()} onBlur={()=>type(undefined)}
        onKeyDown={e=>{if (e.key==="Enter") e.currentTarget.blur();}}
        onChange={e=>{
          const hex = e.target.value;
          type(hex);
          if (/^#?[a-f0-9]{6}$/i.test(hex)) change("#"+hex.slice(-6).toLowerCase());
        }}/>
    </span>
  </div>;
}

function PaletteFields({data,edit,palettes}:Props & {palettes:Record<string,Palette>}) {
  const id = data.defaults.theme;
  const colors = data.colors[id];
  const ratio = contrast(colors.ink,colors.paper);
  return <>
    <div className="theme-row"><h3>主题配色</h3>
      <button onClick={()=>edit(d=>{d.colors[id]={...palettes[id]};})}><Icon name="reset" size={15}/>重置配色</button>
    </div>
    <div className="theme-colors">
      {colorKeys.map(key=><ColorInput key={id+key} name={colorNames[key]} value={colors[key]}
        change={color=>edit(d=>{d.colors[id][key]=color;})}/>)}
    </div>
    <p data-low={ratio<4.5}>纸张与墨色对比度　{ratio.toFixed(2)} ∶ 1{ratio<4.5 && "　建议提高至 4.5 以上"}</p>
  </>;
}

function Typography({data,edit}:Props) {
  return <>
    <h3>字体搭配</h3>
    {(["heading","body"] as const).map(key=><label key={key} className="theme-row">
      {key==="heading" ? "标题与文章":"导航与导语"}
      <select value={data[key]} onChange={e=>edit(d=>{d[key]=e.target.value as ThemeConfig["heading"];})}>
        {Object.entries(fonts).map(([id,font])=><option key={id} value={id}>{font.label}</option>)}
      </select>
    </label>)}
    <label>导语与正文字号 <output>{data.size}%</output>
      <input type="range" aria-label="导语与正文字号" min="85" max="125" step="5" value={data.size}
        onChange={e=>edit(d=>{d.size=Number(e.target.value);})}/>
    </label>
    <p>使用访客设备上的可用字体，缺少所选字体时回退到系统字体。</p>
  </>;
}

function Layout({data,edit}:Props) {
  return <>
    {data.design==="minimal" ? <p>单栏正文居中排列，首页按模块顺序自然滚动，文章使用简洁单栏。</p> : <>
      <h3>桌面版式</h3>
      <div className="theme-options">
        {["左文右图","左图右文"].map((label,i)=><button key={label} aria-pressed={data.mirror===!!i}
          onClick={()=>edit(d=>{d.mirror=!!i;})}>{label}</button>)}
      </div>
    </>}
    <label>页面边距 <output>{data.margin} vw</output>
      <input type="range" aria-label="页面边距" min="3" max="9" value={data.margin}
        onChange={e=>edit(d=>{d.margin=Number(e.target.value);})}/>
    </label>
    <div className="theme-row">
      <h3>首页标志</h3>
      <MediaPicker choose={item=>edit(d=>{d.logo=mediaUrl(item.id);})}><Icon name="media"/>媒体库</MediaPicker>
    </div>
    <div className="theme-logo">
      {data.logo ? <img src={previewUrl(data.logo,true)} alt="自定义标志"/> : <Icon name="logo" size={36}/>}
      {data.logo ? <button onClick={()=>edit(d=>{d.logo="";})}>恢复默认标志</button> : "使用默认标志"}
    </div>
  </>;
}

export default function ThemeFields({data,edit,catalog,palettes}:Props & {catalog:Options;palettes:Record<string,Palette>}) {
  const [tab,setTab] = useState(0);
  const minimal = data.design==="minimal";
  function choose(group:Group,id:string) {
    edit(d=>{
      d.defaults[group]=id;
      if (!d.enabled[group].includes(id)) d.enabled[group].push(id);
    });
  }
  function availability(group:Group) {
    return <div className="theme-choices">
      {catalog[group].map(({id,label})=><label key={id}>
        <input type="checkbox" checked={data.enabled[group].includes(id)} disabled={data.defaults[group]===id}
          onChange={e=>edit(d=>{
            if (e.target.checked) d.enabled[group].push(id);
            else d.enabled[group]=d.enabled[group].filter(item=>item!==id);
          })}/>{label}
      </label>)}
    </div>;
  }

  return <>
    <h3>默认配色</h3>
    <div className="theme-presets">
      {catalog.theme.map(({id,label})=>{
        const {paper,ink,blue,gold} = data.colors[id];
        const active = data.defaults.theme===id;
        return <button key={id} aria-pressed={active} onClick={()=>choose("theme",id)}>
          <span aria-hidden="true" style={{background:paper,color:ink}}>Aa
            <b style={{background:blue}}/><b style={{background:gold}}/>
          </span>
          {label}{active && <Icon name="check" size={14}/>}
        </button>;
      })}
    </div>
    <div className="theme-tabs">
      {tabs.slice(0,minimal ? 3 : 4).map((name,i)=><button key={name} aria-pressed={i===tab} onClick={()=>setTab(i)}>{name}</button>)}
    </div>
    <div className="theme-panel">
      {tab===0 ? <PaletteFields palettes={palettes} data={data} edit={edit}/> :
        tab===1 ? <Typography data={data} edit={edit}/> :
        tab===2 ? <Layout data={data} edit={edit}/> : <>
          <div className="theme-row"><h3>启用动态效果</h3>
            <Toggle on={data.animated} label="启用动态效果" change={()=>edit(d=>{d.animated=!d.animated;})}/>
          </div>
          {(["scene","motion"] as const).map(group=><div key={group}>
            <h4>{group==="scene" ? "首页与文章场景":"页面转场"}</h4>
            <div className="theme-options">
              {catalog[group].map(({id,label})=><button key={id} disabled={group==="motion" && !data.animated}
                aria-pressed={id===data.defaults[group]} onClick={()=>choose(group,id)}>{label}</button>)}
            </div>
          </div>)}
          <p>关闭后使用静态图版。访客系统开启「减少动态效果」时也会自动使用静态图版。</p>
        </>}
    </div>
    <details className="theme-policy">
      <summary>读者可选范围</summary>
      <p>保留范围内的个人偏好。默认项始终启用。</p>
      {availability("theme")}{!minimal && <>{availability("scene")}{availability("motion")}</>}
    </details>
  </>;
}
