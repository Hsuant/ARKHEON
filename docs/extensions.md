# 主题包与社区模块

## 远程社区仓库

在 `backend/.env.local` 或 API 进程的环境变量中配置一个可信仓库的完整索引地址，重启 API 后进入 [编辑室 → 社区仓库](http://127.0.0.1:3000/admin/community)。将下方示例地址换成实际托管地址。

```dotenv
ARKHEON_COMMUNITY_URL=https://example.org/arkheon/index.json
```

使用 HTTPS 直链，地址中应去掉用户名、密码、查询参数和片段。仅本机回环地址支持 HTTP。仓库由 API 服务访问，浏览器和访客页面无需连接仓库。站点使用外部外观服务时，主题管理沿用外部服务。

1. 在「全部」「主题」「页面模块」「已安装」「可更新」中筛选，或按名称、ID、发布者搜索。点击「刷新仓库」重新获取索引和本地草稿状态。
2. 点击「安装」，再点击「查看草稿」。主题安装后选中新主题。模块安装后默认启用。在主题管理或插件管理预览并发布。发布会一并应用该管理页中其他已保存的草稿修改。
3. 模块发布后，在首页模块或页面管理添加实例，填写内容并发布页面。更新插件可保留启用状态和页面实例。更新主题会替换该 ID 的外观参数，保留本站标志和当前选中的主题。建议先导出自定义过的主题。
4. 点击「卸载」并发布。当前主题被移除时会回到对应基础布局。已卸载模块的页面内容会隐藏，安装同一 ID 并发布可恢复显示。仓库离线时仍可卸载。发布前可在相应管理页恢复线上版。

**试用示例仓库**　将 [community 目录](community/index.json) 原样部署到静态 HTTPS 站点即可。也可以在项目根目录通过以下命令启动本机示例服务，后端地址填 `http://127.0.0.1:8787/index.json`。

```sh
python -m http.server 8787 --bind 127.0.0.1 --directory docs/community
```

### 发布第三方扩展

参考 [仓库索引](community/index.json)、[松间主题](community/theme/pine-notes/1.0.0.json) 和 [阅读年表模块](community/block/reading-log/1.0.0.json)。仓库是静态 JSON 文件集合。

```text
index.json
theme/pine-notes/1.0.0.json
block/reading-log/1.0.0.json
```

- 索引使用 `api: 1` 和 `packages` 数组。每条记录填写 `kind`、`id`、`name`、`version`、`publisher`、`description`、`sha256`。同类型 ID 唯一。索引最多 200 条、512 KiB，单包最多 64 KiB，均使用 UTF-8。ID、名称和版本沿用下方主题规范。
- 文件路径相对于索引目录，固定为 `<kind>/<id>/<version>.json`。扩展包的 ID、类型、名称和版本须与索引一致。发布新版本时递增三段数字版本号，先上传新包，再更新索引。模块发布者保持一致。
- 使用 `sha256sum 文件路径` 或 PowerShell 的 `(Get-FileHash -Algorithm SHA256 文件路径).Hash.ToLowerInvariant()` 计算原始文件的摘要。换行或编码变化会改变摘要。API 会核对索引和文件字节并拒绝重定向。索引和包来自同一个仓库，请自行确认仓库维护者的身份。
- 主题使用下方的导出格式。在线模块使用 [BlockPack](../backend/src/contracts/community.ts) 声明布局和内容，支持列表 `list`、卡片 `cards`、时间线 `timeline`。字段 `fields` 包含必选的 `title`，可按顺序添加 `year` 和 `detail`，每个字段最多一次。`source` 选 `items` 时读取手动条目，`limit` 为 1–100。选 `articles` 时，在条目为空时读取本期公开摘要，`limit` 为 1–6。模块的发布者和描述需与索引相同。每站最多安装 64 个仓库模块。
- 仓库只分发声明式 JSON，拒绝脚本和任意 HTML。自定义 React 组件使用下方的源码接入流程。

## 从后台试用

1. 在「插件管理 → 应用市场」选中「友链名录」或「项目手记」查看示例。点击安装后检查草稿，点击「发布」启用。
2. 在「首页模块」或「页面管理」的模块类型列表选择已启用的模块。每次添加都会创建独立实例。可编辑标题、副标题、正文和条目，使用箭头排序、开关隐藏、垃圾桶删除。首页还支持复制和修改导航名称。
3. 在桌面和手机预览检查页面，再发布页面。插件管理里禁用或卸载并发布会隐藏全部相关实例。重新启用并发布即可恢复。若首页因此没有可见版面，系统会临时显示默认封面。
4. 在「主题管理」导入[青简主题包](../frontend/src/themes/examples/arkheon-theme-minimal.json)，切换预览并保存草稿。发布后访问首页和文章即可查看静态单栏布局。可随时选回 Journal 并发布。

## 分发 JSON 主题包

在主题管理中调整外观，点击「导出当前主题」。文件只包含选中主题的外观配置，站点标志由每个站点自行选择。内置主题导出的 ID 会加上 `-copy`。分发前请修改名称、ID 和版本。同 ID 再次导入会要求确认替换，保留本站标志。移除导入主题会选中其基础布局。上述修改在发布后才对读者生效。

| 字段 | 约定 |
| --- | --- |
| `kind`、`api` | 固定为 `"theme"` 和 `1` |
| `id`、`name`、`version` | ID 以小写字母开头，后续为小写字母、数字和短横线，最长 64 字符，避开内置 ID 与原型属性。名称最多 40 字符。版本形如 `1.0.0` |
| `base` | `journal` 支持 3D 分屏和文章动效。选用 `minimal` 时将 `animated` 和 `mirror` 设为 `false` |
| `config` | 参照示例提供完整配色、字体、字号、边距、布局和已启用选项。接收站点需先启用包中引用的场景和转场。颜色使用六位十六进制值，字号 85–125，边距 3–9 |

编辑器接受最大 64 KiB 的 JSON 文件，最多保留 16 个导入主题。服务端校验基础布局、选项及字段，拒绝脚本、额外 CSS、媒体路径和未知字段。主题字段见 [ThemeConfig](../backend/src/contracts/theme.ts)。

## 开发本地源码模块

两个示例分别演示[手动条目与链接](../frontend/src/plugins/examples/arkheon-block-friends/index.tsx)和[本期文章摘要](../frontend/src/plugins/examples/arkheon-block-projects/index.tsx)。模块是可执行 React 源码，可参与服务端渲染并在浏览器运行。站点维护者应在构建前审核源码及依赖。能力声明用于选择宿主提供的数据，无法隔离任意代码。后台运行时 npm 安装仅适用于场景和转场。

1. 复制一个示例目录到 `frontend/src/plugins/community/my-directory/`，保留 `plugin.json` 和 `index.tsx`。本地目录受 Git 忽略，分发时单独打包这个目录。
2. 编辑[示例清单](../frontend/src/plugins/examples/arkheon-block-friends/plugin.json)，将 `id` 改为 `my-directory`，更新 `label`、`publisher`、`description`。ID 必须与目录名一致并且全站唯一。保留 `kind: "block"`、`api: 1`、`source: "community"`、`optional: true` 和 `versions: ["1.1.0"]`。声明 `block.render`，需要本期摘要时再添加 `block.articles`。
3. 在 `index.tsx` 默认导出组件。例如下面的组件只显示有标题的条目。

```tsx
import type { BlockProps } from "../../../contracts/plugins";

export default function Directory({title,items}:BlockProps) {
  return <>
    <h2>{title}</h2>
    <ul>{items.filter(item=>item.title).map((item,i)=>
      <li key={i}>{item.title} {item.detail}</li>)}</ul>
  </>;
}
```

4. 已按根目录 README 安装依赖的开发副本，执行以下命令。同步只扫描清单和入口，生成后端目录及前端动态加载表。按项目构建说明启动 API 后再做完整检查。

```sh
npm run plugins:sync
npm run plugins:check
npm run check
```

5. 部署同一次构建的前后端，重启后在应用市场安装并发布。移除源码前，先从页面和首页删除相关实例并发布，再卸载插件并发布，最后移除本地目录、重新同步和构建。

### 组件输入与验收

[BlockProps](../backend/src/contracts/plugins.ts) 提供 `title`、`subtitle`、`text`、`items`、`articles`、`placement` 和 `preview`。位置为 `home` 或 `page`。条目最多 100 个，包含标题和可选的 `year`、`detail`、`href`。预览时可能有未完成的输入，渲染链接前请调用 [validHref](../frontend/src/contracts/links.ts)。样式可用宿主的 `.page-block` 规则，私有样式限定在本模块的 `[data-plugin="my-directory"]` 内。

声明数据能力时最多收到六篇本期公开文章摘要，首页复用已有数据，其他页面按需请求。静态模块收到空数组。组件应能处理空数据，避免直接输出 HTML。示例「项目手记」优先使用手动条目，留空时展示前三篇文章。

发布前检查重复实例、排序和隐藏、无文章、手机宽度、Journal 滚动转场、Minimal 单栏和停用后的页面。清单兼容性测试见 [plugins.test.mjs](../tests/plugins.test.mjs)，主题往返与非法字段测试见 [catalog.test.mjs](../tests/catalog.test.mjs)，发布与恢复测试见 [pages.test.mjs](../backend/tests/integration/pages.test.mjs)。
