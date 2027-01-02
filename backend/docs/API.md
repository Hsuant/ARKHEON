# ARKHEON HTTP API 2.0

当前契约保留原路径。API 服务默认位于 `http://127.0.0.1:4000`。浏览器以站点为基准发送同源请求，站点代理负责转发。健康检查直接访问服务端。

## 协议

- 查询参数按 UTF-8 URL 编码。除表单和图片外，请求及响应均使用 JSON。普通时间戳为 Unix 毫秒，文章日期和汇总日期采用 YYYY-MM-DD。媒体地址是以站点为基准的相对路径。
- 写请求必须包含实际站点 `Origin` 及有效的 `Content-Length`。写入来源必须在配置中，浏览器的 Sec-Fetch-Site 若存在须为 same-origin。跨站脚本不可直接读取接口。
- 使用 Cookie `arkheon-session` 鉴权，路径为 `/admin`，有效期 8 小时，HttpOnly、SameSite=Lax，HTTPS 下附带 Secure。管理端和个性化响应不缓存。读者设置由 `arkheon-appearance` 提供。
- 成功通常返回 200。错误通常返回 `{"error":"可展示的错误描述"}`。客户端依据状态码判断，不解析文本。部分旧查询用 null 表达未找到，二进制和统计接口可能无响应体。

| 状态 | 处理 |
| --- | --- |
| 400、422 | 请求格式或业务校验未通过。修正后提交 |
| 401、403 | 重新登录，或检查来源与外部数据源的写入权限 |
| 404、405 | 资源不存在或请求方法不受支持 |
| 409 | 版本冲突。保留当前输入，读取最新版本再合并 |
| 413、429 | 检查请求体长度或降低请求频率 |
| 500、502、504 | 服务故障或站点代理连接失败。写入结果不确定时先读回确认 |

## 公开读取

以下均使用 GET。站点视图按后端配置组合外部内容和本地数据，兼容接口固定读取本地已发布内容。

| 路径 | 响应 |
| --- | --- |
| /healthz | `{ok:true}`，进程存活检查 |
| /api/site/layout | policy、saved、config、plugins、name（当前主题名称）、footer、pages。pages 仅包含选择在导航显示的已发布页面 |
| /api/site/pages | 用于站点地图的已发布自定义页面 ID 数组，含不显示在导航的页面 |
| /api/site/page?id=p/friends | 自定义页面公开配置，过滤隐藏模块。未发布或无效地址返回 null |
| /api/site/plugin?id=paper | 仅返回已发布且启用的运行时插件 JS，其他情况返回 404。禁止缓存 |
| /api/site/blockarticles | 数据模块按需读取本期前六篇公开文章摘要 |
| /api/site/issue | 本期信息，articles 为摘要数组，home.blocks 为已发布的可见模块，picks 为本期之外的指定选读摘要 |
| /api/site/settings | 已发布的站点设置 `{domain,idMethod?}`，默认域名为 `blog.example` |
| /api/site/sitemap | 公开目录中的全部文章 ID 数组，不分页 |
| /api/site/rss | 按发布日期倒序排列的最近 20 篇公开文章摘要，供前端生成 `/rss.xml` |
| /api/site/catalog | `{items,sizes,options,filters,page,pages,total}`。`view=archive` 按年分组，`view=topics` 按专题分组。sizes 为当前页所在组的完整计数 |
| /api/site/article?id=文章ID | 按 articleId 获取文章、chapters 和合并后的 presentation，未找到返回 null |
| /api/site/readinglinks?id=文章ID | 按文章配置返回 related、previous、next。只包含已发布文章的公开 ID 和标题 |
| /api/site/about | 公开资料及可见板块 |
| /api/site/search?q=词 | `{hits,incomplete,options,filters,page,pages,total}`。命中结果含 excerpt 和可选章节定位 |
| /api/issue、/api/about、/api/footer | 本地完整刊物、公开资料、页脚 |
| /api/catalog、/api/search?q=词 | `{articles:[...]}`，分别为摘要或搜索结果 |
| /api/articles/{articleId} | 按公开文章 ID 读取本地文章，缺失时返回 404 |
| /api/covers/{id}、/api/media/{id} | WebP。媒体支持 `?size=thumb`，未发布或未被线上内容引用时不可公开读取 |

站点目录、搜索和关于接口还返回 `layout`，包含已发布的页面设置与可见模块。站点目录和搜索接受 `page`、`date`、`category` 和重复的 `tag`。先筛选，再按各页已发布的分页数量返回结果，默认每页 24 篇。页码从 1 开始，超过范围时回到最后一页。options 含 dates、categories、tags，filters 返回生效条件。搜索 q 最长 512 个 UTF-16 代码单元，禁止空字符。兼容接口 `/api/catalog` 和 `/api/search` 仍返回完整数组。

`POST /api/traffic` 最多 512 字节。示例请求如下。

```json
{"path":"/articles/attention","source":"internal","session":"0123456789abcdef0123456789abcdef"}
```

来源限定为 direct、internal、search、social、external。session 为每个标签页随机生成的 32 位小写十六进制值。仅提交公开页面路径，不含查询参数。成功、去重和隐私跳过均可返回 204。

## 文章评论

留言板复用下列评论接口，将查询参数换成 `article=%2Fguestbook`。保留值 `/guestbook` 与所有文章 ID 隔离，不能跨讨论回复。留言板跟随评论插件开关，独立于文章阅读设置。

评论插件 `comments` 需安装、启用并发布。公开接口按公开文章的 `articleId` 隔离数据。管理接口需要编辑室会话。未安装、禁用或卸载时，管理页和前后台评论接口均返回 404，保留数据。写入使用 `application/json`，请求体最多 8192 字节。

| 请求 | 行为 |
| --- | --- |
| `GET /api/comments?article=文章ID&page=1&sort=newest` | 返回 `{items,total,threads}`。每页 10 条主评论，置顶优先，支持 `oldest`。每条含 `replyCount` 和前两条回复 `replies`。total 含可见回复 |
| `GET /api/comments?article=文章ID&parent=主评论ID&after=最后一条回复ID` | 按 ID 升序返回后续最多 10 条已通过的回复。未传 after 时从头开始 |
| `POST /api/comments?article=文章ID` | 提交 `{"name":"读者","text":"留言正文"}`，回复时加上数字字段 `parent`。成功即公开，返回 201 和 `{"status":"approved","id":123}`。只能回复同一篇文章已公开的主评论 |
| `GET /admin/api/comments?status=approved&page=1` | 返回 `{items,counts,enabled,filter}`，默认已发布，可选 `hidden`（已隐藏）、`pending`（旧版未公开）。每页 10 条，包含版本 revision |
| `POST /admin/api/comments` 过滤设置 | 提交 `{action:"saveFilter",revision,words}`，words 为换行分隔的纯文本，空字符串清空。返回与 filter 同形的 `{revision,words}`。词表版本独立，初始为 0，过期返回 409，格式错误返回 422 |
| `POST /admin/api/comments` | 提交 `{id,revision,action}`，操作可选 `approve`、`hide`、`pin`、`unpin`、`delete`。仅已通过的主评论可置顶。版本过期返回 409。删除会级联删除全部回复 |
| `POST /admin/api/comments` 博主回复 | 仅接受 `{id,revision,action,text}`，action 为 `reply`。只能回复公开的读者留言。返回 201，原留言 revision 加一 |

博主回复的 `ownerReplyTo` 为目标读者留言的 ID，`replyToName` 为该读者的昵称，`parent` 始终指向所在讨论的主评论。读者留言及升级前的历史留言均没有博主身份，`ownerReplyTo` 为空。公开接口不接受身份参数。客户端只根据服务端返回的 `ownerReplyTo` 展示博主标识。

昵称和正文分别限制为 20 和 1000 个 UTF-16 代码单元，最多 30 行。表情以 Unicode 纯文本保存，前后台均不解析 HTML、Markdown、链接或外部图片。服务端拒绝常见网页标签、显式 HTTP(S) 地址、危险协议和异常控制字符。

私有表 `comment_filter` 保存单份词表和版本，最多 100 条，每条不超过 24 个 UTF-16 代码单元，至少包含两个文字或数字。服务端按 NFKC、小写和空白规范化后的字面值去重和匹配，忽略汉字间的空白和中点，拉丁字母或数字按词边界匹配。昵称、读者正文及博主回复命中时返回 422。读者提交的明显重复刷屏、推广话术搭配联系方式也返回 422。拒绝内容不入库，公开响应不返回命中词。

5 分钟内同昵称在同一文章同一讨论位置重复发送相同正文返回 409。全站 5 分钟内相同长文（规范化后至少 32 个码点）第三次起返回 409。最近 60 秒读者投稿按昵称、文章、全站分别限制 5、20、60 条，超限返回 429。评论表不保存访客 IP。昵称可自行更换，公网部署可在入口代理叠加按来源限流。

## 管理读取

下表均以 `/admin/api/` 为前缀并使用 GET。除 session 外需要已完成初始化更新的登录会话。`mustReset` 为真时，登录后可读取 session，但其他管理读取与媒体资源返回 401，直至通过 account 更新账号和密码。

| 资源 | 结果 |
| --- | --- |
| session | configured、mustReset、authenticated、commentsEnabled。登录后另含 username |
| dashboard?days=7 | 可选 7、30、90。now、days、overview、series、previous、sources、ranking、activity、system。series 每项包含 day、views、sessions、reads |
| profile | about 与 footer 两份编辑快照，以及 remote 只读标记。自定义板块位于 about 的 sections |
| settings | 站点域名与文章 ID 生成方式的编辑快照，含 draft、published、revision、savedAt 和 publishedAt |
| articles?id=标识 | initial 为 `{items,counts,options,page,pages,total}`，可选 opened 稿件。支持 q、category、page 和 state（0 全部、1 草稿、2 已发布、3 有修改）。counts 依此顺序返回全库计数，options 含 category、topic、tags。外部内容模式下 initial 为 null |
| post?id=标识 | 单篇稿件，包含 data、articleId、revision、live、changed、savedAt |
| home | 首页配置快照 initial、theme、plugins、已启用的社区模块 blocks、可选的已发布文章 articles |
| community | 仓库主机 host、草稿中安装的扩展 installed、本地插件标识 reserved、themeRevision、pluginRevision 和外观托管标记 externalTheme |
| reading | 文章模板配置快照 initial、theme、plugins |
| pages?id=archive | 页面快照 initial、当前页面 id、自定义页面列表 pages、theme、plugins、已启用的社区模块 blocks。新建用 id=new |
| pagepreview | 按 id、view、size 和 priority 为内置页面提供预览内容，不修改公开配置 |
| themes | initial 快照、plugins、catalog、palettes、reading（已发布的阅读模板）、remote |
| plugins | initial 快照、theme、packages、releases、npm（id、name、version 列表）、npmError 和 market（尚未下载的推荐包，每项含 label、description、spec）。站点推荐配置无效时返回 marketError |
| module?id=paper | 管理员预览用的运行时插件 JS，可加载尚未发布的包 |
| preview | 仅管理员可用的 issue 与 catalog |

配置快照字段为 draft、published、revision、savedAt、publishedAt。保存时原样回传读取到的 revision，由服务端递增。首次写入未保存的配置使用 0。

## 管理写入

下表均以 `/admin/api/` 为前缀并使用 POST。登录请求上限 8192 字节，其余管理 JSON 上限 1,100,000 字节。除登录与退出外需要当前会话；首次登录后只允许调用 account 完成更新。

| 资源 | 请求 | 成功响应 |
| --- | --- | --- |
| login | 表单 username、password，支持 multipart 或 URL 编码。mustReset 为真时使用临时账号 admin 和初始化密码。可另提交 newUsername、newPassword、confirm 在同一次请求中完成更换 | 正常登录或初始化密码验证成功后返回 `{ok:true}` 及 Set-Cookie。mustReset 为真时该会话仅用于更新账号和密码 |
| logout | 空对象 `{}` | 撤销当前会话并清除 Cookie |
| account | 需登录。首次登录后提交 newUsername、newPassword、confirm，无需原密码，校验成功后替换初始化密码并签发正常会话。已初始化账号提交原密码 `password`、目标账号 `newUsername`；修改密码时另填 `newPassword` 和 `confirm`，仅改密码时账号填当前值 | 成功返回 `{ok:true}`。首次更新签发新会话，旧会话失效；日常改密撤销所有会话并清除 Cookie。未登录或仅有已失效的临时会话返回 401，验证失败返回 422 |
| document | name、revision、publish、input | revision、savedAt |
| page | id、revision、action、input | draft、published、revision |
| post | data、revision、action | 保存状态 state 及单条文章摘要 item |

管理员可 POST `/admin/api/npm`，JSON 体如 `{"action":"install","spec":"@example/paper@1.0.0","revision":0}`，上限 1024 字节。revision 取 plugins.initial.revision。install 加入草稿，update 替换当前包，remove 删除包及配置。仅接受包名和可选完整版本号。安装或更新返回 id 和 version，卸载返回空对象。并发版本冲突返回 409，包校验失败返回 422。

首页配置使用 `{schemaVersion:1,blocks:[...]}`，数组顺序即展示顺序。模块字段和默认值见 [home.ts](../src/contracts/home.ts)。

页面通过 `POST /admin/api/page` 保存。id 为 archive、topics、search、about 或 `p/<slug>`。首次请求 revision 为 0，之后使用响应中的版本号。action 为 draft、publish 或 withdraw，最后一项仅适用于已发布的自定义页并保留已保存草稿。input 为 [PageConfig](../src/contracts/pages.ts)，before 和 after 分别保存顶部和底部模块，自定义页只用 before。地址冲突或过期版本返回 409。

管理员 POST `/admin/api/themepack`，请求体含 `revision`（填 0）和 `input`（主题包对象）。接口校验 JSON，返回 `info` 与 `profile`，保存与发布仍通过 `/admin/api/document` 完成。参见[扩展规范](../../docs/extensions.md)。

管理员 POST `/admin/api/community`，提交 `{"action":"list","revision":0}` 获取仓库条目 `offers` 和本地状态 `state`。安装、更新和卸载的 action 分别为 `install`、`update`、`remove`，附带 `kind`、`id` 及对应的主题或插件 `revision`。安装和更新还要附带列表中的 `sha256`。成功后返回最新本地状态，只更新草稿。版本冲突返回 409，文件或网络校验失败返回 422。详见[仓库格式](../../docs/extensions.md#远程社区仓库)。

主题管理读取和保存完整的 [ThemeLibrary](../src/contracts/theme.ts)。`active` 为当前主题 ID，`profiles` 保存 Journal、Minimal 及每个导入主题的独立配置。可选的 `imports` 以导入主题 ID 为键，记录名称、版本和基础布局。旧的平铺配置按 Journal 读取。`/api/site/layout` 仅返回当前配置，其中 `config.design` 是布局 ID，`defaults.theme` 仍为配色 ID。Minimal 的 `animated`、`mirror` 均为 false，文章接口按简洁单栏返回有效设置。

文章模板使用完整的 [ReadingConfig](../src/contracts/reading.ts)。单篇稿件的 `data.presentation` 只提交需要覆盖的字段，例如 `{"template":"simple","comments":false}`。缺省字段继承已发布模板，空对象恢复全部继承。全站评论插件未启用时，单篇设置无法开放评论。

document 的 name 可选 home、reading、about、footer、theme、plugins、settings。input 为该资源的完整草稿对象，旧版编辑器序列化后的 JSON 字符串仍可读取。settings 接受 `{"domain":"blog.example","idMethod":"uuid"}`，使用小写域名，不含协议、端口和路径。idMethod 可选 uuid（默认）、sequence、sha256，仅影响首次保存的新稿。服务端分配独立的字符串 articleId，用于公开链接和站点地图。id 用于内部稿件读写。publish 为 false 仅保存草稿，true 同步更新线上版本。例如保存个人资料草稿。

```json
{"name":"about","revision":0,"publish":false,"input":{"headline":"关于我","intro":"个人研究笔记","sections":[]}}
```

post 的 action 可选 draft、publish、withdraw。data 固定包含字符串 id、title、date、author、topic、category、tags、summary、markdown、cover。未填写的可选字段传空串。发布前填写标题、有效日期、专题或分类以及正文，保存后 id 固定。

## 媒体库

登录后通过 `GET /admin/api/storage` 读取当前存储设置、revision、各类型图片数 counts 和迁移进度 migration。仅返回 hasCredentials 标志，不返回密钥。`POST /admin/api/storage` 需要 revision 和 action。test 和 save 另带 input，本地使用 target=local、directory，对象存储使用 target=s3、bucket、region、endpoint、accessKey、secretKey。save 验证读写和删除权限后立即生效。migrate 使用已保存配置启动后台任务，通过 GET 检查 running、done、total 和 error。配置版本冲突返回 409。

凭据无法解密时 GET 返回 `{needsKey:true}`。主密钥操作通过同一 POST 接口提交，revision 填 0。action 为 backupKey 时 input 提供当前管理员密码 password 和独立的备份密码 passphrase，响应的 backup 为加密文件内容。restoreKey 另需在 input 中提供 backup，验证原站凭据后返回 message。两项操作均需有效会话并再次验证管理员密码。

所有接口均需登录。管理图片使用 `GET /admin/media/{id}`，可追加 `?size=thumb`。下表操作均使用 `/admin/media/library`。

| 方法 | 参数 | 成功响应 |
| --- | --- | --- |
| GET | q、category、usage、page。usage 可选 public、draft、unused | items、categories、count、total、bytes、page。每页 24 张 |
| POST | multipart 表单 image 和可选 category。单张最多 12 MiB | id、duplicate |
| PATCH | ids 数组及 category。单张可传 name、alt | `{ok:true}` |
| DELETE | ids 数组。任一图片仍被引用时整批拒绝 | `{ok:true}` |
| PATCH | `{"type":"category","category":"摄影"}` 创建独立分类，名称最多 40 字，拒绝空名和重复名称 | `{ok:true}` |
| DELETE | `{"type":"category","category":"摄影"}` 仅允许删除空的自定义分类 | `{ok:true}` |

## 演进约定

新增字段优先保持可选，读端容忍未知字段。破坏性变更使用新版本路径并保留旧版本过渡期。市场与社区后续各自登记公开资源和管理权限，客户端仅根据返回的元数据展示能力。插件安装只允许已注册的包和版本，依赖、参数、引用及发布权限均由服务端校验。当前未开放第三方脚本上传或执行接口。
