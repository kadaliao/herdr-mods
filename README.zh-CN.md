# herdr-mods

[English](README.md) | 简体中文

[Herdr](https://herdr.dev) 桌面 app 的 mod 合集。每个 mod 一个目录，用哪个装哪个。

| Mod | 作用 |
| --- | --- |
| [explorer](#explorer) | 更好用的 Files 面板：带 Git 标记的目录树、搜索、预览和右键菜单 |
| [status-bar](#status-bar) | 在标签栏显示网速、CPU、内存和电量，需要留意时才变色 |
| [auto-name](#auto-name) | 按正在做的事，给空间和标签页起名 |
| [key-hints](#key-hints) | 提示快捷键：刚用鼠标做的操作，或者鼠标停着的按钮 |

适用于 macOS。[安装方法](#安装)

## explorer

替换自带的 Files 面板。显示当前终端所在的目录，点一下文件就能预览：图片、PDF、Word、视频、Markdown 和代码都可以。

![Files 面板：带 Git 标记的目录树，旁边是照片预览，右键菜单已打开](explorer/preview.zh-CN.png)

面板窄的时候，预览在目录树下方。从左到右：搜索和代码、PDF、Markdown。

![三个窄面板：搜索结果和代码文件、一页 PDF、排版后的 Markdown](explorer/panels.zh-CN.png)

- **打开**：单击文件夹展开，单击文件预览，双击文件用默认应用打开。展开了哪些文件夹，会按项目目录记住。
- **Git 标记**：`M` 是改过的，`A` 是新增的，文件夹上的圆点表示里面有改动。被忽略的文件显示为灰色。
- **搜索**：↑↓ 选择，Enter 预览，Esc 清空。
- **右键菜单**：用默认应用打开、在 Finder 中显示、在新标签页中预览、在此处打开终端、复制路径或相对路径、重命名、移到废纸篓。
- **拖动**：把文件拖进终端，会填入它的路径；拖动预览旁边的分隔线，可以调整大小。
- **PDF、Word 和视频**只显示第一页或一帧画面，依赖 macOS 的 Quick Look。
- **远程机器**：目录树会跟到远程机器上。图片、文档和视频会先拷到本机再预览，单个文件最大 40 MB；不提供“打开”“Finder”“废纸篓”。

**设置**：界面语言跟随系统。想固定语言，在[你的布局](#设置和还原)里找到 id 是 `files` 的那一块，给它的 `props` 加上 `"lang": "zh"` 或 `"en"`。

**还原**：把这一块的 `"mod"` 改回 `"files"`。

[实现说明（英文）](explorer/RECIPE.md)

## status-bar

在标签栏最右端，平时是灰色，数字需要留意时才变色。

![标签栏里的状态栏，下面是放大后的三种状态：灰色、黄色、红色](status-bar/preview.zh-CN.png)

| | 变黄 | 变红 |
| --- | --- | --- |
| CPU | 达到 70% | 达到 90% |
| 内存 | macOS 报告内存压力偏高 | macOS 报告内存压力严重 |
| 电量（没接电源时） | 剩 20% 或更少 | 剩 10% 或更少 |

- **更新**：每 2 秒一次；窗口隐藏或被完全挡住时不采集。
- **查看详情**：鼠标停在数字上看详情，点一下打开“活动监视器”（macOS）。
- **窗口窄时**先省掉网速，再是电量、内存；正在告警的留到最后。
- **始终显示本机**：切到远程机器的空间，数字也还是本机的。

**设置**：在[你的布局](#设置和还原)里找到 id 是 `status-bar` 的那一块，加上 `props`，例如 `"content": { "mod": "status-bar", "props": { "show": ["cpu", "mem"], "seconds": 5 } }`。以下几项都可以不写：

| 设置 | 作用 |
| --- | --- |
| `show` | 显示哪几项，按所写的顺序排列：`"net"`、`"cpu"`、`"mem"`、`"battery"` |
| `seconds` | 更新间隔，1 到 60 秒 |
| `interface` | 指定网卡，例如 `"en0"`；默认用当前联网的那个 |
| `lang` | 详情的语言，`"zh"` 或 `"en"`；默认跟随系统 |

**还原**：删掉这一块。

[实现说明（英文）](status-bar/RECIPE.md)

## auto-name

让侧栏和标签栏一眼能看懂。同一个项目开了两个空间，会变成 `shop-api-login` 和 `shop-api-search`，不再是两个 `shop-api`；
只显示 `node` 的标签页会变成 `server.js`。它没有界面，你自己起的名字不会改。

![改名前后的侧栏和标签栏：两个 shop-api 有了各自的名字，标签页从命令行变成了任务名](auto-name/preview.zh-CN.png)

- **空间**：由 Haiku 按现在正在做的事起名，依据是 agent 的任务和目录；名字还对得上就不动。开了新的 agent、换了新任务，或者换到别的项目，
  一两分钟内就会改名，最多三分钟；其他变化最多等半小时。窗口隐藏或被完全挡住时不问，等你回来再补上。
- **标签页**：Herdr 本来就会显示 agent 的实时标题，所以只补它显示不好的：程序用命令当名字，标题里没有任务的 agent 用它上报的任务。
  程序结束后，恢复 Herdr 的默认名。
- **你的名字归你**：手动起的名字不会改；它起的名字，你改过以后也归你。想交还给它，把名字清空就行。
- **命令面板**里搜“自动命名”：立即全部起名、暂停或继续、收回它起的所有名字并暂停。

**需要**：装好并登录 [Claude Code](https://claude.com/claude-code)（`claude` 命令）。每次起名会用掉这个账号的一点额度。

**会发给模型的内容**：空间和标签页的名字、目录、Git 分支、机器名、agent 的标题和是否在干活。agent 没有标题时，还会发它屏幕上最后的内容，最多 1600 个字符。

**设置**：在[你的布局](#设置和还原)里找到 `floating` 下 id 是 `auto-name` 的那一块，加上 `props`，例如
`"content": { "mod": "auto-name", "props": { "instructions": "空间名用中文，不超过 6 个字。" } }`。以下几项都可以不写：

| 设置 | 作用 |
| --- | --- |
| `instructions` | 你自己的起名规则，用平常的话写。写了以后，没有 agent 的空间也按它起名。想马上生效，在命令面板里选立即全部起名 |
| `spaces`、`tabs` | 设为 `false`，就不给空间或标签页起名 |
| `model` | 默认 `"haiku"`；可以换成 `claude --model` 接受的其他名字。`false` 表示不用模型，只按规则给标签页起名 |
| `lines` | 没有标题的 agent，除了当前屏幕再多读几行，默认 40；`0` 表示不发送屏幕内容 |
| `minutes`、`hold` | 最多多少分钟问一次（默认 10），起好的名字至少保留多少分钟（默认 30）。有新任务、新 agent 或换到别的项目时，不受这两项限制 |
| `max` | 空间名最长多少列，默认 18；一个汉字占 2 列 |
| `command` | 换成别的模型命令：从标准输入读提示词，输出 JSON |
| `lang` | 通知的语言，`"zh"` 或 `"en"`；默认跟随系统 |

**还原**：先在命令面板里收回名字，再删掉这一块。

[实现说明（英文）](auto-name/RECIPE.md)

## key-hints

在用得上的那一刻提示快捷键，看完就走，不打扰。

![四处提示：加号按钮旁、分屏按钮旁、点过的标签页下方、点过的空间那一行](key-hints/preview.zh-CN.png)

- **停在按钮上**：半秒后，旁边出现它的快捷键。支持侧栏开关、新建空间、设置、新建和关闭标签页，以及分屏的拆分、放大和关闭。
- **点过以后**：这个操作如果有快捷键，会提示 3 秒。切换空间、标签页、分屏和 agent 也会提示。
- **不唠叨**：每个快捷键最多提醒 5 次，间隔越来越长（10、20、40、80 分钟）。切换、放大分屏、开关侧栏和面板的快捷键，自己用过 3 次就不再提醒。
- **跟着你的设置**：显示的是你当前设的键，没有快捷键的操作不提示。
- **不挡事**：提示不会抢键盘，鼠标一碰到就消失。
- **命令面板**里搜“快捷键”：暂停或继续。

按钮上的提示只认识 Herdr 自带的侧栏、标签栏和分屏标题栏。Herdr 更新后如果改了其中一处，那一处的按钮就先不提示，等这个 mod 更新；点过以后的提示不受影响。目前按 Herdr 0.1.21 制作。

**会运行什么**：Herdr 自带的命令行 `hc`，用来看标签页怎么分的屏；`defaults`，用来看系统语言。不会向外发送任何内容。

**设置**：在[你的布局](#设置和还原)里找到 `floating` 下 id 是 `key-hints` 的那一块，加上 `props`，例如
`"content": { "mod": "key-hints", "props": { "times": 2 } }`。以下几项都可以不写：

| 设置 | 作用 |
| --- | --- |
| `hover` | 设为 `false`，停在按钮上时不提示 |
| `times` | 点过以后，每个快捷键最多提醒几次，默认 5；`0` 表示不提醒 |
| `lang` | 提示的语言，`"zh"` 或 `"en"`；默认跟随系统 |

**还原**：删掉这一块。

[实现说明（英文）](key-hints/RECIPE.md)

## 安装

不用自己下载。把这一行发给你的编程 agent（Claude Code、Codex 等），想装别的 mod 就换掉最后的名字：

```
Read ~/.config/herdr-app/AGENTS.md, then add this mod to my layout: https://github.com/kadaliao/herdr-mods/tree/main/key-hints
```

agent 会读完文件，告诉你这个 mod 会运行什么，再把它放进你的布局。要更新，就让它从同一个地址更新这个 mod。
也可以在 [Herdr 的画廊](https://herdr.dev/gallery/?type=mods)里挑。

### 不用 agent，自己装

1. 打开 Herdr，复制一份自带的布局。Herdr 每次启动都会还原自带的布局（`main`、`terminals`、`win98`），直接改它们留不住。已经有自己的布局就跳过这一步。

   ```sh
   herdr-app do layout.clone '{"name":"main","as":"my-layout"}'
   ```

2. 下载：

   ```sh
   git clone https://github.com/kadaliao/herdr-mods.git && cd herdr-mods
   ```

3. 安装想要的 mod：

   ```sh
   ./install.sh explorer --layout my-layout     # 替换 Files 面板
   ./install.sh status-bar --layout my-layout   # 放到标签栏最右端
   ./install.sh auto-name --layout my-layout    # 在后台运行，不占位置
   ./install.sh key-hints --layout my-layout    # 同样不占位置
   ```

更新时先 `git pull`，再运行一次同样的命令。不加 `--layout` 就只复制 mod，需要自己把它放进布局。

### 设置和还原

都是改自己的布局文件 `~/.config/herdr-app/layouts/my-layout.json`，具体改哪里见上面各个 mod 的说明。脚本修改布局时，会把改之前的版本留在旁边，叫 `my-layout.json.bak`。

## 开发

```sh
node --import ./test/stubs/register.mjs --test test/*.test.mjs   # 需要 Node 22.15+
herdr-app check explorer/mods/explorer
herdr-app check status-bar/mods/status-bar
herdr-app check auto-name/mods/auto-name
herdr-app check key-hints/mods/key-hints
```

测试用 `test/stubs/` 里的替身代替 Herdr 的模块，`sh`、`git` 和 macOS 上的 Quick Look 用的是真的。

## 许可

[MIT](LICENSE)。图标来自 [Lucide](https://lucide.dev)，使用 ISC 许可（各 `icons` 目录里的 `LICENSE-Lucide.txt`）。
