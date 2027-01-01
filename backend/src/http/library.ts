import { signedIn } from "./access.ts";
import { manageCategory, manageMedia, queryMedia, storeImage } from "../services/mediaService.ts";
import { uploadLimit } from "../contracts/media.ts";

const denied = ()=>Response.json({error:"请重新登录编辑室。"},{status:401});
const invalid = (error:unknown)=>Response.json({error:error instanceof Error && !("code" in error)
  ? error.message : "操作失败，请检查输入或存储权限。"},{status:400});

export async function GET(request:Request) {
  if (!signedIn(request)) return denied();
  return Response.json(queryMedia(new URL(request.url).searchParams),{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request:Request) {
  if (!signedIn(request)) return denied();
  try {
    const form = await request.formData();
    const file = form.get("image");
    if (!(file instanceof File) || file.size>uploadLimit) throw new Error("请选择 12 MB 以内的图片。");
    return Response.json(await storeImage(Buffer.from(await file.arrayBuffer()),file.name,String(form.get("category") ?? "")));
  } catch (err) { return invalid(err); }
}

async function modify(request:Request) {
  if (!signedIn(request)) return denied();
  try {
    const input = await request.json();
    const remove = request.method==="DELETE";
    if (input?.type==="category") manageCategory(input.category,remove);
    else await manageMedia(input,remove);
    return Response.json({ok:true});
  } catch (err) { return invalid(err); }
}

export { modify as DELETE, modify as PATCH };
