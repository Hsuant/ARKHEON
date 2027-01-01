import { hasDatabase } from "./storage/database.ts";
import { cleanupMedia, migrateMedia } from "./services/mediaService.ts";

try {
  if (!hasDatabase()) throw new Error("未找到站点数据库，请检查 ARKHEON_DATA_DIR。");
  if (process.argv[2]==="cleanup") {
    if (await cleanupMedia()) throw new Error("部分文件清理失败，请检查存储权限后重试。");
    console.log("待删除的媒体文件已清理。");
  } else if (process.argv[2]==="migrate") {
    console.log("已校验并迁移",await migrateMedia(),"张图片。");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "媒体操作失败。");
  process.exitCode = 1;
}
