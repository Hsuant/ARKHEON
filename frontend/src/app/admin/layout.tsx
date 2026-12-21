import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "../globals.css";
import "../../features/admin/admin.css";
import { adminSession } from "../../api/read";
import AdminNavigation from "../../features/admin/shared/AdminNavigation";

export const metadata = {title:"编辑室 — ARKHEON",robots:{index:false,follow:false}};

export default async function Layout({children}:{children:React.ReactNode}) {
  const {commentsEnabled} = await adminSession();
  return <html lang="zh-CN" data-theme="academia"><body>
    <AdminNavigation commentsEnabled={commentsEnabled}>{children}</AdminNavigation>
  </body></html>;
}
