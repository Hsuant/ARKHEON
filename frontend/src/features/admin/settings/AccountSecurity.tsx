import { useContext, useState, type FormEvent } from "react";
import { updateAccount } from "../../../api/editor";
import { AdminName } from "../shared/AdminNavigation";
import { message } from "../shared/format";

export default function AccountSecurity({blocked}:{blocked:boolean}) {
  const username = useContext(AdminName);
  const [open,setOpen] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,fail] = useState("");

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || blocked) return;
    const form = new FormData(event.currentTarget);
    if (form.get("newPassword")!==form.get("confirm")) return fail("两次输入的新密码不一致。");
    if (String(form.get("newUsername")).trim()===username && !form.get("newPassword"))
      return fail("请修改账号或填写新密码。");
    fail("");
    setBusy(true);
    try { await updateAccount(form); }
    catch (err) { fail(message(err)); setBusy(false); }
  }

  return <section className="account-security fields" aria-labelledby="security-heading">
    <div className="row">
      <div><h3 id="security-heading">账号安全</h3><p>当前账号　{username}</p></div>
      <button className="action" aria-expanded={open} disabled={busy}
        onClick={()=>{setOpen(!open);fail("");}}>{open ? "取消" : "修改账号或密码"}</button>
    </div>
    {open && <form onSubmit={submit}>
      <fieldset className="fields" disabled={busy}>
        <label className="field">管理员账号
          <input name="newUsername" autoComplete="username" defaultValue={username} required/>
        </label>
        <p>新账号须为 3 至 32 个字符，包含文字或数字，可搭配点、短横线或下划线，不能使用 admin。</p>
        <label className="field">原密码
          <input name="password" type="password" autoComplete="current-password" required maxLength={512} placeholder="修改前需要验证原密码"/>
        </label>
        <div className="pair">
          <label className="field">新密码
            <input name="newPassword" type="password" autoComplete="new-password" minLength={15} maxLength={512} placeholder="只改账号时留空"/>
          </label>
          <label className="field">确认新密码
            <input name="confirm" type="password" autoComplete="new-password" minLength={15} maxLength={512} placeholder="再次输入新密码"/>
          </label>
        </div>
        <p>新密码须为 15 至 256 个字符，不能与原密码相同。请避开账号、常用密码和连续或重复的字符。</p>
        {error && <p role="alert">{error}</p>}
        <div className="footnote">
          <span>{blocked ? "请先保存或撤销其他设置的修改。" : "保存后立即生效，所有设备都需要重新登录。"}</span>
          <button className="action primary" disabled={blocked || busy}>{busy ? "正在验证…" : "保存并重新登录"}</button>
        </div>
      </fieldset>
    </form>}
  </section>;
}
