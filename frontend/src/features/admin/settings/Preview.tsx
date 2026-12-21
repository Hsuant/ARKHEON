import { memo, useRef, useState } from "react";
import { publicProfile } from "../../../contracts/profile";
import type { Documents } from "../../../contracts/documents";
import ProfileCopy from "../../about/ProfileCopy";
import SiteFooter from "../../../shared/SiteFooter";
import Icon from "../shared/Icon";

function Copy({about,footer}:{about?:Documents["about"];footer?:Documents["footer"]}) {
  if (about) {
    return <div className="proof-page">
      {!about.avatar && <div className="proof-art"/>}
      <ProfileCopy content={publicProfile(about)} preview/>
    </div>;
  }
  if (!footer?.enabled) return <p className="off">页脚已隐藏</p>;
  return <SiteFooter content={footer} preview/>;
}

function Preview({about,footer}:{about?:Documents["about"];footer?:Documents["footer"]}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open,setOpen] = useState(false);
  function show() {
    setOpen(true);
    dialog.current?.showModal();
  }
  const [mobile,setMobile] = useState(false);
  const copy = <div inert><Copy about={about} footer={footer}/></div>;
  return <>
    <aside className="proof">
      <div className="row"><span>实时预览</span>
        <button title="放大预览" onClick={show}><Icon name="expand"/></button>
      </div>
      <div className="proof-scroll small-proof">{copy}</div>
    </aside>
    <button className="action preview-btn" onClick={show}><Icon name="eye"/>预览</button>
    <dialog ref={dialog} onClose={()=>setOpen(false)} aria-label="草稿预览">
      <div className="row">
        <strong>草稿预览</strong>
        <div className="modes">
          <button aria-pressed={!mobile} onClick={()=>setMobile(false)}>桌面</button>
          <button aria-pressed={mobile} onClick={()=>setMobile(true)}>手机</button>
        </div>
        <button title="关闭预览" onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
      </div>
      <div className={"proof-scroll"+(mobile ? " small-proof phone":"")}>{open && copy}</div>
    </dialog>
  </>;
}

export default memo(Preview);
