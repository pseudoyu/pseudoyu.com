# pseudoyu.com 改版：The Machine 的一块屏（方向 A「会话」）

整站改成 *Person of Interest* 里 The Machine 的一块屏：藏青终端、复古辉光、`>#` 命令就是标题和导航。内容和阅读第一，POI 的东西只在角落和命令里。

- 定稿：Yu 2026-12-05 18:59，选方向 A「会话」，保留「它的视角」和全部彩蛋；heyanpo 用站内轻量户型线稿，加新标签进入完整 3D 站。
- 画板（第 2 轮）：`.artideck/artifacts/artboard/machine-blog/`（本地，不进 git）。A 的板子是本文的视觉依据：`pages/a/home.html`、`post.html`、`posts.html`、`modules.html`、`machine.html`、`phone.html`，样式在 `pages/crt.css`、`read.css`、`tokens.css`，heyanpo 在 `pages/h/native.html`、`preview.html`。

## 为什么

原站是 antfu.me 的 fork，样子和 antfu 几乎一样，看不出是谁的站。Yu 的面板、portfolio、poi-theme、arch 上的 Ghostty 已经是一套 POI 语言，博客要说同一种话。Yu 定了几条：别浮夸，内容和呈现为主，清晰优雅；要复古辉光；终端别像贴上去的一块；不能太普通；多放 POI 的理念、页面、台词和彩蛋。ryo.lu 只借巧思。

## 目标

1. 每一页都是同一块屏。深色是「屏幕」：辉光、淡扫描线、四周压暗。浅色是「打印」：同一套版式印在米色纸上，没有辉光。
2. 读文章比现在舒服，至少不更差：正文 16px，行高 30px，一栏 704px，右边一列目录。
3. 首页一眼看清 Yu 在做什么、最近写了什么，并且能走到每个模块。
4. 彩蛋都在：每一个都有触发方式和退出方式，读文章碰不到。

## 不做的（non-goals）

- 不改任何 URL，不改 RSS、短链、重定向，不改 `/daily` 的 API。唯一新增的路由是 `/house`。
- 不删模块：Blog、Notes、Talks、Podcasts、Daily、Projects、Media、Photos（← → 预览）、Friends、Sponsors、Chat、About、RSS、English only、Remark42 评论、明暗切换都留着。
- 不嵌 heyanpo 的 iframe（heyanpo 故意禁了嵌入）。
- 不做桌面系统、窗口和满屏图标（ryo.lu 那套）。

## 绝对不要（anti-goals）

- 不用剧名、标志、剧照和剧里的字体；新写的文案不冒充剧里原话。
- 访客编号和阅读记录不上传，只存在浏览器 localStorage。
- 红色只给 Samaritan，别处不出现。
- 动效不挡阅读：「减少动效」时全部关掉。

## 视觉方向

- **产品**：一个人的博客和档案，六年 200 多篇记录。来的人多半是读一篇文章，少数逛一圈。
- **性格**：安静、在看着、有点幽默。
- **世界**：The Machine 的终端，也就是 arch 上那块 Ghostty：藏青底，奶白字，黄色只给「管理员」。
- **重点时刻**：首页的读数句、文章页、它的视角。
- **签名**：`>#` 提示符和黄色的四角框。

### Token（屏幕 / 打印）

| | 屏幕（深） | 打印（浅） |
|---|---|---|
| 底 `--page` | `#0c1a3d` | `#efe9da` |
| 卡片 `--sheet` | `#0f1f48` | `#f6f1e4` |
| 字 `--ink` / `--ink-2` / `--ink-3` | `#ece4cf` / 74% / `#8d93a8` | `#1d1b17` / `#3f3a31` / `#5a5447` |
| 线 `--line` / `--line-strong` | 奶白 13% / `#2a3f73` | 墨 20% / `#8c8471` |
| 强调 `--owner` | `#f2e02a`（黄） | `#0e0e0d`（印成黑） |
| 辉光 `--phos` | `236,228,207` | 无 |

- 字体：IBM Plex Sans 和 IBM Plex Mono，和画板一致；中文走系统字体（PingFang SC 等）。Mono 只用在日期、数量、路径和命令上。
- 一页最多四个字号：标题 64（首页）或 32，正文 16，列表 14，标签 12。句首大写，不全大写。Machine 终端例外，它就是全大写。
- 辉光照 poi-theme `glow.glsl`：亮的字（标题、提示符、焦点）用 0.42，正文减半，底不发光。扫描线是一层固定、透明、不吃事件的 2px/3px 渐变，再加四周压暗。打印模式、`print` 媒体和截图都不带。
- 平的：没有圆角卡片和阴影。

## 结构

### 顶栏（每页都有，40px）

从左到右依次是：
1. 标识 `▣ pseudoyu.com`，点了回首页。
2. 当前路径（灰）。
3. 分区链接：Blog、Daily、Projects、Talks、Media、Photos、Chat，mono 12px。手机上收起，靠 ⌘K 和首页的 `ls` 找。
4. 访客编号「访客 4471 · 无关」。
5. `⌘K`。
6. 「屏幕 / 打印」切换，替代原来的明暗按钮，背后仍是 `isDark`。

文章页在访客编号前多一项「读到 42%」。

### 首页 `/`

内容从上到下：
1. **读数句**：「pseudoyu is building AI agents in Hangzhou.」，64px。下划线的词点一下换成下一个事实，鼠标悬停显示来源，不能编造。
2. **读数行**：「Last seen N days ago in Daily #id, “…”. Last record 〈最新文章〉, 日期.」。Daily 在浏览器里取 `/api/daily`；取不到时只显示 Last record。
3. **头像**：它的视角里套黄框「管理员 · ADMIN」。
4. `>#  ls`：十格分区，每格写数量，数量从路由和数据算出来。
5. `>#  ls -t posts | head -6`：最近 6 篇。
6. 两栏：`>#  tail -3 daily` 和 `>#  cat house.plan`（户型小图，链接到 `/house`）。
7. `>#  open photos --last 4`：最新 4 张照片。
8. `>#  whoami`：原首页的自我介绍、Find me on 链接和赞助按钮，原样保留。
9. 一行能输入的命令行，命令和 ⌘K 一样。
10. 页脚：版权、About、Friends、Sponsors、Chat、RSS，右边一句台词。
11. 右上折角：点一下或按 M 进入「它的视角」。

### 文章页（`/posts/*`、`/zh/YYYY/MM/DD/*`、`/notes/*` 等所有 markdown 页）

- 标题上方一行 `>#  cat posts/<slug>.md`。标题 32px，下面一行 mono：日期、时长、评论数。
- 正文：704px 一栏。h2 前面加灰色 `## `；引用块左边一条 2px 黄线（打印模式下是墨色）。代码块沿用 shiki，配色跟 token 走。
- 目录：原来 `[[toc]]` 生成的目录挪到正文右边，sticky。当前小节左边亮一条黄线。下面是十格进度条和「还剩 N min」。
- 文末依次是：`>#  next` 上一篇和下一篇（同类型按日期），Remark42 评论（原样），`cd ..`。
- 读到底（评论区进入视口）算读完一篇，记进 localStorage。读完三篇，访客分类从「无关」变成「相关」。

### 列表页 `/posts`、`/notes`、`/talks`、`/podcasts`

- 标题 `>#  ls -t posts/`，右边一句说明。SubNav 改成一排平的分段按钮，带数量；English only 留着。
- 按年分组：年份 mono 32px，旁边篇数，最右边十二根月柱，表示每月写了几篇。
- 每行依次是：记录编号 R-NNN（全站按日期编号）、月-日、标题（EN 标记，读过的后面加一个小方点）、时长。整行可点，焦点和悬停时套黄色四角框。

### 其他模块页

Daily、Projects、Media、Photos、Friends、Sponsors、Chat、About 的逻辑不变。只做三件事：
1. 换 token。
2. 页首加一行提示符，比如 `>#  tail -f daily`（截获的）、`>#  ls projects/`（做过的）、`>#  open photos/`（拍的）、`>#  associates`（关联人）。
3. 去掉 ArtPlum 和 ArtDots 背景动画：它们和屏幕抢眼。组件文件留着不删，frontmatter 的 `art` 不再渲染。

### `/house`（新增）

- 左边是 heyanpo 户型线稿：内联 SVG，数据来自 heyanpo 的 plan，约 4 kB。房间能点，点了右边显示名字、面积和一句话；默认选中工作间。
- 右边：heyanpo 的介绍，「走进去 ↗」按钮（新标签打开 https://heyanpo.com），一张预览图（heyanpo 的 share.png，存在本站，用 webp）。
- 首页 `cat house.plan` 那一格用同一个 SVG 小图。

## 它的视角（M）

按 M（焦点不在输入框里时），或点首页右上的折角，进入或退出：
- 照片变成灰度监控画面，加扫描线。
- 每个链接套上一个淡白色四角框。
- 顶栏标识变成「它的视角 · 正在看 pseudoyu」。
- 首页多出一排分析，数字都是现算的：记录总数、第一次出现的年月、最长沉默的天数和年月、距上一篇周报多少天。
- 框：头像是黄框「管理员 · ADMIN」；照片页里有猫的那张是黄框「资产 · 猫」，全站只有这一个不是 Yu 的黄框；首页照片里的人是白框「无关」，坐标逐张手写。
- 状态只在本次会话有效，刷新后回到普通视角。

## 彩蛋（全部做）

| 触发 | 效果 | 退出 |
|---|---|---|
| ⌘K / Ctrl K / 顶栏按钮 | 命令面板，搜文章和页面，也能输命令：`help` `ls` `whoami` `god` `random` `samaritan` `can you hear me?` | Esc |
| `can you hear me?` | 全屏黑底，白色大写一字一字打出：CAN YOU HEAR ME? / 访客编号 / 分类 / 档案读数 / YOU ARE BEING WATCHED. | Esc 或点一下 |
| `random` | 209 格（一格一篇）快速闪烁，「运行模拟 833,333 次」，留下一篇，写出概率，回车打开 | Esc |
| `god`，或按住 G | 每个链接套框，标出去哪（站内路径或域名） | 松开 G；命令触发的 2.6 秒后自动退 |
| `samaritan` | 10 秒：白底黑字，强调色变红，标识变 SAMARITAN；之后恢复，顶栏留一句「已恢复。刚才那十秒不是我。」 | 自动 |
| 任何页面无操作 90 秒 | 顶栏出现一格「☎ 线路 4 在响」，点击去 /chat；/chat 页头画一部公用电话，两条线对应 Cal.com 的两种预约 | 点击或继续操作 |
| 页面开着跨过本地 00:00 | 顶栏「记忆清除」，换一个访客编号；之后显示「我不记得你了，但你读过的那 N 篇我偷偷留着」 | 自动，8 秒 |
| 404 | 路径算成一个号码，格式 `088-17-6284`，白框「无关」；保留原来那句 Nice to meet you tho!，下面列最近几篇 | — |
| 打开 devtools | 控制台一行 `>#` 招呼，`machine.help()` 列出命令 | — |
| 访客编号 | 第一次来随机一个四位数，存在 localStorage。分类默认「无关」，读完三篇变「相关」 | — |

用到的台词（Yu 上线前核原文）：「You are being watched.」，用在 Machine 终端最后一行；「Can you hear me?」，用在终端开头，也是暗号；「if even a single person remembers you, then maybe you never really die at all.」，用在首页页脚。

## 动效（只有这些）

- 首次打开首页：读数句一行行打出来，最多 600ms，每次会话只放一次。
- 提示符后的方块光标闪烁。焦点四角跟着指针和 Tab 走。
- 进入它的视角：一道扫描线从上扫到下，240ms，之后硬切。
- 「减少动效」时以上全关，光标不闪，辉光保留（辉光不是动画）。原来的 slide-enter 也一起关。

## antfu 上游更新（同一分支，单独的提交）

基线：上游 0be14a9，已在我们的 39e6ceb 同步。按顺序：
1. vite-ssg 28.3 升到 29，@unhead/vue 一起升到 3.5.5，同一个提交。
2. RSS 里去掉 ANSI 转义符（上游 0c465b3）。
3. 其余依赖升级：vite 8.4、vue-router 5.6、markdown-exit 2、markdown-it-anchor 10、unplugin-icons 24、@vueuse/core 15、feed 6、sharp 0.35、simple-git 4。
4. @antfu/eslint-config 10，单独一个提交。
5. pnpm 12，放最后，先确认 Vercel 支持。不支持就不升，并说明原因。

不拿：depth parallax 那组提交（1605d4c、312ec0c、44a8323、265dfad）、antfu 的个人脚本，以及我们改过的文件。

## 怎么验收

1. **URL 不变**：在改版前后的 build 产物里各列一遍 html 路由，做 diff。唯一允许的差别是多出 `/house`。`dist/feed.xml` 的条目数和链接不变。
2. `pnpm test`、`pnpm lint` 和 `pnpm build` 都在远端机器上跑通。
3. 截图对比：改版前（线上）和改版后（预览），桌面 1440 宽、手机 390 宽，覆盖首页、/posts、一篇文章、/daily、/photos、/projects、/chat、/house、404，屏幕和打印两种。
4. Vercel 预览部署跑完后读回检查：首页、一篇老的 `/zh/...` 文章、`/daily`、`/feed.xml`、`/daily/feed.xml`、一个短链的 301。
5. 彩蛋逐个在预览上触发一遍。

## 留给实现的（实现时的判断）

- 组件怎么拆、CSS 放哪：沿用仓库现在的习惯，UnoCSS 加 `src/styles/*.css`。
- 首页照片里「无关」框的坐标：逐张手写，只给最新 4 张里有人的那几张。
- 顶栏在手机上：只留标识、⌘K、切换按钮，访客编号放进页脚。

## 风险

- 长文的辉光靠 text-shadow，老手机滚动可能掉帧。正文辉光只给一半强度，在预览上用手机实测；不行就在小屏上关掉正文辉光，只留标题。
- 视觉改动大，旧的 prose 和 markdown 样式（antfu 的）要逐个页面看一遍。
