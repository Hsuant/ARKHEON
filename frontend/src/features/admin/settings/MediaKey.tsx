import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { transferMediaKey } from "../../../api/editor";
import { message } from "../shared/format";

export default function MediaKey({onRecovery}:{onRecovery?:(notice:string)=>void}) {
  const router = useRouter();
  const [mode,setMode] = useState<"backup"|"restore"|undefined>(onRecovery ? "restore" : undefined);
  const [busy,setBusy] = useState(false);
  const [notice,tell] = useState("");
  const [error,fail] = useState("");
  const restoring = mode==="restore";

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const passphrase = String(data.get("passphrase"));
    setBusy(true); fail(""); tell("");
    try {
      let backup;
      if (restoring) {
        const file = data.get("file");
        if (!(file instanceof File) || !file.size || file.size>1024) throw new Error("请选择有效的主密钥备份文件。");
        backup = await file.text();
      } else if (passphrase!==data.get("confirm")) throw new Error("两次输入的备份密码不一致。");
      const result = await transferMediaKey(String(data.get("password")),passphrase,backup);
      if (result.backup) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([result.backup],{type:"application/octet-stream"}));
        link.download = "arkheon-media-key-"+new Date().toISOString().slice(0,10)+".arkkey";
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
        tell("已生成加密备份。请确认文件已下载，并将备份密码分开保管。");
      } else {
        const notice = result.message ?? "主密钥已恢复。";
        if (onRecovery) {
          onRecovery(notice);
          router.refresh();
        } else tell(notice);
      }
      form.reset();
      if (!onRecovery) setMode(undefined);
    } catch (err) { fail(message(err)); }
    finally { setBusy(false); }
  }

  return <div className="storage-key">
    <strong>主密钥备份与恢复</strong>
    <p>备份只包含加密的主密钥。迁站时还需复制原站数据目录和图片文件。</p>
    {!mode && <div className="storage-actions">
      <button className="action" onClick={()=>{setMode("backup");tell("");}}>备份主密钥</button>
      <button className="action" onClick={()=>{setMode("restore");tell("");}}>恢复主密钥</button>
    </div>}
    {mode && <form onSubmit={submit}>
      <fieldset className="fields" disabled={busy}>
        {restoring && <label className="field">加密备份文件<input type="file" name="file" accept=".arkkey" required/></label>}
        <label className="field">当前管理员密码<input type="password" autoComplete="current-password" name="password" required/></label>
        <label className="field">{restoring ? "原备份密码" : "备份密码"}
          <input type="password" name="passphrase" autoComplete="new-password" required maxLength={512}
            placeholder={restoring ? "输入备份时设置的密码" : "至少 15 个字符，不能与管理员密码相同"}/></label>
        {!restoring && <label className="field">确认备份密码<input type="password" name="confirm" autoComplete="new-password" required/></label>}
        {restoring && <p>恢复前会校验原站配置。目标服务器已有其他主密钥时，将用现有主密钥重新加密凭据，恢复后请重新备份。</p>}
        <div className="storage-actions">
          <button className="action primary" disabled={busy}>{busy ? "正在验证…" : restoring ? "验证并恢复" : "下载加密备份"}</button>
          {!onRecovery && <button type="button" onClick={()=>{setMode(undefined);fail("");}}>取消</button>}
        </div>
      </fieldset>
    </form>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
