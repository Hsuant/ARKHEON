import { apiServer } from "./http/apiServer.ts";
import { preparePlugins, refreshNpm } from "./services/npmPlugins.ts";
import { mediaConfig } from "./storage/mediaConfig.ts";

// Upgrade saved credentials before serving requests, including sites currently using local storage.
try { mediaConfig(); }
catch { console.error("图片存储配置加载或升级失败，请检查配置文件、主密钥和文件权限。"); }
preparePlugins();
refreshNpm();

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4000);
const origins = process.env.ARKHEON_WEB_ORIGINS ?? "http://127.0.0.1:3000,http://localhost:3000";
const server = apiServer(origins);
server.listen(port,host,()=>console.log("ARKHEON API listening on",host,port));
for (const signal of ["SIGTERM","SIGINT"]) process.once(signal,()=>server.close());
