# 用宝塔面板部署 ARKHEON

本文适用于一台有持久存储的 Linux 服务器。宝塔管理两个 Node.js 进程，Nginx 负责 HTTPS 和域名转发。数据库使用 Node.js 内置的 SQLite，无需另装 MySQL。

```text
浏览器 → https://blog.example.com → Nginx
                                     └─ 前端 127.0.0.1:3000
                                          └─ 后端 127.0.0.1:4000
                                               └─ /www/arkheon-data/site.sqlite
```

将全文的 `blog.example.com` 换成自己的域名。**首次部署先启动后端，再构建前端**，因为 Next.js 生成首页、归档和专题等页面时需要读取 API。

> [!IMPORTANT]
> 如果要保留原站的账号、文章和图片，请先按下文「迁移已有站点」恢复数据，并跳过 `admin:init`。源码包不包含站点数据。

## 1. 准备服务器和域名

1. 将博客域名的 A 记录指向服务器公网 IPv4 地址。在云服务器安全组和宝塔防火墙中允许网站使用 TCP 80、443，保留 3000 和 4000 供本机访问。
2. 在宝塔「软件商店」安装 Nginx。进入「网站 → Node项目 → Node版本管理器」，安装 Node.js **24.x**，将「命令行版本」也设为 24.x。若服务器已有其他 Node 项目，切换前先确认现有命令行任务的版本要求。
3. 重新打开宝塔终端，执行以下命令。确认 Node.js 显示 `v24.x.x`，npm 能输出版本号，3000 和 4000 没有其他服务在监听。

```sh
node -v
npm -v
ss -ltn 'sport = :3000 or sport = :4000'
```

前端构建比日常运行更耗内存。小内存服务器建议提前检查 `free -h`，为构建预留内存和交换空间。

## 2. 上传源码并准备数据

在本地按 [发布源码](../README.md#发布源码) 生成 `release/ARKHEON-<版本>-source.zip`，或使用已有的源码包。在宝塔「文件」中上传到 `/www/wwwroot/` 并解压。压缩包自带 `arkheon/` 目录，确认以下文件位于同一工程中。

```text
/www/wwwroot/arkheon/
├── package.json
├── backend/package.json
├── frontend/package.json
├── frontend/server.mjs
└── scripts/
```

在宝塔终端以 root 创建独立的数据目录。不要将源码或数据目录作为静态网站对外开放。

```sh
mkdir -p /www/arkheon-data
```

### 迁移已有站点

新站直接进入下一节。迁移时按以下顺序操作。

1. 停止旧站的前端和后端。若旧站由根目录启动脚本管理，在旧工程根目录执行 `npm stop`。
2. 核对旧站的 `ARKHEON_DATA_DIR`。未指定时，默认数据目录为 `backend/.arkheon/`。将整个目录的内容复制到服务器的空数据目录，确认数据库路径为 `/www/arkheon-data/site.sqlite`，中间没有多一层 `.arkheon/`。
3. 恢复两端的 `.env.local`、本地插件源码和私有插件包，再按下一节核对新服务器路径与域名。不要沿用旧机器的 `node_modules/` 或 `frontend/.next/`。详见 [数据目录与迁移](architecture.md#数据目录与迁移)。

## 3. 配置环境变量和权限

在宝塔文件管理器中创建或编辑以下两个文件。迁移时保留原有的其他配置项。

**后端** `/www/wwwroot/arkheon/backend/.env.local`（[示例](../backend/.env.example)）

```dotenv
HOST=127.0.0.1
PORT=4000
ARKHEON_WEB_ORIGINS=https://blog.example.com
ARKHEON_DATA_DIR=/www/arkheon-data
```

`ARKHEON_WEB_ORIGINS` 填浏览器实际访问的来源，包含协议，不带路径或尾斜杠。多个来源用英文逗号分隔。管理员初始化和后端运行必须使用同一个数据目录。

**前端** `/www/wwwroot/arkheon/frontend/.env.local`（[示例](../frontend/.env.example)）

```dotenv
ARKHEON_API_ORIGIN=http://127.0.0.1:4000
```

在宝塔终端以 root 设置权限。以下命令假设两个项目均使用宝塔的 `www` 用户运行。

```sh
chown -R www:www /www/wwwroot/arkheon /www/arkheon-data
chmod 750 /www/arkheon-data
```

## 4. 安装依赖并初始化新站

以下安装、构建命令均从宝塔的 root 终端执行，通过 `runuser` 切换到 `www`，让运行用户能够写入数据库和构建缓存。

```sh
cd /www/wwwroot/arkheon
runuser -u www -- env HOME=/www/arkheon-data PATH="$PATH" npm run setup
```

`setup` 分别安装前后端依赖并生成插件注册表。若迁移的站点含有 `/www/arkheon-data/plugins/package-lock.json`，还需恢复运行时插件依赖。

```sh
runuser -u www -- env HOME=/www/arkheon-data PATH="$PATH" npm --prefix /www/arkheon-data/plugins ci --ignore-scripts
```

**仅新站执行一次**以下命令。保存终端生成的初始化密码，首次访问后台时用它登录，再按弹窗提示设置新账号和强密码。旧站沿用原账号。

```sh
cd /www/wwwroot/arkheon
runuser -u www -- env HOME=/www/arkheon-data PATH="$PATH" npm run admin:init
```

## 5. 先启动后端，再构建并启动前端

在宝塔「网站 → Node项目 → 添加项目」中选择「默认项目」。按下表分别填写两个项目，**先只添加后端**。面板版本不同，选项位置可能略有差异，可参考 [宝塔 Node 项目管理文档](https://docs.bt.cn/user-guide/site/nodejs)。

| 配置项 | 后端 | 前端 |
| --- | --- | --- |
| 项目名称 | `arkheon-api` | `arkheon-web` |
| 项目目录 | `/www/wwwroot/arkheon/backend` | `/www/wwwroot/arkheon/frontend` |
| Node 版本 | 24.x | 24.x |
| 启动脚本 | `start` | `start` |
| 项目端口 | `4000` | `3000` |
| 运行用户 | `www` | `www` |
| 放行端口 | 不勾选 | 不勾选 |
| 绑定域名 | 留空 | `blog.example.com` |
| 开机自启 | 开启 | 开启 |

如果面板要求自定义启动命令，两个项目都填 `npm start`，工作目录分别选上表中的子目录。[后端脚本](../backend/package.json) 启动 `dist/server.js`，[前端脚本](../frontend/package.json) 启动项目自带的 `server.mjs`。

### 编译并启动后端

先在终端编译后端。

```sh
cd /www/wwwroot/arkheon
runuser -u www -- env HOME=/www/arkheon-data PATH="$PATH" npm --prefix backend run build
```

编译完成后，在面板按表格添加并启动 `arkheon-api`。执行健康检查，确认返回 HTTP 200 后再继续。

```sh
curl -i http://127.0.0.1:4000/healthz
```

### 构建并启动前端

保持后端运行，在终端构建前端。

```sh
cd /www/wwwroot/arkheon
runuser -u www -- env HOME=/www/arkheon-data PATH="$PATH" npm --prefix frontend run build
```

构建成功后，在面板添加并启动 `arkheon-web`。确认首页返回 HTTP 200。

```sh
curl -I http://127.0.0.1:3000/
```

> [!NOTE]
> 由宝塔托管后，在面板中启停服务、查看项目日志。工程根目录的 `npm start` 会另外启动两个进程，重复执行会造成端口冲突。

## 6. 配置反向代理和 HTTPS

在「网站 → Node项目 → arkheon-web → 设置」中开启外网映射，确认域名转发到 `http://127.0.0.1:3000`。如果面板没有外网映射，可改用 [独立反向代理项目](https://docs.bt.cn/user-guide/site/reverse-proxy/)。同一域名只配置一次。

| 代理选项 | 设置 |
| --- | --- |
| 代理目录 | `/` |
| 目标 URL | `http://127.0.0.1:3000` |
| 发送域名 | `$http_host` |
| 代理缓存 | 关闭 |

所有路径都交给前端，包括 `/api/` 和 `/admin/api/`。前端网关会校验来源并在发布后刷新页面缓存。直接将这些路径转发到 4000 会绕过网关。

如需手动调整 Nginx，可对照下面的片段检查站点已有的 `server` 块。保留宝塔生成的证书和其他站点配置，合并已有指令，避免重复添加 `location /`。项目支持单张最大 12 MiB 的图片，示例为上传表单预留了额外空间。

```nginx
client_max_body_size 20m;

location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header Origin $http_origin;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_cache off;
    proxy_buffering off;
}
```

在绑定域名的站点进入「SSL」，申请并部署 Let's Encrypt 证书。确认 `https://blog.example.com` 可以打开后，再开启强制 HTTPS。

## 7. 登录并检查发布流程

1. 访问 `https://blog.example.com/admin`，用管理员账号登录。新站首页显示「暂无已发布文章」是正常的。
2. 在「站点设置」中将默认的 `blog.example` 改为实际域名，如 `blog.example.com`，保存并发布。访问 `/sitemap.xml` 和 `/robots.txt`，核对公开网址。
3. 在 [编辑室](editor.md#文章管理) 上传一张图片，发布一篇文章，打开前台查看。修改文章并再次发布，刷新页面确认内容更新。
4. 在宝塔中确认两个项目均处于运行状态并已开启开机自启。

## 备份与升级

原站在后台保存过对象存储凭据时，请在停服前从「站点设置 → 图片存储」下载主密钥加密备份，单独保存备份密码。迁入数据后按[主密钥备份与恢复](editor.md#主密钥备份与恢复)验证并恢复。

**备份**时先停前端，再停后端，完整复制 `/www/arkheon-data/` 和两端的 `.env.local`。另存自定义插件源码、清单和私有安装包，详见 [备份清单](../README.md#哪些文件需要备份)。数据目录在网站目录之外，配置宝塔定时备份时要单独纳入。仅备份源码包无法恢复文章和账号。

**升级**时先停服并备份，解压新源码到干净的工程目录，恢复环境文件和自定义插件，核对权限。保留原数据目录，依次重新安装依赖、编译并启动后端、检查 `/healthz`、构建并启动前端。跳过管理员初始化，最后验证登录和已有文章。不要在运行中的前端覆盖 `.next/`。

## 常见问题

优先查看宝塔「网站 → Node项目 → 对应项目 → 项目日志」。修改环境变量后重启对应项目。

| 现象 | 排查方法 |
| --- | --- |
| 找不到 `npm` 或 `node:sqlite` | 检查命令行版本和两个项目的 Node 版本是否均为 24.x |
| 前端构建时无法获取数据 | 检查 `/healthz` 是否返回 200，以及 `ARKHEON_API_ORIGIN` 是否指向本机 4000 |
| 构建时显示 `Killed` | 用 `free -h` 查看内存和 Swap，核对系统日志是否记录了内存不足 |
| 首页返回 502 | 检查前端项目日志、本机 3000 端口和 Nginx 代理目标 |
| 后台登录或保存返回 403 | 核对浏览器实际来源、`ARKHEON_WEB_ORIGINS` 以及代理传递的 Host 和 Origin |
| 数据库只读或找不到旧文章 | 核对 `ARKHEON_DATA_DIR`、数据库所在层级和 `www` 对数据目录的写权限 |
| 图片上传返回 413 | 检查站点实际生效的 `client_max_body_size` |
| 发布后页面仍显示旧内容 | 检查代理是否缓存了 HTML，确认所有请求都经过前端 |
