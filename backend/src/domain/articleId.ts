import { createHash } from "node:crypto";

export const slugId = (slug:string)=>createHash("sha256").update(slug).digest("hex");
