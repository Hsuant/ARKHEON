"use client";

import { useRef, useState } from "react";
import { moderate, reviewQueue, saveFilter } from "../../../api/comments";
import { filterLimit, guestbook, pageSize, textLimit, wordLimit, type CommentFilter, type Queue, type Review, type Status } from "../../../contracts/comments";
import OwnerBadge from "../../../plugins/comments/OwnerBadge";
import EmojiPicker from "../../../plugins/comments/EmojiPicker";
import { articlePath } from "../../../shared/paths";
import Rail from "../shared/Rail";
import Icon from "../shared/Icon";
import "./desk.css";

const labels = {approved:"已发布",hidden:"已隐藏",pending:"历史未公开"};
const actions = {approve:"公开",hide:"隐藏",pin:"置顶",unpin:"取消置顶",delete:"永久删除"};

export default function CommentDesk({initial}:{initial:Queue}) {
  const [data,setData] = useState(initial);
  const [status,setStatus] = useState<Status>("approved");
  const editor = useRef<HTMLTextAreaElement>(null);
  const [page,setPage] = useState(1);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [reply,setReply] = useState<Review>();
  const [draft,setDraft] = useState("");
  const [replyError,setReplyError] = useState("");
  const [filter,setFilter] = useState<CommentFilter>();
  const [filterError,setFilterError] = useState("");
  const changed = !!filter && filter.words!==data.filter.words;

  function toggleFilter() {
    if (changed && !confirm("放弃未保存的敏感词修改？")) return;
    setFilter(filter ? undefined : data.filter);
    setFilterError("");
    setNotice("");
  }

  async function saveWords() {
    if (!filter || busy || !changed) return;
    if (!filter.words.trim() && !confirm("清空自定义敏感词？内置垃圾评论拦截仍然生效。")) return;
    setBusy(true);
    setFilterError("");
    try {
      const saved = await saveFilter(filter);
      setData({...data,filter:saved});
      setFilter(undefined);
      setNotice(saved.words ? "已保存 "+saved.words.split("\n").length+" 条敏感词，新留言立即生效。" : "自定义敏感词已清空。");
    } catch (err) { setFilterError((err as Error).message); }
    finally { setBusy(false); }
  }

  function compose(item?:Review) {
    if (draft.trim() && !confirm("放弃未发送的回复？")) return;
    setReply(item);
    setDraft("");
    setReplyError("");
    setNotice("");
    setError("");
  }

  async function load(tab:Status,number:number,item?:Review,action?:keyof typeof actions|"reply") {
    if (action==="delete" && !confirm(item?.ownerReplyTo ? "永久删除这条博主回复？此操作无法撤销。" :
        item?.parent ? "永久删除这条回复及针对它的博主回复？此操作无法撤销。" :
        "永久删除这条评论及全部回复？此操作无法撤销。")) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (action==="reply" && item) {
        try {
          await moderate(item,"reply",draft.trim());
        } catch (err) { setReplyError((err as Error).message); return; }
        setNotice("已发布给「"+item.name+"」的博主回复。");
        setReply(undefined);
        setDraft("");
        setReplyError("");
      } else if (item && action && action!=="reply") {
        await moderate(item,action);
        setNotice("已"+actions[action]+"「"+item.name+"」的留言。");
      }
      let result = await reviewQueue(tab,number);
      if (number>1 && !result.items.length) {
        number = Math.max(1,Math.ceil(result.counts[tab]/pageSize));
        result = await reviewQueue(tab,number);
      }
      setData(result);
      setStatus(tab);
      setPage(number);
      if (!action || action==="reply") window.scrollTo(0,0);
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  return <div className="studio workspace comment-desk">
    <Rail page="comments" pending={busy} dirty={!!draft.trim() || changed}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 评论管理</div>
        <button className="action" disabled={busy || !!reply} onClick={()=>load(status,page)}><Icon name="reset"/>刷新</button>
      </header>
      <div className="review-list" aria-busy={busy}>
        <div className="review-heading">
          <h1>评论管理</h1>
          <button className="action" aria-expanded={!!filter} disabled={busy} onClick={toggleFilter}>
            <Icon name="settings"/>过滤设置
          </button>
        </div>
        <p>新留言直接公开，读者昵称未经身份验证。隐藏主评论会同时隐藏回复。
          <a href="/admin/plugins?id=comments" onClick={event=>{
            if (busy || ((changed || draft.trim()) && !confirm("放弃未保存的修改？"))) event.preventDefault();
          }}>管理插件 <Icon name="right" size={15}/></a></p>
        {filter && <form className="owner-compose comment-filter" onSubmit={event=>{
          event.preventDefault();
          void saveWords();
        }}>
          <div className="review-heading">
            <label htmlFor="filter-words">自定义敏感词</label>
            <span>{filter.words.split("\n").filter(line=>line.trim()).length} / {filterLimit} 条</span>
          </div>
          <p id="filter-help">每行一条，含至少两个文字或数字，最多 {wordLimit} 字。建议使用具体短语，避免误拦。
            英文按整词匹配，忽略大小写和全半角。</p>
          <textarea id="filter-words" aria-describedby="filter-help" disabled={busy} rows={5} spellCheck={false}
            placeholder={"例如\n刷单返利\n代开发票"} value={filter.words}
            onChange={e=>{setFilter({...filter,words:e.target.value});setFilterError("");}}/>
          <p>保存后，昵称、读者留言和博主回复命中即拒绝。留空保存可清空词表，历史评论不受影响。</p>
          {filterError && <div role="alert">{filterError}</div>}
          <div className="owner-send">
            <span><Icon name="check" size={16}/>已开启推广引流与刷屏拦截</span>
            <button type="button" disabled={busy} onClick={toggleFilter}>取消</button>
            <button className="action primary" disabled={busy || !changed}><Icon name="save"/>保存设置</button>
          </div>
        </form>}
        <nav aria-label="评论状态">
          {(Object.keys(labels) as Status[]).filter(key=>key!=="pending" || data.counts.pending || status==="pending").map(key=><button key={key} disabled={busy || !!reply}
            aria-pressed={key===status} onClick={()=>load(key,1)}>{labels[key]} <span>{data.counts[key]}</span></button>)}
        </nav>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error} 请刷新列表核对结果。</p>}
        {!data.items.length && <div className="review-empty"><Icon name="comments" size={32}/>
          <p>这里还没有评论</p></div>}
        {data.items.map(item=>{
          const button = (key:keyof typeof actions)=><button disabled={busy || !!reply} data-action={key}
            onClick={()=>load(status,page,item,key)}>{actions[key]}</button>;
          return <article key={item.id}>
            <header>
              <strong><bdi>{item.name}</bdi></strong>
              {!!item.ownerReplyTo && <OwnerBadge/>}
              {item.parentName && <span>回复 <bdi>{item.replyToName ?? item.parentName}</bdi></span>}
              {!!item.pinned && <small>已置顶</small>}
              <time>{new Date(item.createdAt).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai",hour12:false})}</time>
            </header>
            <a href={item.article===guestbook ? guestbook : articlePath(item.article)+"#comments"} target="_blank" rel="noopener">{item.title}<Icon name="link" size={14}/></a>
            <p dir="auto">{item.text}</p>
            {(item.parentStatus==="hidden" || item.targetStatus==="hidden") && <small>原留言已隐藏，此回复暂不公开。</small>}
            {reply?.id===item.id ? <form className="owner-compose" onSubmit={event=>{
              event.preventDefault();
              if (!busy && draft.trim()) void load(status,page,item,"reply");
            }}>
              <label>以博主身份回复「{item.name}」
                <textarea ref={editor} autoFocus required rows={3} maxLength={textLimit} disabled={busy} value={draft}
                  placeholder="写下你的回复…" onChange={e=>{setDraft(e.target.value);setReplyError("");}}/>
              </label>
              {replyError && <div role="alert">{replyError}</div>}
              <div className="owner-send">
                <EmojiPicker editor={editor} disabled={busy} change={value=>{setDraft(value);setReplyError("");}}/>
                <span>{draft.length} / {textLimit}</span>
                <button type="button" disabled={busy} onClick={()=>compose()}>取消</button>
                <button className="action primary" disabled={busy || !draft.trim()}><Icon name="send"/>
                  {busy ? "发布中…" : "发布回复"}
                </button>
              </div>
            </form> : <footer>
              {status!=="approved" && button("approve")}
              {!item.ownerReplyTo && status==="approved" && item.parentStatus!=="hidden" &&
                <button disabled={busy || !!reply} onClick={()=>compose(item)}><Icon name="comments" size={16}/>回复</button>}
              {status==="approved" && !item.parent && button(item.pinned ? "unpin" : "pin")}
              {status!=="hidden" && button("hide")}
              {button("delete")}
            </footer>}
          </article>;
        })}
        {data.counts[status]>pageSize && <div className="review-pages">
          <button disabled={busy || !!reply || page===1} onClick={()=>load(status,page-1)}>上一页</button>
          {page} / {Math.ceil(data.counts[status]/pageSize)}
          <button disabled={busy || !!reply || page*pageSize>=data.counts[status]} onClick={()=>load(status,page+1)}>下一页</button>
        </div>}
      </div>
    </main>
  </div>;
}
