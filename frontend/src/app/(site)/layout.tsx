import SiteFooter from "../../shared/SiteFooter";
import Tracker from "../../features/analytics/Tracker";
import Experience from "../../features/appearance/Experience";
import { loadLayout } from "../../api/read";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "lenis/dist/lenis.css";
import "../globals.css";

export const revalidate = 300;

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { policy, config, plugins, footer, pages } = await loadLayout();
  const settings = policy.defaults;
  return <html lang="zh-CN" data-design={config.design} data-theme={settings.theme} data-scene={settings.scene} data-static={!config.animated || undefined}>
    <link rel="stylesheet" href="/appearance.css" precedence="appearance"/>
    <link rel="alternate" type="application/rss+xml" title="ARKHEON RSS" href="/rss.xml"/>
    <body id="top">
      <Tracker/>
      <Experience plugins={plugins} config={config} policy={policy} pages={pages}>{children}</Experience>
      {footer && <SiteFooter content={footer}/>}
    </body>
  </html>;
}
