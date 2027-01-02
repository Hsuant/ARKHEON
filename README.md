# ![ARKHEON · 独立博客](docs/masthead.svg)

<p align="center"><strong>一本由你自己托管的中文网络期刊</strong></p>
<p align="center">
  <a href="#快速开始">快速开始</a> ·
  <a href="#写作与阅读">写作与阅读</a> ·
  <a href="#部署与备份">部署与备份</a> ·
  <a href="#本地开发">本地开发</a> ·
  <a href="#发布源码">发布源码</a>
</p>

ARKHEON 默认把博客首页排成四个版面。读者滚动翻过封面，读到本期选文，沿专题展开阅读，最后在归档里找到旧作。你在浏览器里用 Markdown 写稿、配图和预览，发布后相关页面会在下次访问时更新。

**Node.js 24**　·　Next.js 16　·　React 19　·　Three.js　·　SQLite　·　[Apache-2.0](LICENSE)

## 快速开始

准备 **Node.js 24 和 npm**，确认本机端口 `3000`、`4000` 空闲。解压源码包，进入含有根目录 `package.json` 和 `scripts/` 的文件夹。首次安装通常需要联网。

```sh
npm run setup
npm run admin:init
npm start
npm run status
```

> [!IMPORTANT]
> `admin:init` 仅用于新站。保存终端生成的初始化密码，首次打开 `/admin` 时用它登录，再在弹窗中设置新账号和强密码。已有站点请先核对数据目录，跳过初始化。

首次启动会先启动 API，再生成前端页面。等前后端都显示「运行中」，打开[博客首页](http://127.0.0.1:3000/)。新站显示「暂无已发布文章」是正常的。

### 发布第一篇文章

1. 登录[编辑室](http://127.0.0.1:3000/admin)，点击「写文章」，填写标题和正文。
2. 在「文章设置」里填写分类或专题，确认日期。首次保存后可复制自动生成的文章 ID。
3. 点击「发布」，回到[首页选文](http://127.0.0.1:3000/#feature)查看。之后修改已发布的文章，保存草稿时读者仍能看到原版，再次发布才会更新。

日常启动只需 `npm start`，Windows 也可双击 [start-blog.vbs](start-blog.vbs)。服务在后台运行，关闭终端后仍可访问。

| 想做什么 | 在根目录执行 |
| --- | --- |
| 查看进程和地址 | `npm run status` |
| 修改源码后重新构建并启动整站 | `npm restart` |
| 查看最近日志 | `npm run logs`，追加 `-- api` 或 `-- web` 可单独查看 |
| 停止由启动脚本管理的服务 | `npm stop` |

## 写作与阅读

| 入口 | 可以做什么 |
| --- | --- |
| [编辑室](docs/editor.md#文章管理) | 分栏预览 Markdown，从媒体库插图，自动保存草稿，找回历史版本。 |
| [阅读与检索](docs/content.md) | 按专题、分类和标签浏览文章，全文搜索，在长文中用章节目录跳转。 |
| 留言板 | 从页脚进入 `/guestbook`。启用并发布「文章评论」插件后即可留言，在评论管理中回复、置顶或隐藏。 |
| 友链 | 从页脚进入 `/links`，直接读取 FriendLinks 的 [公开名单](https://raw.githubusercontent.com/Hsuant/CDN/main/links/active.json)。[友链状态](https://links.blog.devnest.top/)按网址补充检测延迟，[朋友圈](https://circle.blog.devnest.top/)提供最新文章。 |
| RSS 订阅 | 从页脚进入 `/rss`，复制订阅源地址 `https://你的域名/rss.xml` 到阅读器，获取按发布日期倒序排列的最近 20 篇公开文章摘要。 |
| [首页模块](docs/appearance.md#首页模块) | 增删、复制、隐藏或调整版面顺序，指定选读文章并预览发布。 |
| [文章模板](docs/editor.md#文章模板与单篇设置) | 预览沉浸式和简洁单栏布局，配置全站默认值，在文章设置中单独覆盖。 |
| [页面管理](docs/editor.md#页面管理) | 分别配置专题、归档、搜索和关于页，创建友链、项目等自定义页面，预览、发布或撤回。 |
| [主题管理](docs/appearance.md#主题管理) | 切换 Journal 分屏期刊或 Minimal 静态单栏，各自保留配色和排版。支持桌面、手机预览首页和示例文章。 |
| [主题包与社区模块](docs/extensions.md) | 导入、导出 JSON 主题包。在插件管理中安装并发布「友链名录」或「项目手记」，即可在首页和页面管理中添加实例。 |
| [社区仓库](docs/extensions.md#远程社区仓库) | 在后台浏览、安装、更新和卸载第三方主题及页面模块。后端配置 `ARKHEON_COMMUNITY_URL` 指向可信仓库的索引。 |
| [控制面板](docs/editor.md#控制面板与统计) | 查看阅读趋势、热门文章、媒体占用和最近的编辑记录。 |

**开启评论**　进入[插件管理](http://127.0.0.1:3000/admin/plugins?id=comments)，选择「文章评论」，点击「安装插件」，检查草稿后点击「发布」。读者留言通过校验后直接公开，博主可回复、置顶或隐藏。详见[评论管理](docs/appearance.md#文章评论)。

<details>
<summary><strong>扩展场景与转场</strong>　应用市场、npm 与本地插件</summary>

[应用市场](docs/appearance.md#应用市场)还提供「星轨」和「柔焦叠化」。兼容的运行时插件也可以在编辑室按 npm 包名安装，或在根目录执行以下命令。请把占位名称替换为实际包名和版本。

```sh
npm run plugins:install -- 包名@版本
npm run plugins:update -- 包名
npm run plugins:remove -- 包名
```

安装后预览并发布插件草稿即可生效，无需重建。卸载会立即移除包及对应配置。插件脚本在本站页面中执行，请只安装可信来源的包。开发插件可参考[运行时约定](docs/appearance.md#通过-npm-安装)和[本地源码接入](docs/appearance.md#通过本地源码接入)。

</details>

### 友链数据源

前端服务端环境变量 `FRIEND_LINKS_URL` 可指定 v1 格式的 `active.json` 完整地址。`FRIEND_STATUS_URL` 和 `FRIEND_CIRCLE_URL` 可分别覆盖状态站和朋友圈的首页地址，设为空字符串可关闭对应入口。默认地址见上表。独立部署只需提供公开名单并关闭不用的入口。

每次请求 `/links` 时，服务端动态渲染页面，并行读取名单和可选的 `result.json`，不使用 Next.js 数据缓存。请[关闭反向代理缓存](docs/baota.md#6-配置反向代理和-https)，上游数据源仍可能有缓存。状态请求超时或失败时仍显示名单。空名单直接显示为空，读取名单失败时提示重试，避免通过历史状态重新展示已撤回的站点。

## 部署与备份

默认配置适合一台具有持久存储的服务器。浏览器经 HTTPS 访问前端，前端通过内网 HTTP 访问 API，只有后端直接读写 SQLite。

1. **确定数据位置。** 默认数据库为 `backend/.arkheon/site.sqlite`。自定义时，建议在工程外建立持久目录，避免私有文件进入源码包。初始化前将 `ARKHEON_DATA_DIR` 设为该目录的绝对路径，管理员命令和 API 使用同一目录。
2. **配置访问来源。** 参照[后端环境示例](backend/.env.example)，在 `backend/.env.local` 设置 `ARKHEON_WEB_ORIGINS`，例如 `https://blog.example.org`，不含路径和尾斜杠。修改后重启后端。
3. **接入域名。** 将 HTTPS 反向代理指向前端 `127.0.0.1:3000`，保留原始 Host 和 Origin，保持 API 端口 `4000` 仅内网可达。在[站点设置](http://127.0.0.1:3000/admin/settings)将 `blog.example` 换成自己的域名并发布，检查 `/sitemap.xml` 中的网址。

### 哪些文件需要备份

升级或搬家前先停服，完整备份下表中的私有文件。恢复时先还原数据与配置，再安装依赖，执行 `npm restart` 强制重新构建并启动整站。详见[数据目录与迁移](docs/architecture.md#数据目录与迁移)。

| 位置 | 需要保留的内容 |
| --- | --- |
| `backend/.arkheon/` 或指定的数据目录 | 数据库、账号、文章、媒体、评论、站点配置、备份和运行时插件 |
| 自定义 `ARKHEON_MEDIA_DIR` 或私有桶的 `media/` | 使用独立存储时同时备份正图和缩略图，详见[媒体存储与迁移](docs/editor.md#媒体存储与迁移) |
| 图片存储主密钥 | 在「站点设置 → 图片存储」下载加密的 `.arkkey` 备份，分开保管备份密码。也可单独保管后端运行账号的 `~/.arkheon-keys/media.key` 或 `ARKHEON_MEDIA_KEY_FILE` 指定的原文件。详见[迁站恢复步骤](docs/editor.md#主密钥备份与恢复) |
| `backend/.env.local`、`frontend/.env.local` | 两端的环境配置 |
| `frontend/src/plugins/community/`、`frontend/plugins/package*.json` | 本地插件源码和旧版编译插件清单，另存私有安装包 |

根目录的 `.arkheon/` 默认只保存启动状态和日志。清理前请确认实际的 `ARKHEON_DATA_DIR`，旧站可能将数据也放在这里。前端 `.next/` 里可能有旧站页面，切换站点时请重新构建。

## 本地开发

前后端是两个独立的 npm 工程。根目录的 `npm run setup` 分别执行 `npm ci` 并生成插件注册表。在独立开发副本中完成安装，新库按上文初始化，再开两个终端分别运行以下命令。如果本机默认端口已由后台整站占用，请先在启动它的目录执行 `npm stop`。

| 工程 | 根目录命令 | 验证入口 |
| --- | --- | --- |
| [后端](backend/README.md) · Node.js / SQLite | `npm --prefix backend run dev` | [健康检查](http://127.0.0.1:4000/healthz) · [HTTP API](backend/docs/API.md) |
| [前端](frontend/README.md) · Next.js / Three.js | `npm --prefix frontend run dev` | [博客](http://127.0.0.1:3000/) · [编辑室](http://127.0.0.1:3000/admin) |

| 根目录命令 | 用途 |
| --- | --- |
| `npm test` | 检查公共契约、插件与主题，运行前后端测试 |
| `npm run typecheck` | 检查两端 TypeScript 类型 |
| `npm run build` | 校验契约和插件，编译后端并生成前端页面 |
| `npm run check` | 依次运行测试、类型检查、生产构建和性能检查 |
| `npm run contracts:sync` | 将[后端公共契约](backend/src/contracts)同步到前端，覆盖同名副本 |
| `npm run plugins:sync` / `npm run plugins:check` | 同步本地或旧版编译插件注册表，或单独校验注册结果 |

**更新代码**　先关闭手动启动的开发服务，在根目录执行 `npm restart`。它依次停止后台整站、执行 `npm run build`、启动新版。构建期间网站暂停访问，构建失败时会停在报错步骤。修复后重新执行即可。

整站已停止时，`npm start` 和 `start-blog.vbs` 会在缺少构建或前端源码、配置等文件比构建更新时自动生成前端页面。整站运行中重复启动不会中断服务。单独执行根目录的 `npm run build` 前请先停止前端。构建会复用可用的默认本地 API，必要时临时启动后端并在结束时关闭。若配置了其他 `ARKHEON_API_ORIGIN`，请确保目标 API 可访问。在独立副本中执行 `npm run check`。

## 发布源码

在已安装依赖的工程根目录执行以下命令。打包不会重建当前站点，也无需停服。

```sh
npm run release
```

输出为 `release/ARKHEON-<版本>-source.zip`，版本来自 [package.json](package.json)，重复执行会覆盖同版本文件。[打包脚本](scripts/release.mjs)按目录和文件类型收集源码、测试、文档、内置插件与静态素材，并生成空的社区插件注册表。

> [!NOTE]
> 对外分发请使用检查过的源码包。包内不含默认数据目录、私有环境文件、日志、依赖或构建缓存，无法用它恢复站点内容。发布前请检查自行添加的源码和文档是否含有私有信息，并在空目录解压验证首次启动。

[架构与部署](docs/architecture.md) · [编辑室指南](docs/editor.md) · [外观与插件](docs/appearance.md) · [内容源](docs/content.md) · [设计系统](docs/ARKHEON-design-system.md)

项目代码和随包静态素材按 [Apache License 2.0](LICENSE) 发布，第三方依赖保留各自的许可证。
