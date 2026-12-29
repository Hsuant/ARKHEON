# 外观与插件

## 页面与场景

| 入口 | 职责与替换方式 |
| --- | --- |
| [frontend/src/app/(site)/page.tsx](../frontend/src/app/(site)/page.tsx) | 在服务端获取本期数据，传给首页 |
| [frontend/src/features/home/Journal.tsx](../frontend/src/features/home/Journal.tsx) | 根据已发布的模块顺序组装首页导航和版面 |
| [frontend/src/features/home/sections.tsx](../frontend/src/features/home/sections.tsx) | 按模块类型渲染封面、选读、专题、归档、文本和文章列表。每个 Sheet 保留模型占位、可翻转的纸面和图注 |
| [frontend/src/themes/academia.css](../frontend/src/themes/academia.css) | 颜色、高亮和字体令牌。复制一份并保留变量名，通过 [frontend/src/themes/index.css](../frontend/src/themes/index.css) 导入新主题。三维模型初始化时读取 circuit、mist、gold 三个色值 |
| [frontend/src/scene/ScrollDirector.ts](../frontend/src/scene/ScrollDirector.ts) | 读取真实布局与滚动偏移，更新 DOM 翻转和模型姿态。细指针设备通过 Lenis 自带的动画帧调度增强滚动，触屏保留原生惯性 |
| [frontend/src/scene/pose.ts](../frontend/src/scene/pose.ts) | 按版面类型选择姿态，并在相邻版面间插值。对同一滚动位置返回同一姿态。长版面先读完溢出内容，再从最后一屏开始转场 |
| [frontend/src/features/articles/ArticleView.tsx](../frontend/src/features/articles/ArticleView.tsx) | 独立文章的题图、目录、章节、注释与进度栏 |
| [frontend/src/features/articles/ReadingDirector.ts](../frontend/src/features/articles/ReadingDirector.ts) | 从正文位置计算章节转场与进度，变化期间只移动标题和题图 |
| [frontend/src/scene/SceneHost.tsx](../frontend/src/scene/SceneHost.tsx) | 在共同布局挂载一个画布。SceneMotion 在路由切换时插值，页面分别提供目标姿态 |
| [frontend/src/scene/Stage.tsx](../frontend/src/scene/Stage.tsx) | 按需渲染的 R3F Canvas，负责屏幕坐标、模型创建与销毁 |
| [frontend/src/scene/plugin.ts](../frontend/src/scene/plugin.ts) | 运行时场景插件接口。实现 ScenePlugin.create(palette)，返回带 applyPose 和 dispose 的 Three.js Group，在 [frontend/src/plugins/scene.ts](../frontend/src/plugins/scene.ts) 中注册替换模型 |
| [frontend/src/plugins/transformer/Transformer.ts](../frontend/src/plugins/transformer/Transformer.ts) | 默认模型。玻璃使用自定义着色器模拟折射与边缘高光，节点以实例化网格绘制，纤维矩阵跟随两层位置变化 |

搜索、关于、归档、专题通过 [IndexLayout](../frontend/src/shared/IndexLayout.tsx) 共享导航与场景定位，各自的滚动姿态由 [IndexDirector](../frontend/src/scene/IndexDirector.ts) 定义。

更换模型时可沿用四种预设姿态。相同类型的模块共用姿态，各自保留滚动锚点。按约 3.5 个场景单位的包围宽度设计，按需调整 pose.ts 和图注。同步更新 public 中以版面命名的四张静态 WebP，减少动态效果、WebGL2 不可用和渲染准备期间均使用这些图片。Embedding 使用 [球面模型](../frontend/src/plugins/embedding/Embedding.ts) 和 [静态图版](../frontend/public/embedding.webp)。

## 外观与插件

各页顶栏的半圆图标打开「外观设置」。读者可以选择站长开放的配色。Journal 还支持场景与动效偏好。选择立即生效，恢复默认会清除本地偏好。选择插件时先加载模块，下载失败会保留当前设置，允许再次尝试。读者设置由 [Experience](../frontend/src/features/appearance/Experience.tsx) 管理。

| 配置 | 内置 ID | 生效范围 |
| --- | --- | --- |
| theme | `academia` 象牙白、`midnight` 午夜蓝、`sage` 鼠尾草 | 页面、表单、关键词高亮和模型材质 |
| scene | `transformer` 分层网络、`embedding` 向量球面 | 六个页面共用的 3D 主体和静态图版 |
| motion | `flip` 立体翻页、`glide` 平移淡入 | 首页版面、章节标题、跨页姿态过渡的节奏 |

偏好写入当前站点的 `arkheon-appearance` Cookie，保存一年，仅包含手动选择的 ID。静态页面使用站点默认外观，浏览器在初始化 3D 场景前读取偏好并按当前启用范围校验。浏览器禁用 Cookie 时仍可在当前会话内切换。系统减弱动态效果时优先使用静态图版，无 WebGL2 时也会使用静态图版。静态图版保留预渲染时的模型配色。

### 首页模块

登录 [首页模块](http://127.0.0.1:3000/admin/home) 编辑期刊首页。首次使用时沿用封面、选读、专题、归档四个版面。后台和前台升级后需重新构建一次，之后编辑首页无需重新构建。

- 选择模块类型，点击「添加模块」。展开任意模块可改导航名称、标题和专属字段，也可复制。使用上下箭头排序，开关控制显示，垃圾桶删除。最多保存 24 个模块，至少保留一个可见版面。
- 封面的标题和导语留空时沿用本期数据。封面按钮跳转至下一可见版面，末屏不显示按钮。选读可指定已发布文章，原文撤回时回退到本期首篇。专题显示本期前 1–3 篇，文章列表与归档可显示本期前 1–6 篇，归档默认显示本期全部。自定义文本保留换行。
- 展开可见模块可定位预览。支持桌面、手机、全屏和对比线上版。草稿仅管理员可见，发布后首页在下次访问时刷新。隐藏模块保留配置，公开接口不会返回其配置。
- 「恢复默认四屏」替换编辑中的内容，仍需保存或发布。「恢复线上版」将当前线上配置写回草稿。首页独立于主题和插件发布。

### 主题管理

登录 [主题管理](http://127.0.0.1:3000/admin/themes)，选择 Journal 或 Minimal。在预览底部选择首页或示例文章，切换桌面、手机、全屏并对比线上效果。点击「发布」后，刷新前台即可看到新主题，无需重新构建。预览使用站点默认值，读者已有的配色偏好在新主题允许时继续生效。

| 主题 | 首页 | 文章 | 专题、归档、搜索与关于 |
| --- | --- | --- | --- |
| Journal | 分屏期刊、场景与转场 | 支持沉浸式和简洁单栏 | 图文布局 |
| Minimal | 单栏列表，按模块顺序自然滚动 | 简洁单栏，保留正文、文章封面与功能开关 | 单栏，无场景图版 |

主题管理支持[导入与导出 JSON 主题包](extensions.md#分发-json-主题包)。升级时原设置归入 Journal。所有主题共用已发布的首页模块、阅读设置和内容，分别保存配色、字体、边距、标志和读者可选范围。保存、发布与恢复线上版作用于整套主题设置。切换主题不会发布首页或文章草稿。Minimal 禁用场景和转场，保留全站及单篇文章的模板与动效选择，切回 Journal 后恢复。插件管理仍使用 Journal 演示场景与转场。

- 每套主题可从象牙白、午夜蓝、鼠尾草中选择默认配色。支持取色器和六位十六进制色值输入。重置配色只影响当前主题的当前配色。
- 分别选择标题与文章、导航与导语的字体，调整导语与正文字号（85%–125%）。字体取自访客设备。Journal 桌面版还支持调整首页图文左右顺序。
- 在「布局」中从媒体库选择或上传首页标志。保存草稿后登记私有引用，发布后公开缩略图。更换标志时，原图片会保留线上引用直至再次发布。
- 在「动效」中选择场景和页面转场，关闭动态效果可使用静态图版。在「读者可选范围」中按组设置允许使用的项目。已停用的读者选择自动回退到相应组的默认值。
- 「保存草稿」或 Ctrl / ⌘ + S 持久化到 SQLite。「发布」后刷新博客即可查看。「恢复线上版」会覆盖当前草稿及未保存修改。编辑器沿用版本冲突检查。
- 设置 `ARKHEON_APPEARANCE_URL` 后由外部配置接管主题与插件选项，内置主题编辑器暂停写入。

[主题配置](../backend/src/domain/theme.ts) 通过 `pluginCatalog` 读取已发布且启用的场景和动效，保存时校验可用 ID。后端使用 `availableTheme` 和 [策略解析](../backend/src/domain/appearance.ts) 返回可用选项。卸载的选项在读取时自动过滤。前台和管理预览共享 [样式映射](../frontend/src/features/appearance/tokens.ts) 与 [场景宿主](../frontend/src/scene/SceneHost.tsx)。

### 插件管理

登录 [插件管理](http://127.0.0.1:3000/admin/plugins) 查看已安装和待安装的插件。内置和源码插件随站点构建，兼容的 npm 插件可在后台直接安装。配置中的「从草稿移除」只移除配置，发布后生效。「卸载包」会删除运行时安装包并立即移除对应配置。

1. 在「应用市场」中找到「星轨」或「柔焦叠化」，点击「安装」。默认在草稿中启用。星轨依赖 Embedding 1.1.0。启用星轨前需启用该依赖，降级或卸载依赖前需先卸载星轨。场景和转场各需保留一个启用项。
2. 1.0.0 为固定参数版，转场按固定时长线性插值。1.1.0 支持 60% 到 120% 的模型大小或转场强度，场景可关联媒体库静态图版。降级会重置参数并移除关联。切换版本、启停和卸载均先修改编辑中的清单。
3. 预览默认演示选中的已启用插件。通过「选读」等版面切换查看动效，使用「预览静态图」查看替代图版。「对比线上」显示已发布配置的默认效果。预览与主题编辑器共用 [预览组件](../frontend/src/features/admin/preview)。
4. 保存草稿或发布时对整套插件配置执行依赖、版本与媒体校验。保存草稿不会影响前台，发布后刷新页面生效。可通过「恢复线上版」放弃未发布的配置。插件可供选择后，在主题管理设置站点默认项与读者可选范围。若已设置自定义可选范围，需要在该范围中勾选新插件。外部外观策略同样只允许本地已启用的插件。
5. 禁用或卸载默认插件后，主题和读者偏好自动回退至可用项。禁用并发布会解除图版的线上引用，草稿仍保留配置与引用。卸载并发布后解除对应的全部引用。重复使用同一图片的其他模块不受影响。

社区插件按下方约定同步注册。内置插件的版本和依赖规则由 [插件测试](../backend/tests/integration/plugins.test.mjs) 检查。服务端校验、文档版本冲突检查和媒体引用写入由 [文档服务](../backend/src/services/documentsService.ts) 在同一数据库事务中完成。

### 文章评论

在[插件管理](http://127.0.0.1:3000/admin/plugins?id=comments)的「读者互动」中选择「文章评论」，点击「安装插件」，检查同一草稿中的其他插件改动后点击「发布」。仅保存草稿不会开放评论。更新代码的已有站点需要先重新构建前端并更新两端服务。评论表随 SQLite 初始化自动创建。

仅在「文章评论」已安装、启用并发布时，编辑室侧栏和快捷操作才显示「评论管理」，文章目录和文末才显示评论功能。保存草稿不会改变这些入口。

读者可从文章目录跳转至「读者评论」，填写昵称和纯文本，使用「表情」在光标处插入表情或替换选区。点击发布或按 Ctrl / ⌘ + Enter，服务端校验通过后直接公开。请勿填写个人隐私信息。置顶评论排在前面，其余按最新或最早排序。

进入[评论管理](http://127.0.0.1:3000/admin/comments)查看已发布和已隐藏的评论。旧版未审核的留言仍不公开，存在此类记录时可在「历史未公开」中处理。昵称由读者自行填写，不能用来确认身份。隐藏主评论会连同回复一起从文章中隐藏，重新公开后会恢复其中原本公开的回复。永久删除主评论会删除所有回复，无法在编辑室撤销。

在已发布的读者留言下选择「回复」，可输入纯文本和表情，再点击「发布回复」。回复楼内读者时会注明回复对象，讨论仍保持两层。博主回复署名为 ARKHEON，带盾牌勾选图标和「博主」标识。此标识只由登录后的编辑室生成。隐藏或删除读者回复时，针对该回复的博主答复也会一起隐藏或删除。

在「评论管理 → 过滤设置」中每行填写一个敏感词，最多 100 条，每条至少含两个文字或数字，最长 24 字。建议使用具体短语。保存后立即检查新提交的昵称、评论、读者回复和博主回复，命中即拒绝，不进入审核队列，不改变已有评论。默认词表为空。留空保存可清空词表。

词表不执行正则表达式。英文忽略大小写、全半角，按整词匹配，例如 `spam` 不会命中 `spammer`。中文按短语匹配，忽略汉字间的空白和中点。内置规则另行拦截明显的推广引流、重复长文和高频刷屏。单独提到微信或普通数字不会触发推广规则。

在插件管理切换「启用 文章评论」并发布，刷新文章即可生效，无需重新构建或重启。未安装、禁用或卸载时，评论管理页和前后台评论接口均关闭，历史数据和过滤设置保留。重新启用并发布后恢复管理权限和原有显示状态。文章撤回后不再公开对应评论，重新发布同一篇文章后恢复。备份数据库时请同时保护未公开的留言和敏感词表。

评论存入同一 SQLite 数据库的 `comments` 表。`article` 使用稳定的公开 `articleId`，`title` 保留投稿时的标题。内置与外部文章不一定在本地 `posts` 表中，因此由公开文章接口确认文章可见性。外部内容源应保持文章 ID 唯一且不复用。`parent` 自引用主评论，数据库触发器限制新回复只能关联同篇文章已通过的主评论，禁止更改所属文章和父评论。只有已通过的主评论能置顶。

### 扩展方法

1. 增加配色时，在 [backend/src/domain/palettes.ts](../backend/src/domain/palettes.ts) 登记 ID、显示名和默认调色板，通过 [frontend/src/themes/index.css](../frontend/src/themes/index.css) 引入使用 `[data-theme="新ID"]` 选择器的 CSS。参考 [午夜蓝](../frontend/src/themes/midnight.css)。布局能力见[主题清单](../backend/src/contracts/theme.ts)，根节点使用 `data-design` 标记当前布局。
2. 在 [场景注册表](../frontend/src/plugins/scene.ts) 中调用 `.register(id,label,load)`。加载函数用静态路径的动态 import 返回 `ScenePlugin`。模型在 `applyPose` 中接收当前姿态，在 `dispose` 中释放几何体、材质与实例缓冲区。可用 `[data-scene="新ID"] { --scene-image:url(/模型.webp); }` 指定静态图版。
3. 在 [动效注册表](../frontend/src/plugins/motion/index.ts) 中注册实现 `MotionPlugin` 的模块。`sheet` 和 `chapter` 分别返回 CSS 变换与透明度，偏移为零时内容应完整可见。`route.duration` 以秒计，`route.ease` 可使用 `none`、`power1.inOut`、`power2.inOut`、`sine.inOut` 或接收 0 至 1 进度并返回插值比例的函数。其他 GSAP 曲线名需改为函数。模型位置、滚动进度和跨页插值由共享场景管理。
4. [Registry](../frontend/src/plugins/Registry.ts) 拒绝重名 ID，合并并发加载并复用成功的模块。新增代码需随站点构建发布。部署后可在运行时切换已注册插件。后台仅选择本地注册的 ID，外部脚本地址不会被执行。

### 社区插件接入

#### 应用市场

市场展示内置插件、已在本机注册的社区插件及站点推荐包。在「可安装插件」点击名称可查看详情，点击「安装」保存到草稿。预览通过后再发布。已安装插件可在「已安装」中按状态筛选。管理员无需输入包名或手动执行命令。

如需添加站点推荐，在站点数据目录下创建 `content/market.json`。下面的包名仅作示例，实际使用请换成已审核的 ARKHEON 包。每个包名只能出现一次，需要指定完整版本。

```json
[
  {"label":"纸张翻页","description":"随章节位置调整透明度。","spec":"@example/paper-turn@2.0.0"}
]
```

刷新插件管理页即可读取更新。浏览目录不需要联网，安装推荐包时会显示包名和版本，经确认后使用 npm 下载并校验。已下载的包从推荐区隐藏，卸载包后恢复展示。推荐清单不随开源源码包分发。没有清单时仍可使用内置插件和 npm 安装。

#### 通过 npm 安装

打开「插件管理」，在「npm 安装」输入已审核的包名或包名@完整版本，再确认安装。可使用作用域。安装后在草稿中预览，点击「发布」才向访客提供模块。选中已安装的 npm 插件可以「更新包」到 latest 或「卸载包」。这两项会直接改变线上插件，访客刷新页面生效。卸载前请处理依赖方和其他未发布的草稿。如果主题限制了可用插件，请在「主题管理」中勾选新插件。

以下为等效的命令行操作，包名仅作示例。安装时也可提供本地 `./paper-turn-2.0.0.tgz`，请保留原包。更新可指定版本，包括回退到旧版。

```sh
npm run plugins:install -- @example/paper-turn@2.0.0
npm run plugins:update -- @example/paper-turn
npm run plugins:remove -- @example/paper-turn
```

后端首次启动会在 `ARKHEON_DATA_DIR` 下创建 `plugins/`，默认在 `backend/.arkheon/plugins/`。该目录专用于 npm，勿存放其他文件。也可直接进入目录执行 `npm install --ignore-scripts --save-exact @example/paper-turn`。刷新「插件管理」后从「应用市场」中选用并发布。直接使用 npm 只修改磁盘依赖，移除前应先从草稿移除并发布，避免留下失效配置。不要并行执行不同安装操作。以上流程都无需同步注册表、重建或重启。

包根目录提供 `plugin.json`，格式见下方示例。ID 不得重复。npm 版本用于分发，清单 `versions` 表示宿主配置版本。`package.json` 的 `main`（默认 `index.js`）须指向包内不超过 2 MiB 的单文件浏览器 ES 模块，打包全部依赖，默认导出 ScenePlugin 或 MotionPlugin 对象。可将下方示例去掉类型导入和类型标注后保存为 `index.js`。不能依赖安装脚本、外部导入、Node API 或额外资源。旧版 `frontend/plugins` 下的编译型插件仍使用原构建流程。

后端主机需要 Node.js 24、npm、数据目录写权限及包源访问权限。后台和上述脚本使用临时目录、锁文件、`--save-exact` 与 `--ignore-scripts`，校验直接依赖的清单、入口语法与配置后切换。原生 npm 直接修改目录，绕过临时目录保护。服务端不会执行插件模块。浏览器预览和发布使用本站同源脚本，插件可以访问页面并以当前登录身份发起请求，语法检查不保证代码安全或运行结果。务必先审核包和新版本。

#### 通过本地源码接入

每个社区插件占用一个 `frontend/src/plugins/community/<id>/` 目录，包含 `plugin.json` 和默认导出的入口文件。场景和转场使用 `index.ts`，[社区页面模块](extensions.md#开发本地源码模块)使用 `index.tsx`。目录名与清单 ID 一致。下面的转场示例放在 `paper-turn/` 下。可以先用 `node scripts/check-plugin.mjs 清单路径` 单独检查一个新清单。

```json
{
  "id": "paper-turn", "label": "纸张翻页", "description": "按章节位置调整透明度。",
  "kind": "motion", "publisher": "Example Studio", "source": "community",
  "optional": true, "api": 1, "versions": ["1.1.0"], "capabilities": ["motion.transform"]
}
```

`index.ts` 示例

```ts
import type { MotionPlugin } from "../../motion";

const paper:MotionPlugin = {
  route:{duration:.5,ease:"sine.inOut"},
  sheet(turn) {
    return {transform:"none",opacity:Math.max(0,1-Math.abs(turn))};
  },
  chapter(offset) {
    return {transform:"none",opacity:Math.max(0,1-Math.abs(offset))};
  },
};
export default paper;
```

1. 在独立构建目录审核作者、许可证、依赖和实现。发布者字段是声明信息，能力清单用于配置校验，浏览器没有隔离第三方代码的沙箱。禁止在清单中传入可执行入口或下载地址。
2. 场景声明 `scene.render`，可选 `scene.poster` 以关联静态图版。转场声明 `motion.transform`。版本数组首项为默认版本。可用 `"requires": {"id":"embedding","version":"1.1.0"}` 声明一个精确依赖。API 版本、能力、标识、依赖版本和循环关系由 [校验器](../backend/src/domain/manifest.ts) 检查。
3. 加入审核后的目录，运行 `npm run plugins:sync` 生成 `backend/src/content/community.json` 和 `frontend/plugins/registry.ts`。生成文件由站点自行维护，开源 ZIP 的注册表只包含友链名录和项目手记两个可选示例。运行 `npm run plugins:check` 和 `npm run typecheck`。场景入口默认导出 [ScenePlugin](../frontend/src/scene/plugin.ts)，转场入口默认导出 [MotionPlugin](../frontend/src/plugins/motion/index.ts)。用新 API 重新构建前端，成对部署两端。管理员再到「应用市场」按来源或发布者搜索，安装、预览并发布。同步本身不会启用插件或改动数据库。
4. 更新代码需重新审核、同步、构建和部署。移除前先在后台卸载并发布，再移除目录并重复同步与构建。先处理依赖方，保留旧版本以便回滚。
5. 成功发布时，数据库会在同一事务中保留上一套线上插件配置。「载入上次发布配置」先替换编辑中的草稿，核对预览后再次发布生效。此操作不回滚模块代码、主题或已删除的媒体。原插件或媒体不可用时需先补齐或调整配置。

### 外部外观配置

在 `backend/.env.local` 设置 `ARKHEON_APPEARANCE_URL` 并重启。服务端在加载根布局时通过 GET 读取 [外观配置](../backend/src/sources/appearance.ts)，管理端修改配置后，刷新页面即可读取。响应示例为

```json
{
  "defaults": { "theme": "midnight", "scene": "embedding", "motion": "glide" },
  "enabled": {
    "theme": ["academia", "midnight", "sage"],
    "scene": ["transformer", "embedding"],
    "motion": ["flip", "glide"]
  }
}
```

每组按注册顺序展示。仅保留已注册的 ID，未配置或完全无效的分组使用该组完整列表。优先采用仍在可用范围内的读者偏好，其次是后台默认值，最后是可用列表中的首项。接口不可用时使用内置配置。该接口用于读取站点配置，个人偏好保留在浏览器内。
