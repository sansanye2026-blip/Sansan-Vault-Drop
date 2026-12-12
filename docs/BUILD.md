# Sansan Vault Drop 内测版构建指南

独立的 macOS / Windows 本地桌面应用。首次启动创建或打开公开版图库，支持离线和用户自选的视觉模型。发行方的私人图库、个人 Bot、CLI 登录信息和密钥不随应用分发。

当前标签为 v0.4.0-beta.1。为兼容 macOS 和 Windows 的版本格式，应用版本号保留 0.4.0，发行通道为 beta.1。

## 开发和打包

开发环境使用 Node.js 24.12 或更新版本和 npm。运行安装包的最终用户无需 Node.js。以下命令在仓库根目录运行。

```sh
npm ci
npm exec -- install-electron
npm start
npm test
npm exec -- electron scripts/tray-smoke.cjs
npm run package -- --platform=darwin --arch=arm64
npm run package -- --platform=darwin --arch=x64
npm run package -- --platform=win32 --arch=x64
```

Mac 包在 macOS 上构建并做本机临时签名。Windows 资源信息通过发布工具直接写入 PE。已校验的官方 Electron runtime ZIP 可通过 `--runtime-dir=/path/to/runtimes` 指定，构建不需再下载。默认输出目录为 dist。构建时只复制 app 和运行必要的 package.json。

```sh
node scripts/macos-dmg.mjs "dist/Sansan Vault Public-darwin-arm64" "dist/SansanVault-Mac.dmg"
node scripts/windows-installer.mjs "dist/Sansan Vault-win32-x64" "dist/SansanVault-Setup.exe" makensis
```

Windows 安装器构建需 NSIS 3 Unicode。最终用户无需管理员权限，卸载不会主动删除图库和用户配置。内测构建尚未使用正式分发证书。仓库提供[手动测试工作流模板](desktop.yml)。在自己的仓库复制到 `.github/workflows/desktop.yml` 后，可在 Windows 和 Mac 运行已打包的程序，以独立路径实测首次启动、导图、详情、列表切换、多选和回收站。运行测试不会发布构建。

## 应用结构

- app/media/icon.icns 与作者的本机 Sansan Vault Drop 1.6.24 应用图标一致。Windows ICO 使用同组原图层。状态栏与页面的文件夹图形由原版 DropBrand.menuImage() 渲染，macOS 菜单栏随系统主题调整。
- app/ui.js 与 app/workspace.js 负责窗口导航、投递记录和操作入口。app/gallery.js 管理图库、分类、文档和详情。app/flows.js 管理首次引导、双库对话和 AI 服务配置。
- app/library.cjs 管理 SQLite 索引、内容哈希、任务一致性和可迁移图库备份。
- app/providers.cjs 对接 Ollama、方舟、百炼、Gemini API、通用视觉接口和 Antigravity CLI。第三方接口实际发图验证后才允许保存。
- app/tray-panel.cjs 与独立 preload 管理双库投递小面板。macOS 系统图标可接收本机文件和链接，Windows 使用面板内的拖放区域。scripts/tray-smoke.cjs 会在临时用户目录中通过 Electron 事件与真实渲染窗口测试投递、慢点、双击以及主窗口可见性。
- app/capture.cjs 和 app/capture-extension 实现可选的浏览器链接投递。公开版使用独立的 sansan-vault-public 协议，Chromium 和 Firefox 的配对凭据在用户启用时生成。Safari 用户可导入两套公开图库的投递书签。macOS 上的 Grok 交接依赖本机装好的私人版 Drop 系统服务。
- app/media-tools.cjs 和 app/media-tools.js 负责本机图片处理、视频取帧和另存处理版。app/delivery.cjs 在主窗口处于后台时显示独立进度提示。
- app/main.cjs 管理原生窗口、托盘、模型队列、密钥存储和本地图像操作。app/preload.cjs 提供限定的跨进程接口。界面不加载远程网页。
- app/access.cjs 验证功能权限。将 app/access-policy.json 中 mode 从 tiered 改为 open，发布新版后所有用户开放全部功能。两个模式共用图库格式。
- scripts/license.mjs 是供发行方使用的离线签发工具。仓库和安装包只含验证公钥。运行、构建和测试应用均无需签发私钥。

新用户操作详见[使用指南](START.md)。本版本未接入商户收款、自动续费、远程撤销或在线账户体系。
