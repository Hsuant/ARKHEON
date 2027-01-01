import { filterLimit, guestbook, nameLimit, pageSize, textLimit, wordLimit } from "../contracts/comments.ts";
import { parseWords } from "../domain/commentFilter.ts";
import { published, readingSettings } from "../services/documentsService.ts";
import { loadPublicArticle } from "../sources/source.ts";
import { discussion, moderate, ownerReply, replies, replyArticle, reviewQueue, saveFilter, submitComment } from "../storage/comments.ts";
import { signedIn } from "./access.ts";

export const commentsEnabled = ()=>published("plugins")?.comments?.enabled===true;
const error = (status:number,message:string)=>Response.json({error:message},{status});
const unavailable = ()=>error(404,"文章或评论区未开放。");
const invalid = ()=>error(400,"请求参数无效。");
const json = (request:Request)=>request.headers.get("content-type")?.split(";")[0].trim()==="application/json";
const positive = (value:number)=>Number.isSafeInteger(value) && value>0;
const emoji = new RegExp("\\p{RGI_Emoji}","gv");
const textError = "请使用 1 至 1000 字、最多 30 行的纯文本或表情，移除网页标签、外链和异常字符。";

function unsafeContent(value:string) {
  const normalized = value.normalize("NFKC");
  // Allow joiners and variation selectors inside standard emoji sequences only.
  const plain = normalized.replace(emoji,"").replace(/[\n\t]/g,"");
  return /[\p{C}\p{Default_Ignorable_Code_Point}]/u.test(plain) ||
    /<\s*[/!a-z][^>]*>/i.test(normalized) ||
    /(?:https?:\/\/|www\.|javascript:|vbscript:|data:(?:text|image|application)\/)/i.test(normalized.replace(/\s/g,""));
}

function commentText(value:unknown) {
  if (typeof value!=="string") return;
  const text = value.normalize("NFC").replace(/\r\n?/g,"\n").trim();
  if (text.length<=textLimit && /[^\s\p{C}\p{M}\u2800]/u.test(text) && !unsafeContent(text) &&
      !/\p{M}{8}/u.test(text) && text.split("\n").length<=30) return text;
}

function offset(params:URLSearchParams) {
  const page = Number(params.get("page") ?? 1);
  return positive(page) && Number.isSafeInteger(page*pageSize) ? (page-1)*pageSize : -1;
}

async function discussionTarget(key:string) {
  if (key===guestbook) return {articleId:guestbook,title:"留言板"};
  const article = await loadPublicArticle(key);
  if (article && readingSettings(article).comments) return article;
}

export async function publicComments(request:Request,params:URLSearchParams) {
  if (!commentsEnabled()) return unavailable();
  const key = params.get("article");
  if (!key || (key!==guestbook && !/^[\w-]{1,100}$/.test(key))) return invalid();
  if (request.method==="POST" && !json(request)) return error(415,"请以 JSON 格式提交。");
  const body = request.method==="POST" ? await request.json().catch(()=>null) : null;
  const article = await discussionTarget(key);
  if (!article?.articleId || !commentsEnabled()) return unavailable();
  const id = article.articleId;
  if (request.method!=="POST") {
    if (params.has("parent")) {
      const parent = Number(params.get("parent")), after = Number(params.get("after"));
      if (!positive(parent) || !Number.isSafeInteger(after) || after<0) return invalid();
      const items = replies(id,parent,after);
      return items ? Response.json(items) : unavailable();
    }
    const start = offset(params);
    if (start<0) return invalid();
    return Response.json(discussion(id,params.get("sort")==="oldest",start));
  }
  if (!body || typeof body.name!=="string" || typeof body.text!=="string" ||
      Object.keys(body).some(k=>!["name","text","parent"].includes(k)) ||
      (body.parent!=null && !positive(body.parent))) return error(422,"请检查留言格式。");
  const name = body.name.normalize("NFKC").trim();
  const signature = name.normalize("NFKD").replace(/[^\p{L}\p{N}]/gu,"");
  if (!signature || name.length>nameLimit || /[\p{C}<>\r\n]/u.test(name) || unsafeContent(name) ||
      /管理[员員]|站[长長]|博主|官方|[编編][辑輯]室|^作者$|admin|arkheon/i.test(signature))
    return error(422,"请使用 1 至 20 字的普通昵称，避免使用站方称谓。");
  const text = commentText(body.text);
  if (!text) return error(422,textError);
  const result = submitComment(id,article.title,name,text,body.parent ?? null);
  if (result==="filtered") return error(422,"昵称或内容未通过发布检查，请修改后重试。");
  if (result==="missing") return error(409,"原留言已不可见，请刷新讨论后再回复。");
  if (result==="duplicate") return error(409,"相同内容已提交，请勿重复发送。");
  if (result==="limited") return error(429,"留言过于频繁，请稍后再试。");
  return Response.json({status:"approved",id:result},{status:201});
}

export function reviewComments(params:URLSearchParams) {
  const status = params.get("status") ?? "approved";
  const start = offset(params);
  if (start<0 || (status!=="pending" && status!=="approved" && status!=="hidden")) return invalid();
  return Response.json({...reviewQueue(status,start),enabled:true});
}

export async function moderateComment(request:Request) {
  if (!json(request)) return error(415,"请以 JSON 格式提交。");
  const body = await request.json().catch(()=>null);
  if (!commentsEnabled()) return unavailable();
  if (!signedIn(request)) return error(401,"登录已过期，请重新登录。");
  if (body?.action==="saveFilter") {
    const words = parseWords(body.words);
    if (words===undefined || (body.revision!==0 && !positive(body.revision)) ||
        Object.keys(body).some(k=>!["action","revision","words"].includes(k)))
      return error(422,"请检查词表格式和版本。最多 "+filterLimit+" 条，每条不超过 "+wordLimit+" 字，至少包含两个文字或数字，不含控制字符。");
    const saved = saveFilter(body.revision,words);
    return saved ? Response.json(saved) : error(409,"词表已被更新，请复制修改后刷新页面再编辑。");
  }
  if (!positive(body?.id) || !positive(body.revision)) return invalid();
  if (body.action==="reply") {
    if (Object.keys(body).some(k=>!["action","id","revision","text"].includes(k))) return invalid();
    const text = commentText(body.text);
    if (!text) return error(422,textError);
    const article = replyArticle(body.id);
    if (!article) return error(409,"只能回复仍存在的读者留言。");
    const target = await discussionTarget(article);
    if (target?.articleId!==article || !commentsEnabled()) return unavailable();
    if (!signedIn(request)) return error(401,"登录已过期，请重新登录。");
    const result = ownerReply(body.id,body.revision,article,text);
    if (result==="filtered") return error(422,"回复包含自定义敏感词，请修改后重试。");
    if (!result)
      return error(409,"留言已变更或不可见，请刷新列表后重试。");
    return Response.json({ok:true},{status:201});
  }
  if (!["approve","hide","pin","unpin","delete"].includes(body.action)) return invalid();
  if (!moderate(body.id,body.revision,body.action)) return error(409,"留言已变更或操作不适用，请刷新列表。");
  return Response.json({ok:true});
}
