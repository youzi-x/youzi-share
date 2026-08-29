# 游子文件中心 (Youzi Share) - RESTful API 接口文档

本文档详细描述游子文件中心的所有对外与管理 API 接口规范。

---

## 1. 认证与后台管理 (Auth APIs)

### 1.1 管理员登录
- **请求方法**：`POST`
- **接口路径**：`/api/auth/login`
- **请求体**：
  ```json
  {
    "username": "admin",
    "password": "your_password"
  }
  ```
- **响应示例**：
  ```json
  {
    "success": true,
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI...",
    "admin": {
      "id": "uuid-xxx",
      "username": "admin"
    }
  }
  ```

### 1.2 获取当前登录信息
- **请求方法**：`GET`
- **接口路径**：`/api/auth/me`
- **请求头**：`Authorization: Bearer <token>`

### 1.3 修改管理员密码
- **请求方法**：`POST`
- **接口路径**：`/api/auth/change-password`
- **请求头**：`Authorization: Bearer <token>`
- **请求体**：
  ```json
  {
    "oldPassword": "old_password",
    "newPassword": "new_password_min_6_chars"
  }
  ```

### 1.4 退出登录
- **请求方法**：`POST`
- **接口路径**：`/api/auth/logout`

---

## 2. 文件上传接口 (Upload APIs)

### 2.1 查询分片续传进度
- **请求方法**：`GET`
- **接口路径**：`/api/upload/chunks/:uploadId`
- **请求头**：`Authorization: Bearer <token>`
- **响应示例**：
  ```json
  {
    "uploadId": "104857600_1724900000_myapp.apk",
    "uploadedChunks": [0, 1, 2, 4]
  }
  ```

### 2.2 上传单个分片
- **请求方法**：`POST`
- **接口路径**：`/api/upload/chunk`
- **请求头**：`Authorization: Bearer <token>`, `Content-Type: multipart/form-data`
- **表单字段**：
  - `uploadId`: string (唯一上传标识)
  - `chunkIndex`: number (分片索引，从 0 开始)
  - `totalChunks`: number (总分片数)
  - `fileName`: string (原始文件名)
  - `file`: File Blob (分片二进制流，默认 10MB)

### 2.3 合并分片 (Merge)
- **请求方法**：`POST`
- **接口路径**：`/api/upload/merge`
- **请求头**：`Authorization: Bearer <token>`
- **请求体**：
  ```json
  {
    "uploadId": "104857600_1724900000_myapp.apk",
    "fileName": "myapp.apk",
    "totalChunks": 10,
    "totalSize": 104857600,
    "expectedSha256": "optional-sha256"
  }
  ```

---

## 3. 文件管理接口 (File APIs)

### 3.1 文件列表查询
- **请求方法**：`GET`
- **接口路径**：`/api/files`
- **请求头**：`Authorization: Bearer <token>`
- **查询参数**：
  - `page`: 当前页码 (默认 1)
  - `pageSize`: 每页条数 (默认 20)
  - `keyword`: 文件名模糊搜索
  - `extension`: 扩展名过滤
  - `sha256`: 校验码搜索

### 3.2 删除文件
- **请求方法**：`DELETE`
- **接口路径**：`/api/files/:id`
- **请求头**：`Authorization: Bearer <token>`

---

## 4. 分享与下载接口 (Share & Download APIs)

### 4.1 创建分享链接
- **请求方法**：`POST`
- **接口路径**：`/api/share/create`
- **请求头**：`Authorization: Bearer <token>`
- **请求体**：
  ```json
  {
    "fileId": "file-uuid",
    "expireDays": 7,
    "password": "optional_password",
    "maxDownloads": 100
  }
  ```

### 4.2 获取公开分享信息
- **请求方法**：`GET`
- **接口路径**：`/api/share/:shareCode`
- **响应示例**：
  ```json
  {
    "shareCode": "CpPXaJayM5",
    "hasPassword": true,
    "expireAt": "2026-09-05T09:00:00.000Z",
    "maxDownloads": 100,
    "currentDownloads": 3,
    "file": {
      "id": "file-uuid",
      "originalName": "TikTok_v30.0.apk",
      "extension": "apk",
      "size": 75291823,
      "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "isApk": true,
      "apkPackageName": "com.zhiliaoapp.musically",
      "apkVersionName": "30.0.0",
      "apkVersionCode": "300000"
    }
  }
  ```

### 4.3 验证分享密码
- **请求方法**：`POST`
- **接口路径**：`/api/share/:shareCode/verify`
- **请求体**：
  ```json
  {
    "password": "input_password"
  }
  ```

### 4.4 执行流式 Range 下载
- **请求方法**：`GET`
- **接口路径**：`/api/share/:shareCode/download?pwd=optional_password`
- **支持 Range 断点续传**：
  - 发送请求头：`Range: bytes=0-1048575`
  - 返回状态码：`206 Partial Content`
  - 返回响应头：`Content-Range: bytes 0-1048575/75291823`, `Accept-Ranges: bytes`

---

## 5. 统计与设置接口 (Stats & Settings APIs)

### 5.1 控制台总览统计
- **请求方法**：`GET`
- **接口路径**：`/api/stats/dashboard`
- **请求头**：`Authorization: Bearer <token>`

### 5.2 下载审计日志列表
- **请求方法**：`GET`
- **接口路径**：`/api/stats/logs`
- **请求头**：`Authorization: Bearer <token>`
- **查询参数**：`page`, `pageSize`, `keyword`

### 5.3 公开站点配置
- **请求方法**：`GET`
- **接口路径**：`/api/settings/public`

### 5.4 管理员系统设置读取与修改
- **读取**：`GET /api/settings/admin`
- **修改**：`PUT /api/settings/admin`
