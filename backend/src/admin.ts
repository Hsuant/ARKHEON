import { randomBytes } from "node:crypto";
import { setPassword } from "./services/authService.ts";

const password = process.env.ARKHEON_INIT_PASSWORD || randomBytes(18).toString("base64url");
try {
  await setPassword(password,process.argv.includes("--reset"));
  console.log("请访问 /admin，使用初始化密码设置新管理员账号和密码。");
  if (!process.env.ARKHEON_INIT_PASSWORD) console.log("本次初始化密码",password);
} catch (error) {
  console.error(error instanceof Error ? error.message : "管理员初始化失败。");
  process.exitCode = 1;
}
