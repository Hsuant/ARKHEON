# ARKHEON HTTP API

独立 Node.js 24 工程，使用原生 HTTP、SQLite、Sharp 和 Marked。源码 ZIP 已附两个可选示例模块的清单。从 Git 检出时先在仓库根目录运行 `npm run setup` 生成清单。下列命令在后端目录执行，详见 [接口规范](docs/API.md)。

```sh
npm ci
npm run admin:init
npm run dev
```

初始化仅用于新库。保存终端生成的临时密码，也可仅为初始化进程设置 `ARKHEON_INIT_PASSWORD`。重置使用 `npm run admin:init -- --reset`，会撤销全部已有会话。初始化或重置后，必须在 `/admin` 更换账号和密码才能登录。初始化密码和新密码均须通过 15 至 256 个字符的长度检查及弱口令检查。健康检查位于 [GET /healthz](http://127.0.0.1:4000/healthz)。

## 配置

环境变量可通过进程注入，开发与启动脚本也读取 `.env.local`，见 [示例](.env.example)。初始化、重置和服务端需使用相同数据目录。

| 变量 | 用途 |
| --- | --- |
| HOST、PORT | 默认监听 127.0.0.1 和 4000。容器内可绑定 0.0.0.0，仅向受信网段开放 |
| ARKHEON_WEB_ORIGINS | 允许写入的浏览器源，逗号分隔，精确匹配协议、主机和端口。只允许 HTTPS 和本机回环 HTTP，不含路径、通配符或尾斜杠 |
| ARKHEON_DATA_DIR | 默认在后端工作目录的 `.arkheon/site.sqlite` 创建或复用数据库。相对路径基于进程工作目录。生产和多站点部署请为每个站点设置独立的持久卷绝对路径 |
| ARKHEON_MEDIA_STORAGE、ARKHEON_MEDIA_DIR | 新上传默认使用 `local`，目录默认为数据目录下的 `media/`。可指定私有持久目录，或将存储类型设为 `s3` |
| ARKHEON_MEDIA_KEY_FILE | 对象存储凭据的主密钥文件路径，默认位于后端运行账号的 `~/.arkheon-keys/media.key`。首次加密时自动生成，请保存在数据目录外并单独备份 |
| ARKHEON_S3_BUCKET、AWS_REGION、ARKHEON_S3_ENDPOINT | S3 模式需要私有桶名和区域。使用兼容服务时填写端点，详见[配置与迁移](../docs/editor.md#媒体存储与迁移) |
| ARKHEON_ISSUE_URL、ARKHEON_ARTICLE_URL、ARKHEON_CATALOG_URL、ARKHEON_SEARCH_URL | 可选的可信文章数据源。启用任意一项会关闭内置文章写入 |
| ARKHEON_APPEARANCE_URL、ARKHEON_ABOUT_URL、ARKHEON_FOOTER_URL | 可选的外观、个人资料和页脚源，启用后对应编辑器只读 |

## 独立部署

1. 在构建机执行 `npm ci`、`npm test`、`npm run typecheck`、`npm run build`。开发命令使用 Node 的 TS 支持，生产运行编译后的 JS。
2. 将 `dist/`、`package.json` 和 `package-lock.json` 发布到目标机，执行 `npm ci --omit=dev`，使用目标平台的 Sharp 二进制。编译结果包含初始 JSON 和管理 CLI。
3. 设置运行环境。仅新库需执行 `node --env-file-if-exists=.env.local dist/admin.js`。执行 `npm start`，查看 `GET /healthz`。独立启动不需要网页工程或其依赖。
4. 站点代理通过内网连接 API。管理接口包含私有内容，生产使用 HTTPS，避免直接暴露内部监听端口。不要将数据库、备份、环境文件放进发布包。

SQLite 适用于单机持久存储。升级前停服备份数据目录。多副本部署前需解决共享存储和跨进程限流。可在数据库旁的 [content 目录](../docs/architecture.md#站点文件) 覆盖空白默认值，编辑室发布的数据保存在数据库。

[HTTP 层](src/http) 处理协议和身份，[领域模型](src/domain) 负责校验与发布规则，[内容源](src/sources) 处理外部服务与本地回退，[统计](src/stats) 保存匿名汇总。[业务服务](src/services) 编排事务，[存储层](src/storage) 负责 SQL。[公共契约](src/contracts) 修改后在完整项目根目录运行 `npm run contracts:sync` 和 `npm run check`。
