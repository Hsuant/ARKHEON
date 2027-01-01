import { createHash } from "node:crypto";

export const hashedArticleId = (value:string)=>createHash("sha256").update(value).digest("hex");
