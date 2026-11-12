# Docker 构建与部署

## 构建入口

仓库根目录的 `Dockerfile` 是镜像构建入口，内部调用 `scripts/build-in-docker.sh` 生成构建时间并执行 Next.js 生产构建。不需要宿主机的 node_modules 或 .next。

```sh
docker build -t web-hentai-view:local .
```

默认基础镜像为 `node:14.21.3-alpine3.17`，可通过 `NODE_IMAGE` 指定兼容基础镜像。应用依赖使用 `yarn.lock`；SQLite 原生模块使用 `server/native/package-lock.json` 和 `npm ci`，better-sqlite3 固定为 8.7.0。`pnpm-lock.yaml` 供 pnpm 开发使用，Docker 不读取它。

## 阶段与缓存

- dependencies：仅复制依赖声明和 Yarn 锁文件，安装构建及运行依赖。
- builder：复制源码，执行生产构建。
- production-dependencies：从空 node_modules 安装生产依赖。
- native-dependencies：为目标平台编译 SQLite 和 ImageMagick 图片上传处理器，保留所需原生二进制；编译器、开发头文件不进入运行镜像。
- runtime：安装 ImageMagick，复制生产依赖、服务端、共享代码、静态资源及 Next 输出。

BuildKit 缓存 Yarn、npm 和按目标架构区分的 Next 构建缓存。最终运行镜像不包含编译工具或构建缓存。镜像大小随源码、依赖和平台变化；阶段数量不等于最终文件系统层数。

`.dockerignore` 排除依赖目录、构建输出、Git、文档、测试、环境文件和持久化数据。界面语言资源位于 public/locales，随应用打包。构建发布通过明确执行 Docker 命令完成，仓库没有自动推送镜像的发布工作流。

## 运行

容器端口为 8080，NAS 对外端口为 7099。运行命令为 `node server/src/server.js`，设置 `NODE_ENV=production`，当前以 root 运行以适配书库和数据目录权限。

必须保留两个挂载：

| NAS 目录 | 容器目录 | 内容 |
| --- | --- | --- |
| `/path/to/ehentaiview/data` | `/app/data` | SQLite 及 WAL/SHM |
| `/path/to/ehentaiview/library` | `/app/library` | 每本原图和生成的封面 |

Compose 文件为 `/path/to/ehentaiview/compose.yml`。更新该文件中的应用镜像后，在部署目录执行 `docker compose up -d`。删除或重建容器时保留宿主机挂载目录。

备份和恢复要求见 [SQLite 数据与备份](unified-sqlite.md)。

## 运行日志

服务入口在加载框架前关闭 log、info、debug、warn 输出，仅保留 error。正常请求、上游 URL 和启动提示不写运行日志；HTTP 监听成功后仍必须启动下载、封面与上传清理工作器，日志禁用不影响这些启动调用；封面生成失败等实际错误保留为 error。开发代理日志同样限制为 error。

建议在 Compose 中为 json-file 日志配置轮转：单文件最大 10m，最多 3 个文件。轮转限制仅作用于容器运行日志，不改变 SQLite 或书库数据。

应用统一部署于 `/ehentaiview` 路径。页面、API、Next.js 资源、图片代理和本地书库图片均使用该前缀。访问入口为 `http://NAS:7099/ehentaiview/`；根路径不再作为应用入口。Next.js 的前缀在构建时确定，不能只修改运行时环境变量。

Nginx 应保留完整前缀转发，`proxy_pass` 地址后不要增加尾部斜杠：

```nginx
location = /ehentaiview {
    return 308 /ehentaiview/;
}
location /ehentaiview/ {
    proxy_pass http://127.0.0.1:7099;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 110m;
    proxy_read_timeout 600s;
}
```

上传图片按页传输，请求体上限需覆盖单页图片；同步大书库耗时较长，可按实际书库规模提高代理超时。

## 可选代理

通过运行时环境变量 `EHV_PROXY_URL` 配置 HTTP 代理，例如 `http://proxy-host:7890`。使用认证代理时将完整 URL 保存在仓库外的私有环境文件，并通过 `--env-file` 或 Compose 的 `env_file` 注入。未配置时直接连接；镜像中不包含个人代理配置。
