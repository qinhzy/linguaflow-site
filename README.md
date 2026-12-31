# LinguaFlow 译流官网

https://qinhzy.github.io/linguaflow-site/ 的源码。纯静态页面，没有构建步骤，推送到 `main` 后由 GitHub Pages 发布。

## 本地预览

```bash
python3 -m http.server 8000
```

然后打开 http://localhost:8000 。常用语和词典通过 `fetch` 读取，直接双击 HTML 文件时不会显示。

## 文件

| 路径 | 内容 |
| --- | --- |
| `index.html` | 首页 |
| `privacy.html` | 隐私政策，应用商店会引用这个地址 |
| `portfolio.html` | 关于开发者 |
| `css/site.css` | 全站样式，颜色取自 App |
| `js/boot.js` | 首屏绘制前确定语言和主题 |
| `js/site.js` | 各页共用：语言、主题、菜单、复制 |
| `js/home.js` | 首页的试用、引擎演示、截图和下载 |
| `data/phrasebook.tsv`、`data/dictionary.tsv` | 与 App 内置文件格式相同，App 更新后直接覆盖 |

文案写成相邻的 `.zh` 和 `.en` 两份，由 `<html data-lang>` 决定显示哪一份。属性和标题用 `data-zh` / `data-en`。加 `?lang=en` 或 `?lang=zh` 可以链接到指定语言。

## 发布新版本

1. 在 GitHub Releases 上传安装包。文件名以 `.apk` 结尾的算 Android 版，含 `mac` 且以 `.zip` 或 `.dmg` 结尾的算 macOS 版。
2. 首页会自动读取最新 Release，更新版本号、日期、大小、校验值和下载链接。
3. 之后再改 `index.html`：更新记录，以及写在页面里的版本号、链接、大小和 SHA-256。访客连不上 GitHub API 时显示的是这些值。
4. 系统要求有变化时（比如开始支持 Intel Mac），同时改 `index.html` 和 `js/home.js` 里的说明。
