import { randomBytes } from "node:crypto";
import { setPassword } from "./services/authService.ts";

const password = process.env.ARKHEON_INIT_PASSWORD || randomBytes(18).toString("base64url");
try {
  await setPassword(password,process.argv.includes("--reset"));
  console.log("管理员 admin 已就绪。请访问 /admin 登录。");
  if (!process.env.ARKHEON_INIT_PASSWORD) console.log("请妥善保存本次生成的密码",password);
} catch (error) {
  console.error(error instanceof Error ? error.message : "管理员初始化失败。");
  process.exitCode = 1;
}
