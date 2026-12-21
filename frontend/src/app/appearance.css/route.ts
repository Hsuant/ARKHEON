import { loadLayout } from "../../api/read";
import { colorStyle, layoutStyle, sceneStyle } from "../../features/appearance/tokens";

export const dynamic = "force-static";
export const revalidate = 300;

function rule(selector:string,variables:Record<string,string>) {
  const declarations = Object.entries(variables).filter(([,value])=>value)
    .map(([key,value])=>"  "+key+": "+value+";");
  return selector+" {\n"+declarations.join("\n")+"\n}\n";
}

export async function GET() {
  const {policy,config,plugins} = await loadLayout();
  const css = [
    rule("html:root",layoutStyle(config)),
    ...policy.options.theme.map(({id})=>rule(':root[data-theme="'+id+'"], .swatch[data-theme="'+id+'"]',colorStyle(config.colors[id]))),
    ...policy.options.scene.map(({id})=>rule(':root[data-scene="'+id+'"]',sceneStyle(plugins[id]))),
  ];
  return new Response(css.join("\n"),{headers:{"Content-Type":"text/css; charset=utf-8","Cache-Control":"no-cache"}});
}
