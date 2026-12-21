import { ApiError, request } from "./response.ts";
import type { Report } from "../contracts/dashboard";

export async function loadDashboard(days:number):Promise<Report|null> {
  try {
    return await request<Report>("/admin/api/dashboard?days="+days,{cache:"no-store"});
  } catch (err) {
    if (err instanceof ApiError && err.status===401) return null;
    throw err;
  }
}

export function recordVisit(path:string,session:string,source:string) {
  const body = JSON.stringify({path,session,source});
  void fetch("/api/traffic",{method:"POST",body,headers:{"Content-Type":"application/json"},
    keepalive:true,credentials:"omit",referrerPolicy:"no-referrer"}).catch(()=>{});
}
