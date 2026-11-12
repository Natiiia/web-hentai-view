# 服务端

入口为 `src/server.js`，使用 Express 提供业务接口，并由 Next.js 提供界面。生产容器端口为 8080。

- `src/storage/database.js`：SQLite 连接、初始化和数据导入。
- `src/localAuth.js`：共享 Cookies 的读取与保存。
- `src/downloads`：图片下载任务、本地书库与封面。
- 人员、历史、过滤器和定位模块按人员隔离业务记录；人员信息不发送到 E-Hentai。

构建使用仓库根目录 Dockerfile，SQLite 原生模块由 `native/package-lock.json` 固定。数据及部署说明见 [维护文档](../docs/current-architecture.md)。
