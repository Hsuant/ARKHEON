import { createServer } from "node:http";
import next from "next";
import { readablePages } from "./response.mjs";

const port = Number(process.env.PORT || 3000);
const app = next({dev:false,port});
await app.prepare();
createServer(readablePages(app.getRequestHandler())).listen(port,process.env.HOST || "127.0.0.1");
