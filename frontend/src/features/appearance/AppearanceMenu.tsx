"use client";

import { useAppearance } from "./Experience";
import { colorStyle } from "./tokens";
import { fields } from "../../models/appearance";
import "./appearance.css";

const names = { theme:"页面配色", scene:"3D 主体", motion:"页面动效" };

export default function AppearanceMenu() {
  const { config, preview, policy, settings, change, loading, notice } = useAppearance();
  const minimal = config.design==="minimal";
  return <>
    <button disabled={preview} className="appearance-trigger" popoverTarget="appearance" aria-label="外观设置" title="外观设置">
      <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9.3" fill="none" stroke="currentColor" strokeWidth="1.55"/>
        <path d="M12 2.7a9.3 9.3 0 0 1 0 18.6Z" fill="currentColor"/>
      </svg>
      <span>外观</span>
    </button>
    <div id="appearance" popover="auto" role="dialog" aria-label="外观设置" data-lenis-prevent="">
      <header>
        <h2>外观设置</h2>
        <button popoverTarget="appearance" popoverTargetAction="hide" aria-label="关闭外观设置">×</button>
      </header>
      {fields.map(key=>minimal && key!=="theme" || key==="motion" && !config.animated ? null : <fieldset key={key} disabled={loading}>
        <legend>{names[key]}</legend>
        <div className="choices">
          {policy.options[key].map(({id,label})=>
            <button key={id} value={id} aria-pressed={settings[key]===id} onClick={()=>change({[key]:id})}>
              {key==="theme" && <span className="swatch" style={preview ? colorStyle(config.colors[id]) : undefined} data-theme={id} aria-hidden="true"/>}
              {label}
            </button>)}
        </div>
      </fieldset>)}
      {minimal ? null : config.animated ? <p className="reduced-note">系统已减弱动态效果，当前使用静态图版。</p> :
        <p>站点已关闭动态效果，当前使用静态图版。</p>}
      <footer>
        <span role="status">{loading ? "正在加载…" : notice || "自动保存到此浏览器"}</span>
        <button disabled={loading} onClick={()=>change(null)}>恢复默认</button>
      </footer>
    </div>
  </>;
}
