"use client";

import { useActionState, useState } from "react";
import { login } from "../../api/editor";
import Icon from "./shared/Icon";

export default function Login({configured,mustReset,tab}:{configured:boolean;mustReset:boolean;tab?:string}) {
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
        <h1>{mustReset ? "设置管理员账号" : "登录编辑室"}</h1>
        <p>{mustReset ? "首次登录前，请更换默认账号和初始化密码。" : "管理文章、媒体、个人资料与站点外观"}</p>
        {mustReset ? <input type="hidden" name="username" value="admin"/> :
          <label>管理员账号<span><Icon name="profile"/><input name="username" autoComplete="username" required placeholder="输入管理员账号"/></span></label>}
        <label>{mustReset ? "初始化密码" : "密码"}<span><Icon name="lock"/><input type={show ? "text":"password"} name="password"
          autoComplete="current-password" placeholder={mustReset ? "输入终端生成的临时密码" : "输入管理员密码"} required maxLength={512}/>
          <button type="button" aria-label={show ? "隐藏密码":"显示密码"} onClick={()=>toggle(!show)}>
            <Icon name={show ? "hide":"eye"}/></button></span></label>
        {mustReset && <>
          <label>新管理员账号<span><Icon name="profile"/><input name="newUsername" autoComplete="username"
            placeholder="3 至 32 个字符，不能使用 admin" required/></span></label>
          <label>新密码<span><Icon name="lock"/><input name="newPassword" type="password" autoComplete="new-password"
            placeholder="至少 15 个字符" required minLength={15} maxLength={512}/></span></label>
          <label>确认新密码<span><Icon name="lock"/><input name="confirm" type="password" autoComplete="new-password"
            placeholder="再次输入新密码" required minLength={15} maxLength={512}/></span></label>
          <p className="setup">使用 15 至 256 个字符，避开账号、常用密码和连续或重复的字符。建议用密码管理器生成随机密码。</p>
        </>}
        {error && <p role="alert">{error}</p>}
        {!configured && <div className="setup">首次使用，请在项目目录运行 <code>npm run admin:init</code>，刷新页面后用初始化密码设置新账号和密码。</div>}
        <button className="action primary" disabled={pending}>{pending ? "验证中…" : mustReset ? "保存并登录" : "登录"}<Icon name="right"/></button>
        <a href="/">返回博客 <Icon name="link" size={15}/></a>
      </form>
    </section>
  </main>;
}
