import { redirect } from "next/navigation";
import type { ComponentProps } from "react";
import { adminData, adminSession } from "../../api/read";
import Login from "../../features/admin/Login";
import Studio from "../../features/admin/settings/Studio";
import Dashboard from "../../features/admin/dashboard/Dashboard";

export default async function Page({searchParams}:{searchParams:Promise<{tab?:string}>}) {
  const {tab} = await searchParams;
  const session = await adminSession();
  if (!session.authenticated) return <Login configured={session.configured} mustReset={session.mustReset} tab={tab}/>;
  if (tab==="articles" || tab==="comments" || tab==="media" || tab==="pages" || tab==="reading" || tab==="home" || tab==="themes" || tab==="plugins" || tab==="community" || tab==="settings") redirect("/admin/"+tab);
  if (tab==="blocks" || tab==="footer" || tab==="profile") {
    const data = await adminData<Omit<ComponentProps<typeof Studio>,"initial">>("profile",tab);
    return <Studio {...data} initial={tab}/>;
  }
  return <Dashboard initial={await adminData("dashboard?days=7","dashboard")}/>;
}
