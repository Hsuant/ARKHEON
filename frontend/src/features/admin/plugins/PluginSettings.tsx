import { dependencyError, type Registry, type Installation, type Manifest, type Plugins } from "../../../contracts/plugins";
import { mediaUrl, previewUrl } from "../../../models/media";
import { MediaPicker } from "../media/MediaPicker";
import { Toggle } from "../shared/Controls";
import Icon from "../shared/Icon";

type Props = Registry & {
  installPackage:()=>void;dirty:boolean;
  item:Manifest;data:Plugins;live:Plugins;change:(item?:Installation)=>void;choose:(pkg:Manifest)=>void;
  fallback:boolean;toggleFallback:()=>void;
};

export default function PluginSettings({item,data,live,change,choose,fallback,toggleFallback,packages,releases,installPackage,dirty}:Props) {
  const install = (version=item.versions[0]):Installation=>({version,enabled:true,amount:100,image:""});
  const {id,kind,label,description,requires} = item;
  const current = data[id];
  const published = live[id];
  const needed = packages.find(p=>p.id===requires?.id);
  const dependents = packages.filter(p=>p.requires?.id===id && data[p.id]);
  const scene = kind==="scene";
  const modern = current?.version===releases[0];
  const issue = !current && dependencyError({...data,[id]:install()},packages);
  function version(next:string) {
    if (next==="1.0.0" && (current.image || current.amount!==100) &&
        !confirm("基础版将重置参数并解除当前图版关联，继续切换？")) return;
    change({...install(next),enabled:current.enabled});
  }
  return <>
    <div className="plugin-title">
      <h2>{label}</h2>
      {current ? <div>{current.enabled ? "已启用" : "已禁用"}
        <Toggle label={"启用 "+label} on={current.enabled} change={()=>change({...current,enabled:!current.enabled})}/>
      </div> : <button className="action primary" disabled={dirty || !!issue} onClick={installPackage}><Icon name="plus"/>安装插件</button>}
    </div>
    <p>{description}</p>
    <div className="plugin-line"><span>发布者</span>{item.publisher} · {item.source==="community" ? "社区" : "内置"}</div>
    <div className="plugin-line"><span>宿主 API v{item.api}</span>
      {item.capabilities.map(c=>({"scene.render":"三维绘制","scene.poster":"静态图版","motion.transform":"页面变换","article.comments":"文章留言与管理","block.render":"页面模块","block.articles":"本期文章摘要"})[c]).join(" · ")}
    </div>
    <div className="plugin-line">
      <span>线上版本</span>
      <span>{published ? "v"+published.version+(published.enabled ? " · 已启用" : " · 已禁用") : "未安装"}</span>
    </div>
    <div className="plugin-line"><span>依赖检查</span>
      {needed ? <button onClick={()=>choose(needed)}>{needed.label} {requires?.version} <Icon name="right" size={14}/></button> : "无前置依赖"}
    </div>
    {issue && <p role="alert">{issue}</p>}
    {dependents.length>0 && <div className="plugin-line"><span>被依赖</span>
      {dependents.map(p=><button key={p.id} onClick={()=>choose(p)}>{p.label}<Icon name="right" size={14}/></button>)}
    </div>}
    {current && <>
      {kind==="block" ? <p>禁用或卸载并发布后，已添加的模块会隐藏，页面内配置仍保留。</p> : kind==="discussion" ? <p>禁用或卸载并发布后，评论区和管理接口同时关闭。历史留言会保留，重新启用后即可管理。</p> : <>
      <label className="plugin-line">使用版本
        <select aria-label="使用版本" value={current.version} onChange={e=>version(e.target.value)}>
          {item.versions.map(v=><option key={v} value={v}>{v} · {v===releases[0] ? "参数版" : "基础版"}</option>)}
        </select>
      </label>
      {modern ? <>
        <label className="plugin-slider">{scene ? "模型与图版大小" : "转场时长与淡出强度"}
          <output>{current.amount}%</output>
          <input type="range" aria-label="插件强度" min="60" max="120" step="5" value={current.amount}
            onChange={e=>change({...current,amount:Number(e.target.value)})}/>
        </label>
        {item.capabilities.includes("scene.poster") && <>
          <div className="plugin-line">
            <span>静态图版</span>
            <button disabled={!current.enabled} aria-pressed={fallback} onClick={toggleFallback}>{fallback ? "恢复动态预览":"预览静态图"}</button>
            <MediaPicker choose={m=>change({...current,image:mediaUrl(m.id)})}><Icon name="media"/>媒体库</MediaPicker>
          </div>
          {current.image && <div className="plugin-line"><img width="60" height="45" alt="插件静态图版" src={previewUrl(current.image,true)}/>
            <button onClick={()=>change({...current,image:""})}>解除关联</button>
          </div>}
          <p>关闭动效或设备无法加载三维场景时显示。</p>
        </>}
      </> : <p>基础版使用固定参数。切换至参数版可自定义{scene ? "模型大小和图版" : "转场强度"}。</p>}
      </>}
      <div className="plugin-line">
        {kind!=="discussion" && kind!=="block" && <button disabled={!modern || (current.amount===100 && !current.image)}
          onClick={()=>change({...current,amount:100,image:""})}><Icon name="reset" size={15}/>重置参数</button>}
        {current.remote ? <a href="/admin/community">在社区仓库管理</a> : <button className="remove-plugin" onClick={()=>{
          if (confirm("从草稿卸载 "+label+" 并移除其配置？发布后线上生效。")) change();
        }}><Icon name="trash" size={15}/>从草稿移除</button>}
      </div>
    </>}
  </>;
}
