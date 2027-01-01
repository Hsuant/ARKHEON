# 文章与内容源

## 文章数据接口

内置内容接口调用 [文章存储](../backend/src/services/articlesService.ts) 读取发布版本。外部客户端可通过以下 GET 接口获取相同的本地发布数据，无需再配置指向本站的环境变量。

| 入口 | 返回内容 |
| --- | --- |
| [本期](http://127.0.0.1:3000/api/issue) | 刊期信息与首页文章 |
| `/api/articles/{articleId}` | 按公开文章 ID 读取，未发布或不存在时返回 404 |
| [归档和专题](http://127.0.0.1:3000/api/catalog) | 不含正文的文章目录 |
| [全文搜索](http://127.0.0.1:3000/api/search?q=RoPE) | 按 q 匹配的摘要和章节信息 |
| `/api/media/{id}` | 有线上引用的媒体库图片，支持 `?size=thumb` |
| `/api/covers/{id}` | 旧版内嵌封面，无已发布图片时返回 404 |

如已配置 `ARKHEON_ISSUE_URL`、`ARKHEON_ARTICLE_URL`、`ARKHEON_CATALOG_URL` 之一，前台继续使用外部数据源，内置文章管理暂停写入。取消相应配置并重启后可恢复本地管理。单独设置 `ARKHEON_SEARCH_URL` 时仍可在本地写作。外部搜索服务负责同步自己的索引，本站会过滤本地目录中已不存在的结果。

## 内容接口

新站可从[数据目录](architecture.md#站点文件)下的 `content/issue.json` 读取封面文案，年份留空时使用当前年份。默认没有文章，首页显示最近发布的至多六篇。接入外部刊期时，在 `backend/.env.local` 中设置 `ARKHEON_ISSUE_URL` 为返回本期 JSON 的完整 HTTP 地址，重启服务。此变量仅供服务端使用。

[backend/src/sources/source.ts](../backend/src/sources/source.ts) 向配置地址发送 GET，按请求读取，不缓存。返回结构与本期 JSON 相同。volume、year、title、intro 为非空字符串。articles 至少一篇，每篇提供唯一 id、title、topic、date、summary 和章节数组 chapters。旧版字符串数组 paragraphs 仍可使用，会作为单章正文。日期按 YYYY-MM-DD 填写，顺序由后端决定。首篇为选读，前三篇关联三层模型，未另配目录时归档和搜索均使用本期接口提供的文章。响应失败、超过 4 秒或基础结构不符时记录日志并回退至本地内容。使用其他协议时实现 IssueSource.read 并在 loadIssue 内接入。

### 独立文章

访问已发布文章的 `/articles/{articleId}`，在地址末尾添加 `#chapter-{id}` 可直达章节。宽屏在左栏显示目录，右栏显示当前章的旁注。平板与手机在章节末尾展开注释，手机目录收在顶栏。标题在进入视口高度的 85% 至 55% 这段距离内翻转 8° 并上移 24 px，正文始终留在文档流中。进度按文章页面可滚动距离计算，到达页底为 100%。

默认复用本期数据。可在 backend/.env.local 设置 `ARKHEON_ARTICLE_URL` 为独立文章接口的基地址，例如 `http://127.0.0.1:8080/articles`。服务端在基地址后追加经 URL 编码的文章 ID 并发起 GET。响应是与本期接口中单篇文章相同的 JSON 对象，可附加字符串 author。章节结构如下。

```json
{
  "id": "context",
  "title": "同一个词，两种语境",
  "paragraphs": ["第一段正文", "第二段正文"],
  "note": "这一章的旁注，可省略"
}
```

章节 ID 必须在文内唯一、不含空白，并保持稳定以便分享 #chapter-{id}。独立接口返回 404 时页面显示未找到文章。超时、服务异常、ID 不匹配或结构不符合要求时回退到本期数据源中同 ID 的内容。

### 归档与专题

- [文章归档](http://127.0.0.1:3000/archive) 按年分组，年内按日期从新到旧排列。[专题阅读](http://127.0.0.1:3000/topics) 用 topic 分组，各组按最新文章日期排序。
- 两页使用同一目录。时间可以是全年或单月，分类单选，标签多选且须全部命中。筛选写入网址，例如 `/archive?date=2025&tag=Transformer`。切换页面或从文章左上角返回时保留条件。
- 本地目录包含已发布的文章，也兼容数据目录下 `content/issue.json` 和 `content/backlist.json` 中的静态文章。两个数组初始均为空。已配置本期接口且请求成功时只使用该接口中的文章。
- 可将 `ARKHEON_CATALOG_URL` 指向完整的文章索引 GET 地址，服务端读取后只向两页传递摘要字段。后端在整个目录上筛选、分组，每页默认返回 24 篇，可在[页面管理](editor.md#页面管理)中分别调整，网址用 page 表示页码。目录接口不需要传正文。索引包含本期以外的文章时，请配置上述文章详情接口，按相同 id 提供内容。
- 响应格式如下。id 唯一，date 使用 YYYY-MM-DD。旧数据省略 category 时沿用 topic，省略 tags 时视为空列表。空数组表示空目录，接口不可用或结构错误时回退到本期数据源。

```json
{
  "articles": [{
    "id": "attention",
    "title": "上下文中的词义",
    "summary": "追踪上下文如何改变词元的表示。",
    "date": "2026-12-17",
    "topic": "注意力机制",
    "category": "模型原理",
    "tags": ["Transformer", "上下文"]
  }]
}
```

[CatalogSource](../backend/src/sources/source.ts) 负责目录读取，[筛选函数](../backend/src/contracts/catalog.ts) 处理分组与查询条件，[ArticleCard](../frontend/src/features/catalog/ArticleCard.tsx) 处理两种卡片的指针倾斜。精细鼠标指针触发卡片抬升和双轴旋转，触屏和减少动态效果时不旋转。

### 全站搜索

- [全站搜索](http://127.0.0.1:3000/search) 空查询展示目录，输入关键词 300 毫秒后搜索，回车可立即提交。按空白分词，忽略大小写，多个关键词须全部出现，可以分散在标题、摘要、作者、专题、分类、标签、章节标题、正文和旁注中。普通字符按字面匹配。日期、分类和多标签筛选沿用归档规则。
- 试搜 [单位圆](http://127.0.0.1:3000/search?q=单位圆) 或 [RoPE](http://127.0.0.1:3000/search?q=RoPE)。点击命中片段可进入对应章节。文章会保留关键词高亮，手机端命中的注释自动展开。左上角返回时保留查询和筛选。
- [搜索服务](../backend/src/sources/search.ts) 对本地发布版本使用 SQLite FTS5 trigram 索引。少于三个字符的词在已提取的纯文本中做字面匹配。结果按页生成片段，查询最多 512 个 UTF-16 代码单元。
- `ARKHEON_SEARCH_URL` 指向接受 GET 参数 `q` 的全文搜索接口，按相关性返回全部匹配项。站点 API 负责筛选与分页。搜索接口异常时，本地模式使用本地索引，外部内容模式每批最多并发读取四篇，部分缺失时会提示。
- 搜索响应沿用目录的 `articles` 数组，单篇增加纯文本 `excerpt` 字段，可选 `chapterId` 和 `chapterTitle`。章节 ID 与详情接口保持一致。无需返回正文或高亮 HTML。示例字段如下。

```json
{
  "articles": [{
    "id": "tokens",
    "title": "文本向量化笔记",
    "topic": "词元与嵌入",
    "category": "模型原理",
    "tags": ["词元", "向量"],
    "date": "2026-11-08",
    "summary": "追踪一句话如何进入模型。",
    "excerpt": "旋转位置编码常写作 RoPE。",
    "chapterId": "position",
    "chapterTitle": "顺序怎样进入计算"
  }]
}
```
