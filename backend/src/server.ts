import { apiServer } from "./http/apiServer.ts";
import { preparePlugins, refreshNpm } from "./services/npmPlugins.ts";

preparePlugins();
refreshNpm();

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4000);
const origins = process.env.ARKHEON_WEB_ORIGINS ?? "http://127.0.0.1:3000,http://localhost:3000";
const server = apiServer(origins);
server.listen(port,host,()=>console.log("ARKHEON API listening on",host,port));
for (const signal of ["SIGTERM","SIGINT"]) process.once(signal,()=>server.close());
