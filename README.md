<div align="center">
  <img src="docs/images/01-hero-showcase.png" alt="Sansan Vault Drop 的审美积累图库。点选《神奈川冲浪里》后，右侧显示预览、分类和来源。" width="100%">
</div>

# Sansan Vault Drop · 内测版

**给摄影、设计和 AI 创作准备的本地参考图库。** 把图片拖进菜单栏或托盘面板，按服装、姿态、光影和配色整理。需要分析时，选中原图，直接向自己接入的 AI 提问。

*A local reference library for macOS and Windows. Collect visual ideas, extract colors, split contact sheets, and ask your own AI about an image.*

## 下载内测版

**0.4.0-beta.1**　·　[发布说明](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/releases/tag/v0.4.0-beta.1)　·　[快速上手](docs/START.md)　·　[反馈问题](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/issues)

| 电脑 | 安装包 | 安装方法 |
| --- | --- | --- |
| Mac · Apple M 系列 | [下载 Apple Silicon 版](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/releases/download/v0.4.0-beta.1/Sansan-Vault-Drop-0.4.0-beta.1-macOS-Apple-Silicon.dmg) | 打开 DMG，将 Sansan Vault Public 拖入「应用程序」 |
| Mac · Intel | [下载 Intel 版](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/releases/download/v0.4.0-beta.1/Sansan-Vault-Drop-0.4.0-beta.1-macOS-Intel.dmg) | 打开 DMG，将 Sansan Vault Public 拖入「应用程序」 |
| Windows 10 / 11 · x64 | [下载 Windows 安装程序](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/releases/download/v0.4.0-beta.1/Sansan-Vault-Drop-0.4.0-beta.1-Windows-x64-Setup.exe) | 运行 Setup，按中文向导安装 |

[完整源码 ZIP](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/releases/download/v0.4.0-beta.1/Sansan-Vault-Drop-0.4.0-beta.1-Source.zip)　·　[从源码构建](docs/BUILD.md)　·　[SHA-256 校验文件](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/releases/download/v0.4.0-beta.1/SHA256SUMS.txt)

> **内测提醒**　建议先导入示例素材。升级前请备份图库。Mac 版仅做了本地签名，未经 Apple 公证。Windows 版尚未签名，已完成解包校验，尚未在 Windows 真机运行。系统可能提示无法验证开发者。

## 收藏一张图，记住你看中了什么

存下《露台上的两姐妹》，可能是想参考帽子与衣服的搭配，也可能是喜欢红蓝两色在画面中的分布。把它放进**人像参考库**，记录造型细节。再复制到**审美积累**，单独研究色彩。两边的分类、笔记与对话可以分别保留。

<img src="docs/images/02-two-libraries.png" alt="人像参考库记录服装、妆容和姿态，审美积累记录构图、色彩和质感。" width="100%">

## 收图时，不用离开手里的工作

单击菜单栏或托盘图标，把文件拖到对应的库。快速双击打开图库。**普通复制不会触发入库**，要保存剪贴板图片时再主动粘贴。

<img src="docs/images/03-local-tools.png" alt="四项本机操作，包括双库投递、相同文件查重、拼图拆分与提取 sRGB 代表色。" width="100%">

- **同库查重**按文件内容判断。改名后的同一文件会跳过，重新压缩或裁切的图片可能会保留。
- **本机处理**可拆分白缝拼图、去白边、旋转、缩小、取色，也可从能播放的视频中提取当前帧。处理版与原件一起保留。
- **资料单放**。链接、Markdown 和说明文件放在「资料」。可选浏览器辅助保存网页链接，小红书主页和 Pinterest 卡片优先取所属笔记或 Pin 的链接。

## 直接对着原图问

在详情中点「识图分类」，结果写回标题、分类、标签和说明。也可以带着图片进入对应库的对话，追问一句「如果只保留两种主色，应该选哪两种？」从投递记录可以回到那次讨论。

<img src="docs/images/04-visual-chat.png" alt="用《露台上的两姐妹》实测附图对话，模型解释红帽、蓝色外套和白裙之间的色彩呼应。" width="100%">

| 想怎么用 | 需要准备什么 |
| --- | --- |
| 在本机收图和整理 | 创建图库即可使用，无需模型账号 |
| 在自己的电脑上识图 | 安装 Ollama，准备支持图片输入的模型 |
| 使用个人订阅 | 在本机安装并登录 Antigravity CLI，选择账号可用的视觉模型 |
| 接入云端模型 | 可用火山方舟、阿里云百炼、Gemini API 或兼容 Chat Completions 的视觉模型服务 |

**数据与费用**　图库保存在你选择的文件夹。使用云端分析时，会向所选服务发送本次所需的图像预览、提问和相关上下文。模型额度由对应服务提供。基础整理、单图识别和对话免费使用，批量 AI 分类与新图自动整理属于 Pro 功能，可主动试用 7 天，到期不自动扣款。

## 参与内测

遇到问题时，请在 [Issues](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/issues) 附上系统版本、芯片型号、软件版本和复现步骤。截图请先遮住私人素材、账号、API Key 和授权信息。

仓库提供桌面应用、浏览器辅助、测试与打包脚本。软件版权归 SansanYe 所有。示例作品的授权见[作品来源](docs/CREDITS.md)。

[宣传图与介绍](docs/PROMO.md)　·　[构建指南](docs/BUILD.md)

---

由 **SansanYe** 制作　·　[反馈问题](https://github.com/sansanye2026-blip/Sansan-Vault-Drop/issues)
