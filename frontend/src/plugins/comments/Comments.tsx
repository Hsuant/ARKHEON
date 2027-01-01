"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { discussion, replies, submitComment } from "../../api/comments";
import { guestbook, nameLimit, textLimit, pageSize, type Comment, type Discussion, type Thread } from "../../contracts/comments";
import "./comments.css";
import OwnerBadge from "./OwnerBadge";
import EmojiPicker from "./EmojiPicker";

function Letter({item}:{item:Comment}) {
  const date = new Date(item.createdAt);
  return <div className="letter" data-owner={!!item.ownerReplyTo}>
    <span aria-hidden="true">{Array.from(item.name)[0]}</span>
    <div>
      <div className="letter-meta">
        <b><bdi>{item.name}</bdi></b>
        {!!item.ownerReplyTo && <OwnerBadge/>}
        {item.replyToName && <span>回复 <bdi>{item.replyToName}</bdi></span>}
        {!!item.pinned && <small>置顶</small>}
        <time dateTime={date.toISOString()}>{date.toLocaleString("zh-CN",{dateStyle:"medium",timeStyle:"short"})}</time>
      </div>
      <p dir="auto">{item.text}</p>
    </div>
  </div>;
}

function Conversation({article,item,reply,disabled}:{
  article:string;item:Thread;reply:()=>void;disabled:boolean;
}) {
  const [rows,setRows] = useState(item.replies);
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const [end,setEnd] = useState(false);
  async function more() {
    setPending(true);
    setError("");
    try {
      const next = await replies(article,item.id,rows.at(-1)?.id ?? 0);
      setRows([...rows,...next]);
      setEnd(next.length<pageSize);
    } catch (err) { setError((err as Error).message); }
    finally { setPending(false); }
  }
  return <li>
    <Letter item={item}/>
    <div className="letter-actions">
      <button onClick={reply} disabled={disabled} aria-label={"回复 "+item.name}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M9 5 3 11l6 6M3 11h10q8 0 8 9"/>
        </svg>回复
      </button>
    </div>
    {!!rows.length && <div className="letter-replies">
      {rows.map(row=><Letter key={row.id} item={row}/>)}
      {!end && item.replyCount>rows.length && <button disabled={pending} onClick={more}>
        {pending ? "正在加载…" : "查看更多回复（"+(item.replyCount-rows.length)+"）"}
      </button>}
      {error && <p role="alert">{error}</p>}
    </div>}
  </li>;
}

export default function Comments({article}:{article:string}) {
  const board = article===guestbook;
  const label = board ? "留言" : "评论";
  const [page,setPage] = useState(1);
  const [sort,setSort] = useState("newest");
  const [refresh,reload] = useState(0);
  const [data,setData] = useState<Discussion>();
  const [error,setError] = useState("");
  const [name,setName] = useState("");
  const [text,setText] = useState("");
  const [reply,setReply] = useState<Comment>();
  const [sending,setSending] = useState(false);
  const [notice,setNotice] = useState("");
  const [failure,setFailure] = useState("");
  const editor = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(()=>{
    const controller = new AbortController();
    setData(undefined);
    setError("");
    discussion(article,page,sort,controller.signal).then(result=>{
      if (controller.signal.aborted) return;
      if (page>1 && !result.items.length) setPage(1);
      else setData(result);
    }).catch(err=>{ if (!controller.signal.aborted) setError(err.message); });
    return ()=>controller.abort();
  },[article,page,sort,refresh]);

  function address(item?:Comment) {
    setReply(item);
    setFailure("");
    setNotice("");
    editor.current?.focus({preventScroll:true});
    editor.current?.scrollIntoView({block:"center"});
  }

  async function send(e:FormEvent) {
    e.preventDefault();
    if (sending || !name.trim() || !text.trim()) return;
    setSending(true);
    setFailure("");
    setNotice("");
    try {
      await submitComment(article,name.trim(),text.trim(),reply?.id);
      setNotice(reply ? "回复已发布。" : label+"已发布。");
      if (!reply) { setSort("newest"); setPage(1); }
      reload(value=>value+1);
      setText("");
      setReply(undefined);
    } catch (err) { setFailure((err as Error).message); }
    finally { setSending(false); }
  }

  function turn(number:number) {
    list.current?.scrollIntoView({block:"start"});
    setPage(number);
  }

  return <div className="correspondence">
    <div className="letterhead">
      <h2>读者{label} {data && <i>{data.total}</i>}</h2>
      <div role="group" aria-label={label+"排序"}>
        {["newest","oldest"].map(value=><button key={value} aria-pressed={sort===value}
          onClick={()=>{setSort(value); setPage(1);}}>{value==="newest" ? "最新" : "最早"}</button>)}
      </div>
    </div>
    <form onSubmit={send}>
      <div className="signature-line">
        <label>署名<input required autoComplete="nickname" maxLength={nameLimit} value={name} disabled={sending}
          placeholder="你的昵称" onChange={e=>{setName(e.target.value);setFailure("");setNotice("");}}/></label>
        <svg className="postmark" viewBox="0 0 120 64" fill="none" stroke="currentColor" aria-hidden="true">
          {[20,26,32,38].map(y=><path key={y} d={"M2 "+y+"q15 -6 30 0t30 0"}/>)}
          <g transform="rotate(-14 85 32)">
            <circle cx="85" cy="32" r="29"/><circle cx="85" cy="32" r="25" strokeDasharray="1 3"/>
            <path d="M68 27l17-9 17 9-17 9zM68 33l17 9 17-9m-34 6 17 9 17-9" strokeWidth="1.6"/>
          </g>
        </svg>
      </div>
      {reply && <div className="recipient"><span>回复 {reply.name}</span>
        <button type="button" disabled={sending} onClick={()=>address()}>取消回复</button></div>}
      <textarea ref={editor} rows={4} required maxLength={textLimit} value={text} disabled={sending}
        aria-label={reply ? "回复内容" : label+"内容"} placeholder={reply ? "写下你的回复…" : board ? "打个招呼，或聊聊你最近在读什么…" : "读到这里，你有什么想法？"}
        onChange={e=>{setText(e.target.value);setNotice("");setFailure("");}}
        onKeyDown={e=>{
          if (e.key==="Enter" && !e.nativeEvent.isComposing && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
        }}/>
      <div className="dispatch">
        <EmojiPicker editor={editor} disabled={sending} change={value=>{setText(value);setNotice("");setFailure("");}}/>
        <span className="dispatch-note">发布后公开可见</span>
        <span className="dispatch-count">{text.length} / {textLimit}</span>
        <button type="submit" disabled={sending || !name.trim() || !text.trim()}>
          {sending ? "发布中…" : reply ? "发布回复" : "发布"+label}
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="m3 10 18-7-7 18-3-8zM11 13 21 3"/>
          </svg>
        </button>
      </div>
    </form>
    {notice && <p role="status">{notice}</p>}
    {failure && <p role="alert">{failure}</p>}
    {error ? <p role="alert">{error} <button onClick={()=>reload(refresh+1)}>重新加载</button></p>
      : !data ? <p role="status">正在读取{label}…</p>
      : !data.total && !notice ? <p className="letters-empty">还没有公开留言，欢迎写下第一条{label}。</p> : null}
    <ol ref={list} aria-busy={!data && !error}>
      {data?.items.map(item=><Conversation key={item.id} article={article} item={item}
        reply={()=>address(item)} disabled={sending}/>)}
    </ol>
    {data && data.threads>pageSize && <nav aria-label={label+"分页"}>
      <button disabled={page===1} onClick={()=>turn(page-1)}>上一页</button>
      {page} / {Math.ceil(data.threads/pageSize)}
      <button disabled={page*pageSize>=data.threads} onClick={()=>turn(page+1)}>下一页</button>
    </nav>}
  </div>;
}
