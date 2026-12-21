export type { Day, Overview, Report } from "../../../contracts/dashboard";

export const count = (n:number)=>n.toLocaleString("zh-CN");
export const clock = (at:number)=>new Date(at).toLocaleString("zh-CN",{
  timeZone:"Asia/Shanghai",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false,
});
