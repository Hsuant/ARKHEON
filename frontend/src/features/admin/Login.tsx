"use client";

import { useActionState, useState } from "react";
import { login } from "../../api/editor";
import Icon from "./shared/Icon";

export default function Login({configured,tab}:{configured:boolean;tab?:string}) {
  const [error,submit,pending] = useActionState(login,"");
  const [show,toggle] = useState(false);
  return <main className="studio sign-in">
    <aside>
      <a href="/" className="imprint"><Icon name="logo" size={31}/>ARKHEON</a>
      <div className="plate"/>
      <div className="caption"><i>A Personal Journal</i><span>分层网络　图版 01</span></div>
    </aside>
    <section>
      <form action={submit}>
        {(tab==="articles" || tab==="comments" || tab==="media" || tab==="pages" || tab==="reading" || tab==="home" || tab==="themes" || tab==="plugins" || tab==="community" || tab==="blocks" || tab==="footer" || tab==="profile" || tab==="settings") && <input type="hidden" name="tab" value={tab}/>}
        <h1>登录编辑室</h1>
        <p>管理文章、媒体、个人资料与站点外观</p>
        <label>管理员账号<span><Icon name="profile"/><input name="username" autoComplete="username" required defaultValue="admin"/></span></label>
        <label>密码<span><Icon name="lock"/><input type={show ? "text":"password"} name="password"
          autoComplete="current-password" placeholder="输入管理员密码" required maxLength={256}/>
          <button type="button" aria-label={show ? "隐藏密码":"显示密码"} onClick={()=>toggle(!show)}>
            <Icon name={show ? "hide":"eye"}/></button></span></label>
        {error && <p role="alert">{error}</p>}
        {!configured && <div className="setup">首次使用，请在项目目录运行 <code>npm run admin:init</code> 创建管理员，再用终端生成的密码登录。</div>}
        <button className="action primary" disabled={pending}>{pending ? "登录中…":"登录"}<Icon name="right"/></button>
        <a href="/">返回博客 <Icon name="link" size={15}/></a>
      </form>
    </section>
  </main>;
}
