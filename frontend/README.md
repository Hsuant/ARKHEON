# ARKHEON Web

独立的 Next.js 16 与 React 19 应用。使用 Node.js 24。源码 ZIP 已附两个可选示例模块的注册表。从 Git 检出时先在仓库根目录运行 `npm run setup` 生成注册表。下列命令在前端目录执行。

```sh
npm ci
npm run dev
```

打开 [博客](http://127.0.0.1:3000) 或 [管理入口](http://127.0.0.1:3000/admin)。将 [环境示例](.env.example) 复制为 `.env.local` 可自定义 API 服务。开发时可以连接远程测试 API。管理写入要求该 API 信任当前浏览器源地址。

## 目录与边界

- [页面](src/app) 组装公开站点和编辑室。路由处理器转发浏览器请求，发布成功后按变更范围刷新 ISR 缓存。
- [请求层](src/api) 负责服务端读取、同源代理和编辑提交。[模型](src/models) 负责展示、表单和预览。[公共契约](src/contracts) 是随前端发布的副本，在完整项目中从后端同步。
- [功能](src/features)、[公共组件](src/shared)、[插件注册](src/plugins)、[三维场景](src/scene) 与 [主题](src/themes) 独立维护。
- 只通过 HTTP 读取服务端能力。不要把数据库、管理员密码、私有源令牌或可执行插件代码放到页面参数、公开环境变量或 public 目录中。

## 独立发布

1. 在工程内依次执行 `npm ci`、`npm test`、`npm run typecheck`、`npm run build`。构建时须能访问目标站点的 API，以预生成首页、关于、归档、专题和搜索首页。文章在首次访问时生成。
2. 部署构建产物 `.next`、`public`、`next.config.ts`、`build`、`server.mjs`、`response.mjs`、包清单和锁文件。在目标平台执行 `npm ci`，或直接在同平台的构建目录启动。需要 Node.js 服务端渲染。
3. 为构建和运行进程设置相同的 `ARKHEON_API_ORIGIN`，默认 `http://127.0.0.1:4000`。填写可信源地址，不带路径、凭据或尾斜杠。管理请求会转发会话。跨主机优先使用 HTTPS，容器内回环地址只指向容器自身。
4. 执行 `npm start`，默认监听 `127.0.0.1:3000`。独立部署可用进程环境变量 `HOST`、`PORT` 调整。反向代理应保留浏览器的 Host、Origin、Content-Type、Content-Length 和 Cookie。允许至少 12 MiB 加 multipart 开销。禁止缓存管理端和个性化响应。
5. 验证 `GET /api/site/catalog` 返回文章列表，未登录访问 `/admin/api/dashboard` 应返回 401。重复请求首页时检查 `x-nextjs-cache: HIT`。切换站点时请用目标 API 重新构建，避免沿用旧站缓存。

站点源变化时同步更新 API 的允许来源。浏览器保持同源请求，服务器访问 API 的内网地址无需暴露给浏览器。

生产构建在 JSX 的块级容器中保留换行，并在 Webpack 生成资源时为 JS 和 CSS 分行。`npm start` 启动的 [服务](server.mjs) 整理公开页的 HTML 头部，将 Next.js 的首次交互数据合并到 `/_page/<摘要>.js`。主题、色板和场景变量由 `/appearance.css` 提供。直接执行 `next dev` 或 `next start` 会跳过响应处理。后台、API 和客户端导航使用原生响应。

生产服务会等公开页 HTML 接收完整再发送。Next.js 内部保留页面缓存，网关请遵循 `Cache-Control`，关闭自动删除空白的功能，仍可使用 gzip 或 Brotli。启动脚本暂存在前端进程内，最多可读取 5 分钟，缓存按 32 MiB 容量淘汰。多实例部署时，页面和随后的 `/_page/` 请求需路由到同一实例。若加载中途重启或缓存被淘汰，刷新页面可重新获取脚本。
