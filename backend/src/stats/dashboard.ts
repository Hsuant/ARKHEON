import { dashboardStats } from "../storage/metrics.ts";
import type { Report } from "../contracts/dashboard.ts";
import { externalArticles } from "../services/articlesService.ts";
import { loadCatalog } from "../sources/source.ts";
import { loadAppearance } from "../sources/appearance.ts";
import { published } from "../services/documentsService.ts";
import { initialPlugins } from "../domain/plugins.ts";
import { trafficReport } from "./traffic.ts";

export async function dashboard(period:number):Promise<Report> {
  const days = [7,30,90].includes(period) ? period : 7;
  const [catalog,{policy,config,name}] = await Promise.all([loadCatalog(),loadAppearance()]);
  const {drafts,media,activity,bytes} = dashboardStats();
  const now = Date.now();
  const plugins = Object.values(published("plugins") ?? initialPlugins);
  const ids = new Map(catalog.map(a=>[a.id,a.articleId]));
  const traffic = trafficReport(days,new Map(catalog.map(a=>[a.id,a.title])),now);
  const current = (key:"scene"|"theme")=>policy.options[key].find(item=>item.id===policy.defaults[key])!.label;
  return {
    now,days,overview:{articles:catalog.length,drafts,external:externalArticles(),media,
      theme:name,scene:current("theme")+(config.design==="minimal" ? "" : " · "+current("scene")),
      enabled:plugins.filter(p=>p.enabled).length,installed:plugins.length},
    ...traffic,ranking:traffic.ranking.map(row=>({...row,id:ids.get(row.id) ?? row.id})),activity,
    system:{uptime:Math.floor(process.uptime()),memory:process.memoryUsage.rss(),database:bytes},
  };
}
