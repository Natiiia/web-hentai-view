# EhentaiView

面向 NAS 自托管的 E-Hentai 浏览、阅读与本地书库应用。基于 Next.js、React、MUI 和 Express，使用 SQLite 保存服务端数据，支持 Docker 部署。

本仓库由 [Natiiia](https://github.com/Natiiia) 维护，在上游项目基础上完善了 NAS 存储、多人记录同步、移动端交互与本地阅读。

## 界面预览

以下为实际页面截图，使用虚构书名、生成的演示封面及 Demo 使用者，不包含个人书库、阅读记录或登录配置。

<table>
  <tr>
    <th>亮彩色 · 下载列表</th>
    <th>亮彩色 · 封面墙</th>
    <th>暗单色 · 设置</th>
    <th>E-ink · 设置</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/library-light.png" width="220" alt="亮彩色主题的下载列表，展示封面、分类和评分"></td>
    <td><img src="docs/screenshots/covers-light.png" width="220" alt="亮彩色主题的封面墙，采用固定尺寸和等间距排列"></td>
    <td><img src="docs/screenshots/settings-dark.png" width="220" alt="暗单色主题设置，展示主题选择和设置菜单"></td>
    <td><img src="docs/screenshots/settings-eink.png" width="220" alt="E-ink 主题设置，采用实色背景和清晰边框"></td>
  </tr>
</table>

## 主要功能

- **浏览与检索**：订阅、热门、收藏、历史、标签和搜索；Chinese 条件、分类与评分筛选，最近搜索和标签记录。
- **收藏管理**：选择收藏夹、添加或取消收藏，按收藏时间倒序获取列表；接口未提供 All 总数时不显示数量。
- **连续浏览**：打开详情和阅读器时保留底层页面实例及滚动位置，返回时恢复浏览上下文；切换主菜单释放当前页面链。
- **阅读器**：点击两侧翻页、中间显隐工具栏，支持图片适屏和阅读进度保存。
- **本地书库**：下载队列、失败页重试、图片上传、封面生成和本地阅读；下载列表支持左滑删除及二次确认。
- **多人使用**：共享上游账号，各使用者独立保存阅读记录、筛选和列表定位等设置；主题仅保存在当前设备。使用者身份用于记录隔离，不是独立账号权限系统。
- **统一界面**：亮单色、暗单色、亮彩色和 E-ink 主题，玻璃气泡、按压反馈、Lucide v0.456.0 图标，以及减少动态效果和透明度的回退样式。

## Docker 部署

推荐通过仓库内 Dockerfile 构建；依赖、原生模块和前端产物均在镜像构建阶段生成。

```sh
git clone --branch master https://github.com/Natiiia/web-hentai-view.git
cd web-hentai-view
docker build -t web-hentai-view:local .
mkdir -p data library
docker run -d --name ehentaiview --restart unless-stopped \
  -p 7099:8080 \
  -v "$(pwd)/data:/app/data" \
  -v "$(pwd)/library:/app/library" \
  web-hentai-view:local
```

访问 `http://你的服务器地址:7099/ehentaiview/`。如果部署的是非默认分支，请先切换到所需分支再构建。

首次进入后，在设置中配置上游 Cookies（`ipb_member_id`、`ipb_pass_hash`，`igneous` 可选），添加并选择使用者。Cookies 保存在服务端数据库中，不应写进源码。

需要代理时，在私有环境文件中配置 `EHV_PROXY_URL`，通过 `docker run --env-file /path/to/private.env` 传入。没有配置时直接连接。不要提交包含代理密码的环境文件。现有 Compose 部署应更新原服务，避免创建同名容器。

## 数据与隐私

| 挂载位置 | 保存内容 |
| --- | --- |
| `/app/data` | SQLite、Cookies、使用者设置、历史、阅读进度及下载任务 |
| `/app/library` | 本地书籍图片与封面 |

两个目录都需要持久化，并分别备份。更新镜像不应删除这些目录。人员选择用于共享部署内区分记录；对外开放服务时需要在部署层另行配置访问控制。

`.gitignore` 和 `.dockerignore` 排除本地环境配置、运行数据、书库、日志与构建产物。提交前仍应检查 `git diff --cached`：忽略规则不会自动移除已经跟踪的文件，也不会清理历史提交。

## 开发与维护

Docker 构建使用 `yarn.lock`；`pnpm-lock.yaml` 保留供 pnpm 开发使用。SQLite 原生模块由 `server/native/package-lock.json` 固定。当前 Docker 基础环境为 Node.js 14，升级运行时前需验证现有依赖兼容性。

```sh
yarn install --frozen-lockfile
yarn type:check
yarn build
```

完整运行还需要 Dockerfile 中的 SQLite 原生模块和 ImageMagick，优先使用容器环境。

- [架构与页面生命周期](docs/current-architecture.md)
- [界面与交互约定](docs/ui.md)
- [Docker 构建、代理与部署](docs/docker-build.md)
- [SQLite 数据与备份](docs/unified-sqlite.md)
- [下载、本地阅读与封面](docs/completed-downloads.md)
- [使用与故障排查](docs/usage.md)

## 致谢与许可证

感谢上游项目 **[IronKinoko/e-hentai-view](https://github.com/IronKinoko/e-hentai-view)** 及其作者、贡献者提供的基础实现。本项目在其基础上继续开发，保留原作者版权声明，采用 [MIT 许可证](LICENSE)。

图标来自 **[Lucide](https://lucide.dev/)**，使用 v0.456.0 的 SVG，并保留 [ISC 许可证](src/components/lucide-LICENSE)。也感谢 Next.js、React、MUI、Express 及其他开源依赖的维护者。
