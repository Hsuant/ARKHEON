import { authenticate, lifetime, revoke } from "../services/authService.ts";
import { cookie, cookieName } from "./access.ts";

function session(request:Request,token="") {
  const secure = request.headers.get("origin")!.startsWith("https://") ? "; Secure" : "";
  const value = cookieName+"="+token+"; HttpOnly; SameSite=Lax; Path=/admin; Max-Age="+(token ? lifetime : 0)+secure;
  return Response.json({ok:true},{headers:{"Set-Cookie":value}});
}

export async function login(request:Request) {
  const form = await request.formData().catch(()=>null);
  if (!form) return Response.json({error:"无效的登录请求。"},{status:400});
  const result = await authenticate(String(form.get("username")),String(form.get("password")));
  if (!result.token) return Response.json({error:result.error},{status:401});
  return session(request,result.token);
}

export function logout(request:Request) {
  const token = cookie(request,cookieName);
  if (token) revoke(token);
  return session(request);
}
