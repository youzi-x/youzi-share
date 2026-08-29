# 开发项目：自建 APK / 文件分享平台

请你从零开发一个可以部署在 Ubuntu 服务器上的自建文件分享平台。

项目定位：

类似蓝奏云的“上传文件 → 生成分享链接 → 用户下载”系统。

主要用途是分享 APK、EXE、ZIP、RAR、7Z、PDF 等软件和文件。

项目名称暂定：游子文件中心。

## 一、技术栈

使用：

- Frontend：Vue 3 + TypeScript + Vite
- UI：选择一个成熟、简洁、现代的 Vue UI 组件库
- Backend：Node.js + TypeScript + Fastify
- ORM：Prisma
- Database：SQLite
- Web Server / HTTPS：Caddy
- Deployment：Docker + Docker Compose

整个项目必须可以在全新 Ubuntu 服务器上通过 Docker Compose 部署。

不要依赖宝塔。

## 二、核心功能

### 1. 管理员登录

实现：

- 管理员登录
- Cookie / JWT 会话
- bcrypt 或 Argon2 密码哈希
- 退出登录
- 修改管理员密码
- 登录失败次数限制
- 基本防暴力破解

后台路径：

/admin

### 2. 文件上传

支持：

- APK
- IPA
- EXE
- MSI
- ZIP
- RAR
- 7Z
- PDF
- DOC
- DOCX
- XLS
- XLSX
- PPT
- PPTX
- JPG
- JPEG
- PNG
- GIF
- WEBP
- MP4
- MP3

允许管理员配置允许的扩展名。

不要针对 APK 设置会员限制。

必须支持大文件。

实现分片上传：

默认 chunk size：

10MB

要求：

- 上传进度
- 分片上传
- 断点续传
- 上传失败自动重试
- 服务端合并
- 上传完成后计算 SHA256
- 上传完成后校验文件大小和 SHA256

### 3. 文件存储

文件保存到：

/app/data/files/

按照日期分目录：

/app/data/files/YYYY/MM/DD/

真实磁盘文件名使用随机 ID / SHA256，不直接使用用户上传的文件名。

数据库保存：

- 原始文件名
- 存储文件名
- 存储路径
- MIME
- 扩展名
- 文件大小
- SHA256
- 上传时间

严禁出现目录穿越漏洞。

### 4. 分享链接

每个文件可以生成分享链接：

https://download.example.com/s/{shareCode}

shareCode 必须使用安全随机数生成。

不要使用自增 ID。

建议长度 10～12 位。

支持：

- 永久有效
- 1 天
- 3 天
- 7 天
- 30 天
- 自定义有效期

支持：

- 不限下载次数
- 限制下载次数

支持：

- 分享密码
- 无密码

支持：

- 启用 / 禁用分享

### 5. 下载页面

分享链接打开后显示：

网站 Logo

文件名称

文件类型

文件大小

上传时间

SHA256

下载按钮

二维码

如果是 APK，显示：

Android APK

并使用：

“立即下载 APK”

作为主要按钮。

页面必须移动端适配。

微信浏览器、Chrome、Safari 都要正常工作。

### 6. APK 信息

如果上传的是 APK，尝试自动解析：

- packageName
- versionName
- versionCode
- minSdk
- targetSdk

如果解析失败，不影响正常上传和下载。

数据库增加：

- apk_package_name
- apk_version_name
- apk_version_code
- apk_min_sdk
- apk_target_sdk

### 7. 二维码

分享页面自动生成二维码。

二维码内容为分享链接。

支持：

- PC 显示二维码
- 手机隐藏或缩小二维码
- 点击复制链接

### 8. 下载统计

记录：

- share_id
- file_id
- IP
- User-Agent
- Referer
- 下载时间
- 下载是否成功

后台显示：

总下载量

今日下载

昨日下载

本月下载

最近下载记录。

IP 日志必须支持配置保留时间。

### 9. 文件管理

后台：

/admin/files

显示：

文件名

大小

类型

SHA256

上传时间

下载量

分享状态

操作。

操作：

- 生成分享链接
- 复制分享链接
- 二维码
- 修改分享设置
- 删除文件
- 删除分享
- 查看下载统计

支持搜索：

文件名

扩展名

SHA256

### 10. 分享管理

后台：

/admin/shares

显示：

分享码

文件名

创建时间

过期时间

下载次数

最大下载次数

密码状态

启用状态

支持：

- 禁用
- 启用
- 删除
- 修改过期时间
- 修改密码
- 修改下载次数

### 11. 控制台

后台首页显示：

文件数量

总存储空间

已使用空间

今日上传

今日下载

总下载

最近上传文件

最近下载记录

### 12. 系统设置

后台设置：

网站名称

Logo

网站描述

网站域名

默认分享有效期

默认最大下载次数

默认上传分块大小

允许的文件扩展名

单文件最大大小

是否允许永久分享

是否开启下载统计

IP 日志保存天数

### 13. 安全

必须实现：

- 路径穿越防护
- 文件名清洗
- MIME 类型校验
- 文件扩展名白名单
- 上传大小限制
- 下载限流
- 上传限流
- 登录限流
- CSRF 防护
- XSS 防护
- SQL 注入防护
- 安全响应头
- 密码哈希
- 安全随机 shareCode
- 禁止通过 URL 直接访问服务器真实文件路径

真实文件不能通过：

/files/xxx

直接访问。

必须通过分享接口下载。

### 14. 下载接口

设计：

GET /api/share/:shareCode

获取分享信息。

GET /api/share/:shareCode/download

执行下载。

下载必须支持 HTTP Range。

要求：

- 支持断点下载
- 支持大文件
- 正确返回 Content-Length
- 正确返回 Content-Type
- 正确返回 Content-Disposition
- 支持流式下载
- 不要一次性把整个文件加载到 Node.js 内存。

APK 下载文件名必须保持原始中文文件名。

### 15. HTTP Range

下载接口必须支持：

Range: bytes=...

返回：

206 Partial Content

正确处理：

Content-Range

Accept-Ranges

Content-Length

保证大 APK / ZIP 可以断点下载。

### 16. Docker

项目必须提供：

Dockerfile

docker-compose.yml

.env.example

Caddyfile

README.md

数据库迁移脚本。

最终在 Ubuntu 上：

docker compose up -d

即可启动。

### 17. 数据持久化

所有重要数据必须挂载：

./data:/app/data

包括：

SQLite

文件

临时上传文件

二维码缓存

日志。

删除 Docker 容器不能导致文件丢失。

### 18. HTTPS

使用 Caddy。

域名例如：

download.example.com

Caddy 自动申请 Let's Encrypt HTTPS。

HTTP 自动跳转 HTTPS。

### 19. 项目目录

建议：

frontend/

backend/

docker/

data/

docs/

docker-compose.yml

Dockerfile

Caddyfile

.env.example

README.md

### 20. API 文档

提供：

docs/API.md

写清楚：

登录 API

上传 API

分片上传 API

合并 API

文件 API

分享 API

下载 API

统计 API

管理 API。

### 21. README

README 必须包含：

Ubuntu 部署步骤

Docker 安装

域名 DNS 配置

环境变量

启动命令

停止命令

更新命令

备份命令

恢复命令

查看日志

数据库迁移

管理员初始化。

### 22. 初始化管理员

第一次启动时：

如果不存在管理员：

自动创建管理员。

通过环境变量：

ADMIN_USERNAME

ADMIN_PASSWORD

创建。

禁止把默认密码写死在代码里面。

### 23. 文件删除

删除文件时：

先删除分享。

再删除数据库记录。

最后删除实际文件。

需要防止数据库记录和实际文件不一致。

### 24. 定时清理

后台定时任务：

清理：

已过期分享

临时上传文件

已删除文件

过期日志

具体保留时间可配置。

### 25. UI

整体风格：

简洁

现代

类似蓝奏云 + 软件发布平台。

不要做复杂网盘风格。

前台重点：

文件信息

下载按钮

二维码

SHA256

后台重点：

文件管理

分享管理

统计

系统设置。

### 26. 响应式

必须支持：

PC

手机

平板。

特别优化：

微信内置浏览器

Chrome Android

Safari iPhone

### 27. 未来扩展

架构设计需要方便以后增加：

- OSS
- COS
- S3
- MinIO
- 用户系统
- 会员
- 多管理员
- API Token
- CDN
- 多版本 APK
- 软件更新 API
- 自动生成下载页
- 文件防盗链
- ClamAV 病毒扫描

第一版不要把这些做复杂，但数据库和代码结构必须方便扩展。

## 三、非常重要

不要只生成 Demo。

必须生成：

1. 完整前端
2. 完整后端
3. Prisma Schema
4. 数据库迁移
5. Dockerfile
6. docker-compose.yml
7. Caddyfile
8. .env.example
9. README
10. API 文档
11. 安全配置
12. 单元测试
13. 基础接口测试

要求项目可以真正运行。

开发完成以后，自己执行：

npm install

npm run build

docker compose config

docker compose build

docker compose up -d

检查：

- 前端是否正常
- 后端是否正常
- 数据库是否正常
- 文件上传是否正常
- 分片上传是否正常
- APK 是否可以上传
- APK 是否可以下载
- Range 断点下载是否正常
- 分享链接是否正常
- 密码分享是否正常
- 过期分享是否正常
- 下载次数限制是否正常
- Docker 重启后数据是否存在

发现错误自己修复。

最终给出：

项目结构

启动方法

Ubuntu 部署方法

默认访问地址

管理员登录方式

API 文档位置

备份方法

更新方法

以及所有已经测试通过的功能。