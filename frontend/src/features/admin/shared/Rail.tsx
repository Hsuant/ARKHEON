import { useContext, useEffect, useRef, useTransition } from "react";
import { AdminName, CommentsEnabled } from "./AdminNavigation";
import { logout } from "../../../api/editor";
import { useRouter } from "next/navigation";
import CommandMenu, {type Command} from "./CommandMenu";
import Icon from "./Icon";

export type Page = "profile"|"footer";

export default function Rail({page,pending,select,aboutDirty,footerDirty,dirty,newPost}:{
  page:Page|"pages"|"reading"|"home"|"dashboard"|"articles"|"comments"|"media"|"themes"|"plugins"|"community"|"settings"; pending?:boolean; dirty?:boolean; newPost?:()=>void; select?:(page:Page)=>void; aboutDirty?:boolean; footerDirty?:boolean;
}) {
  const router = useRouter();
  const commentsEnabled = useContext(CommentsEnabled);
  const username = useContext(AdminName);
  const [moving,start] = useTransition();
  const blocked = pending || moving;
  const nav = useRef<HTMLElement>(null);
  useEffect(()=>{
    const menu = nav.current!;
    const active = menu.querySelector<HTMLElement>("[aria-current]");
    if (active && menu.scrollWidth>menu.clientWidth) menu.scrollLeft+=active.getBoundingClientRect().left-menu.getBoundingClientRect().left;
  },[page,commentsEnabled]);
  const unsaved = dirty || aboutDirty || footerDirty;
  const tabs = {dashboard:"控制面板",articles:"文章管理",comments:"评论管理",media:"媒体资源",profile:"个人资料",footer:"页脚配置",home:"首页模块",reading:"文章模板",pages:"页面管理",themes:"主题管理",plugins:"插件管理",community:"社区仓库",settings:"站点设置"};
  function go(path:string) {
    if (blocked || (unsaved && !confirm("离开后将放弃未保存的修改，继续吗？"))) return;
    start(()=>router.push(path));
  }
  function navigate(key:keyof typeof tabs) {
    if (key===page) return;
    if (key==="profile" || key==="footer") {
      if (select) { select(key); window.scrollTo(0,0); history.replaceState(null,"","/admin?tab="+key); }
      else go("/admin?tab="+key);
    } else go(key==="dashboard" ? "/admin" : "/admin/"+key);
  }
  const keys = (Object.keys(tabs) as (keyof typeof tabs)[]).filter(key=>key!=="comments" || commentsEnabled);
  const commands:Command[] = keys.filter(key=>key!==page).map(key=>({
    label:tabs[key],icon:key,run:()=>navigate(key),
  }));
  if (page!=="articles" || newPost) commands.unshift({
    label:"新建文章",icon:"plus",run:newPost ?? (()=>go("/admin/articles?new=1")),
  });
  return <aside className="rail" aria-busy={moving}>
      <a className="imprint" href="/" target="_blank" rel="noopener"><Icon name="logo" size={28}/>ARKHEON</a>
      <CommandMenu commands={commands} disabled={blocked}/>
      <nav ref={nav} aria-label="管理模块">
        {keys.map(key=><button key={key} disabled={blocked}
          aria-current={key===page ? "page":undefined}
          onClick={()=>navigate(key)}>
          <Icon name={key}/>{tabs[key]}{(key==="footer" ? footerDirty : key==="profile" && aboutDirty) && <b/>}
        </button>)}
      </nav>
      <a href={page==="profile" ? "/about" : "/"} target="_blank" rel="noopener"><Icon name="link"/>查看博客</a>
      <div className="account"><span>{Array.from(username)[0]?.toUpperCase()}</span><div title={username}>{username}<small>管理员</small></div>
        <form action={logout} onSubmit={e=>{
          if (unsaved && !confirm("有未保存的修改，仍要退出登录？")) e.preventDefault();
        }}><button title="退出登录" disabled={blocked}><Icon name="logout"/></button></form>
      </div>
    </aside>;
}
