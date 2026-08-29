# 游子文件中心 (Youzi Share) 🚀

<div align="center">

![License](https://img.shields.io/badge/license-MIT-green.svg)
![Vue3](https://img.shields.io/badge/Frontend-Vue%203%20%7C%20TypeScript%20%7C%20Vite%20%7C%20Element%20Plus-42b883.svg)
![Fastify](https://img.shields.io/badge/Backend-Fastify%20%7C%20Node.js%20%7C%20TypeScript-000000.svg)
![Prisma](https://img.shields.io/badge/ORM-Prisma%20%7C%20SQLite-2d3748.svg)
![Docker](https://img.shields.io/badge/Deployment-Docker%20Compose%20%7C%20Caddy-2496ed.svg)

**现代化自建 APK 软件与大文件托管分发系统（类蓝奏云极速体验 + 软件发布中心）**

[在线演示](#-在线演示与体验) • [核心特性](#-核心特性) • [系统架构](#-系统架构) • [快速开始](#-一键-docker-快速部署) • [API 文档](#-api-接口一览) • [开源协议](#-开源协议)

</div>

---

## 🌟 核心特性

### 📁 1. 多层级文件夹管理与移动归类
- **无限层级目录**：支持自由创建多层级子文件夹，顶部提供交互式面包屑导航（`全部文件 > 软件发布 > 安卓测试版`），秒级穿梭；
- **定向上传**：进入某个文件夹后点击上传，文件将自动归档至当前目录下；
- **文件跨目录移动**：支持将文件转移到任意目标文件夹或移回根目录；
- **重命名与级联删除**：支持文件夹安全重命名；删除文件夹时自动级联清理子目录、内部所有文件、物理磁盘存储及关联分享。

### 📂 2. 单文件与文件夹一键固定分享
- **同对象分享链接永久固定**：同一个文件或文件夹多次生成分享、修改密码或调整有效期时，**复用并保持原分享链接（`shareCode`）绝对不变**；
- **文件夹专属前台展示**：展示文件夹名称、文件总数、总占用大小与文件清单列表；
- **独立文件极速下载**：文件夹内的每个文件均支持独立流式断点续传下载与 APK 专属元数据徽章；
- **安全与扫码**：支持提取密码验证、有效期限制（1/3/7/30天/自定义/永久）、最大下载次数限制与手机专属二维码一键扫码。

### 🚀 3. 极致大文件分片流式上传 (无文件大小限制)
- **10MB 客户端分片切片**：任意超大文件（数 GB ~ 数十 GB 以上）无上限流式切片上传；
- **断点续传与进度展示**：支持实时显示分片索引、已完成块数与百分比进度条，断网后可暂停或重试恢复；
- **服务端 $O(1)$ 内存流式合并**：服务端采用流式管道（Stream Pipeline）依次合并分片，不占用额外内存缓冲区，边合并边实时计算 SHA256 校验码。

### 📱 4. APK 专属深度解析与定制下载
- **APK 元数据自动提取**：服务端在合并 APK 时，自动解析 `AndroidManifest.xml` 提取应用包名（Package Name）、版本号（Version Name / Code）、SDK 最低兼容版本与目标版本；
- **专属下载卡片**：前台自动展示绿色“立即下载 APK”大按钮与应用详情徽章；
- **微信内置浏览器拦截友好引导**：检测到微信环境自动弹出引导条，提示点击右上角「在浏览器打开」下载。

### ⚡ 5. RFC 7233 HTTP Range 流式断点下载
- **断点续传与多线程加速**：完整实现 HTTP 206 Partial Content、`Content-Range` 与 `Accept-Ranges: bytes`；
- **原生多线程下载器支持**：无缝兼容 IDM、Aria2、FDM、迅雷等多线程分段下载工具；
- **流式防内存溢出**：大文件直接通过 Node.js ReadStream 管道推送到客户端，服务器内存占用恒定极小。

### 🛡️ 6. 工业级安全防护与审计体系
- **路径穿越防御**：严格校验 `path.resolve` 与基础目录边界，阻止 `../` 越权访问；
- **文件安全清洗**：文件名特殊字符、Unicode 路径安全转义，保留扩展名；
- **扩展名白名单**：后台可灵活配置允许上传的文件类型白名单；
- **密码加密与防爆破**：管理员密码与提取密码采用 `bcrypt` 强哈希算法；后台登录集成 5 次失败自动锁定 15 分钟防护机制；
- **数据统计看板**：今日/昨日/本月下载总量、独立 IP 访客数统计与下载审计日志；
- **定时清理任务**：内置 `node-cron` 定时器，自动清理 24 小时未完成合并的废弃临时分片与过期 IP 日志。

---

## 🏗️ 系统架构

```mermaid
graph TD
    Client[Web 浏览器 / 手机扫码 / IDM] -->|HTTP:80 / HTTPS:443| Caddy[Caddy 反向代理网关]
    Caddy -->|/api/* 代理转发| Backend[Fastify + TypeScript 后端 (:3000)]
    Caddy -->|/* 静态资源 & SPA| Dist[Vue 3 前端静态产物]

    subgraph Backend Services
        Backend --> Auth[AuthService / JWT / 防爆破]
        Backend --> Folder[FolderService / 目录树与面包屑]
        Backend --> Upload[UploadService / 10MB 分片流式合并]
        Backend --> Download[DownloadService / HTTP Range 206]
        Backend --> Share[ShareService / 固定分享与密码校验]
        Backend --> Cleaner[CleanerCron / 临时碎片定时清理]
    end

    Backend -->|ORM 查询| DB[(SQLite 数据库: youzi.db)]
    Backend -->|物理文件读写| Storage[持久化存储 /data/files & /data/temp]
```

---

## 📦 技术栈

| 领域 | 核心技术 | 说明 |
| :--- | :--- | :--- |
| **前端架构** | Vue 3 + TypeScript + Vite | 现代化响应式单页应用（SPA） |
| **UI 组件库** | Element Plus + Pinia + Vue Router | 统一美观的后台管理界面与路由体系 |
| **二维码生成** | QRCode (Base64 DataURL) | 全平台/全环境通用的响应式二维码方案 |
| **剪贴板兼容** | Universal Clipboard Utility | 兼容 HTTPS 与纯 HTTP IP 环境的剪贴板复制 |
| **后端框架** | Fastify + TypeScript + ESM | 极高性能、低开销的 Node.js 异步后端 |
| **数据库 & ORM** | SQLite + Prisma ORM | 轻量级、零配置、强类型查询与无缝迁移 |
| **APK 元数据解析** | app-info-parser | 提取包名、版本、SDK 等关键信息 |
| **容器与反代** | Docker + Docker Compose + Caddy | 自动化容器编排与全自动反向代理 |

---

## 🚀 一键 Docker 快速部署

### 1. 服务器环境准备 (Ubuntu / Debian / CentOS)
若服务器未安装 Docker，可一键安装：
```bash
# 安装 Docker
curl -fsSL https://get.docker.com | bash -s docker
sudo systemctl enable --now docker

# 安装 Docker Compose 插件
sudo apt-get install -y docker-compose-plugin  # Ubuntu/Debian
```

### 2. 克隆项目与配置
```bash
# 克隆仓库
git clone https://github.com/youzi-x/youzi-share.git /opt/youzi-share
cd /opt/youzi-share

# 复制环境变量配置文件
cp .env.example .env

# 编辑配置 (可设置域名、管理员初始密码等)
nano .env
```

`.env` 配置项示例：
```env
# 站点绑定的域名 (若直接使用 IP 访问可保留默认)
DOMAIN=

# 访问端口
HTTP_PORT=80
HTTPS_PORT=443

# JWT 安全密钥 (建议修改为随机长字符串)
JWT_SECRET=youzi_share_jwt_super_secret_key_2026

# 初始超级管理员账号与密码
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123456
```

### 3. 一键启动服务
```bash
docker compose up -d --build
```

启动完成后即可立即访问：
- **前台首页**：`http://你的服务器IP` (或配置的域名)
- **管理后台**：`http://你的服务器IP/admin`
- **默认管理员账号**：`admin`
- **默认管理员密码**：`admin123456`

---

## 💻 本地开发指南

### 前端开发 (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```

### 后端开发 (`backend/`)
```bash
cd backend
npm install
npx prisma db push
npm run dev
```

### 运行自动化集成测试套件
```bash
cd backend
npx tsx tests/api.test.ts
```

---

## 📖 API 接口一览

详细接口定义与入参说明请参见 [docs/API.md](docs/API.md)。

| 方法 | 接口路径 | 鉴权 | 说明 |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | 公开 | 管理员登录（含 5 次防爆破锁定） |
| `GET` | `/api/folders/contents` | 管理员 | 获取指定目录内容（含子目录、文件、面包屑） |
| `POST` | `/api/folders` | 管理员 | 新建文件夹 |
| `PUT` | `/api/folders/:id` | 管理员 | 重命名文件夹 |
| `DELETE` | `/api/folders/:id` | 管理员 | 级联删除文件夹与内部所有数据 |
| `POST` | `/api/folders/move-files` | 管理员 | 跨目录移动文件 |
| `POST` | `/api/upload/chunk` | 管理员 | 上传 10MB 分片数据 |
| `POST` | `/api/upload/merge` | 管理员 | 流式合并分片并计算 SHA256 与 APK 元数据 |
| `POST` | `/api/share/create` | 管理员 | 生成/更新固定分享链接（支持文件与文件夹） |
| `GET` | `/api/share/:shareCode` | 公开 | 获取分享页面公开元数据（文件/文件夹） |
| `POST` | `/api/share/:shareCode/verify`| 公开 | 校验分享提取密码 |
| `GET` | `/api/share/:shareCode/download`| 公开 | HTTP Range 断点续传极速下载 |
| `GET` | `/api/stats/dashboard` | 管理员 | 获取控制台统计概览看板 |

---

## 💾 数据备份与恢复

项目所有重要业务数据均集中挂载在 `./data` 目录下（包括 SQLite 数据库、上传的文件存储、临时分片）：

```bash
# 备份数据
tar -czvf youzi_share_backup_$(date +%Y%m%d).tar.gz ./data

# 恢复数据
docker compose down
tar -xzvf youzi_share_backup_xxxx.tar.gz
docker compose up -d
```

---

## 📄 开源协议

本项目采用 [MIT License](LICENSE) 开源协议。
