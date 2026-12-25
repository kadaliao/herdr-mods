# herdr-mods

[English](README.md) | 简体中文

[Herdr](https://herdr.dev) 桌面 app 的 mod 合集，每个 mod 一个目录。

| Mod | 作用 |
| --- | --- |
| [explorer](explorer/) | 更好用的 Files 面板：带 Git 标记的目录树、搜索，预览图片、PDF、Word、视频、Markdown 和代码，还有右键菜单 |
| [status-bar](status-bar/) | 标签栏右端显示网速、CPU、内存和电量，只在需要留意时变色 |

![explorer](explorer/preview.png)

![status-bar](status-bar/preview.png)

## 安装

```sh
git clone https://github.com/kadaliao/herdr-mods.git && cd herdr-mods
./install.sh explorer                      # 只复制 mod
./install.sh explorer --layout my-layout   # 同时把它设为这个布局的 Files 面板
./install.sh status-bar --layout my-layout # 放到标签栏最右端
```

Herdr 每次启动都会还原自带的布局（`main`、`terminals`、`win98`），所以要先复制一份：

```sh
herdr-app do layout.clone '{"name":"main","as":"my-layout"}'
```

想换回去，编辑 `~/.config/herdr-app/layouts/my-layout.json`：把 `files` 那一块的 `"mod"` 改回 `"files"`，
或者删掉 id 是 `status-bar` 的那一块。

## explorer 怎么用

- 单击文件夹展开，单击文件预览，双击用默认应用打开。展开状态按目录记住。
- 面板窄时预览在下方，宽时在右侧；中间的线可以拖。
- 右键：用默认应用打开、在 Finder 中显示、在新标签页预览、在此处打开终端、复制路径、重命名、移到废纸篓。
- 把文件拖进终端，会填入它的路径。
- 搜索框里 ↑↓ 选择，Enter 预览，Esc 清空。
- 远程机器上的图片会先拷到本机再预览（上限 40 MB）；那里没有“打开”“Finder”“废纸篓”。
- PDF、Word 和视频只显示首页或一帧画面，转换依赖 macOS 的 Quick Look。
- 界面语言跟随系统；在布局里给它的 `props` 加 `"lang": "zh"` 或 `"en"` 可以固定。

## status-bar 怎么用

- 每 2 秒更新一次；窗口隐藏或被完全挡住时不采集。
- 鼠标停在数字上看详情，点一下打开“活动监视器”（macOS）。
- 变黄或变红：CPU 到 70% / 90%；内存看 macOS 自己的压力等级；用电池时电量剩 20% / 10%。
- 窗口窄时先省掉网速，再是电量、内存；正在告警的留到最后。
- 显示的始终是本机，切到远程机器的空间也一样。
- 在布局里给它的 `props` 加设置：`"show": ["cpu", "mem"]` 选显示哪几项和顺序，`"seconds": 5` 改更新间隔，
  `"interface": "en0"` 指定网卡，`"lang": "zh"` 固定语言。

## 开发

```sh
node --import ./test/stubs/register.mjs --test test/*.test.mjs   # 需要 Node 22.15+
herdr-app check explorer/mods/explorer
herdr-app check status-bar/mods/status-bar
```

## 许可

[MIT](LICENSE)。图标来自 [Lucide](https://lucide.dev)，使用 ISC 许可
（各 `icons` 目录里的 `LICENSE-Lucide.txt`）。
