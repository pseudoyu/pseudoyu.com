# pseudoyu.com 改版：POI Machine light，一台能玩的机器

整站用 POI 主题站的 Machine light：黑桌面上一扇米色窗口，内容印在纸白上。能按的凸起，能输入的凹下，黄色只给正在焦点上的那一个东西。辉光只在首页那台 CRT 里。每个分区在首页有一个能玩的物件。界面全英文，文章正文保持原文。

- 定稿：Yu 2026-12-05。第 3 轮选「中 · 每个分区一个物件」和「A · 一台带旋钮的 CRT」（「都按你推荐」）。之前的要求仍然有效：保留「它的视角」和全部彩蛋；heyanpo 用站内户型图，新标签进入完整 3D 站。
- 换掉的：第 2 轮的方向 A「会话」（整站藏青辉光屏）。Yu 的原话：「整站还是纸白吧 总之你看我们 poi 主题站」「有个地方可以放个那样的辉光终端做一些效果和交互」「整体要协调 交互感强 有意思」「还是英语的吧 各种菜单这些」。
- 画板：`.artideck/artifacts/artboard/machine-blog/`（本地，不进 git），第 3 轮的 `pages/r3/mid.html` 和 `crt.html` 是本文的视觉依据，样式在 `pages/r3/r3.css`，行为在 `pages/r3/r3.js`。
- 设计系统：`~/Developer/pseudoyu/poi-theme`（poi.pseudoyu.com）的 `DESIGN.md`、`themes/css/tokens.css`、`themes/css/poi.css`。

## 2026-12-06 第 7 轮的更新（和下文、下一节冲突时以这里为准）

- **POI 是第一性**：每个样式、动效、数字都要对应剧里的一个概念和一份真实数据，没有无意义的随机。规则表在第 7 轮的审查里定下：黄色 = 知道 Machine 存在的人（ADMIN 和 assets），只以框或标签出现，加上焦点；白/墨框 = 被看着的人；红 = 威胁；没有绿色。日期 `2026-12-06`（年份已在标题里时才写 `12-06`），时间 `20:14 JST`，概率用百分比，计数补零 `06/45`，Machine 的日期是 `DAY n`（R-001 起算）。Machine 只叫 Yu ADMIN，不叫 subject。
- **访客等级**：IRRELEVANT → PERSON OF INTEREST → ASSET → ANALOG INTERFACE。剧里 RELEVANT 是威胁，只留给威胁。
- **About 并进首页**：`/about`、`/zh/about` 301 到 `/#whoami`；whoami 下面是 GitHub 年度卡（Pattern of life，无 token，数据按 UTC 计天）。
- **声音**：只放文件，不做合成。剧里那几种是我们照着重做的，机器房那些是 CC0 采集的，来源写在 `public/assets/show/SOURCES.md`。不放剧的配乐，BGM 另做。
- **背景**：天空渐变和剪影去掉，换成 OpenStreetMap 的浅草俯瞰监控地图（39 个公共摄像头、经纬网、地名、角落读数），ODbL 署名在页脚。夜间窗口是黑底线框。状态栏时钟永远是真实东京时间，固定的看法显示 `REPLAY hh:mm`；看法切换统一叫 LIVE / DAY / NIGHT。
- **Number**：访客号 `NNN-HH-MMDD` = 第一次到达的记录号、东京小时、月日；经书本密码在文章里取三个词作代号。公用电话和桌上电话的 4 号线用同一份书本密码，接起得 24 小时 God Mode（也是手机上按住 G 的替代）。
- **记忆**：每晚东京零点清空，黑屏 1.618 秒后重建；/daily 每天是一段打印备份，桌上打印机每天打一次当天的计数，撕下来存进访客档案。
- **Samaritan** 10 秒。⌘K / Ctrl+K 在每一页都打开搜索。
- **设备**：加上 iPhone Duo（展开约 626x890、折叠约 466x678，按 3 倍屏推算）和开着页面折叠/展开。
- **预算**：首屏脚本第 6 轮是 108.5 KB gzip（按 index.html 引用的脚本算），第 7 轮 115.6 KB，多出的主要是并进来的 whoami。Yu 定了 whoami 留在首屏（预渲染里要有 #whoami），预算放宽到约 116 KB，之后再优化。

## 2026-12-06 实现后的更新（和下文冲突时以这里为准）

Yu 12-05 到 12-06 陆续加的要求，以及 4 轮「改、独立复核打分、再改」之后定下来的样子。

- **剧集致敬**：剧里的名字（the Machine、Samaritan、Admin、asset、relevance、Bear 等）、一句以内的台词和它的决策方式可以用，界面尽量还原剧里 Machine 的 HUD 语言（四角框、标签、监控画面叠层、编号）。剧里的原始素材（截图、片段、音频、标志）不进仓库：`src/logics/show-manifest.json` 是留给它们的位置，空着时页脚不出现素材致谢。
- **隐私**：永远不出现当前在职的公司和职位，工作经历只写到上一份；位置只到城市（Asakusa, Tokyo）。屏蔽词放在 Vercel 环境变量 `MACHINE_BLOCK`，不进仓库。Yu 的实时状态可以出现：在跑的 agent 数量和种类、在听的歌、设备在线，来自 heyanpo.com，晚 5 分钟，只给数量不给内容。
- **外观**：窗口四周是浅草的天空，跟东京时间走（日出、黄昏、夜里），状态栏和书桌上的天空条可以手动切 LIVE / DAY / NIGHT，替代原来的 Paper / Screen。字体有按字宽对齐的本地替身，换字体不挪动任何东西。
- **导航和合并**：状态栏 5 项 Blog · Daily · Photos · Projects · About。`/podcasts` 并进 `/talks`，`/sponsors-list` 并进 `/friends#backers`，都是 301。文章 URL 一个没变，新增路由仍然只有 `/house`。
- **首页**：读数句是「pseudoyu, in Asakusa, Tokyo, is shipping ~~boring~~ projects.」，划掉的词是它自我纠正；实时状态到了以后加入「running ~~one~~ 6 agents」「keeping ~~a few~~ 111 songs」这类句子。旁边是城市轨迹 SUQ → HGH → HKG → BJS → TYO。
- **CRT**：放大的整机（1440 宽时玻璃约 640px），YEAR、TOPIC 两个旋钮，频道 1 TERM、2 DAILY、3 CAMS、4 ASSETS，SIMULATE、FULL、PWR。用大白话提问，回答分几层：
  1. 本地意图（命令、跳转、频道）立刻回；
  2. LOCATE：问到一个对象（比如「捏捏在哪」），从本地实体索引找出它出现过的照片、次数、第一次和最后一次，配监控框；
  3. 服务端 Gemini（flash 为主，「为什么、比较、变化」这类深问题自动用 Gemini 4 Neon，`simulate` / `深度` 用 Neon 的高思考档），引用记录 `[R-n]` 和照片 `[IMG id]`，超时退回下一层；
  4. AI 不可用时用本地检索：整词匹配、按覆盖率排序，匹配不够就回 NO MATCH。
     启动时的三条推荐问题用预存的回答，不调模型。问工作和雇主只拒绝一次。Machine 称 Yu 为 ADMIN，不用 he / she。
- **记忆索引**：全部文章和图片做了 embedding（gemini-embedding-2，256 维 int8）加 BM25（中文按字对），RRF 融合；图片有模型写的说明和人物框。索引只在服务端（`api/_data/index/`），构建时检查它没有漏进前端。
- **服务端问答**：`/api/ask`，key 只在 Vercel 环境变量里。每个 IP 10 分钟 8 次、全站每天 600 次，同一个问题 10 分钟内走缓存，日志只记数量。
- **书桌**：three.js 场景，7 个物件（电话、记录磁带、户型图、小主机、小票机、照片、台灯），静止时不画帧。WebGL 不可用时退回 DOM 版的物件。
- **监视区**：Admin 在不在、屏幕开没开、Assets（agent 数量和种类）、三台机器在线、在听的歌和歌单、浅草的天气和节气。
- **探索**：42 个异常（彩蛋），每个都记进访客档案，页脚有计数。
- **黄色的例外**：剧里 Machine 用黄框标 Admin 和 assets，所以监视区和 /house 户型图上的 ADMIN 框、M 视角的 CLASS ADMIN、CRT 4 频道的 ASSET 标签、/photos M 视角里的 ASSET 框（捏捏和 Yu 身边的人）静止时也是黄的。只有这几个身份框例外，其余仍然只在焦点上用黄。
- **底线**：首页和文章页 CLS 为 0；文字不小于 10px；触屏点击区域 44px；首页首屏脚本不超过 107 KB gzip。

## 为什么

原站是 antfu.me 的 fork，看不出是谁的站。Yu 的面板、portfolio、poi-theme 已经是一套 POI 语言，博客要说同一种话。整站藏青辉光读长文太累，也和 poi 主题站不协调；纸白读起来舒服，辉光收进一台 CRT 里反而更有意思。

## 目标

1. 每一页都是同一扇 POI 窗口：黑色状态栏、黑色标题栏、纸白内容区、窗口底部状态格。
2. 读文章比现在舒服，至少不更差：正文 16px，行高 30px，一栏 704px，右边一列目录。
3. 首页一眼看清 Yu 在做什么、最近写了什么，并且每个分区都能玩一下再点进去。
4. 彩蛋都在：每一个都有触发方式和退出方式，读文章碰不到。

## 不做的（non-goals）

- 不改任何 URL，不改 RSS、短链、重定向，不改 `/daily` 的 API。唯一新增的路由是 `/house`。
- 不删模块：Blog、Notes、Talks、Podcasts、Daily、Projects、Media、Photos（← → 预览）、Friends、Sponsors、Chat、About、RSS、English only、Remark42 评论、明暗切换都留着。
- 不嵌 heyanpo 的 iframe（heyanpo 故意禁了嵌入）。
- 首页不做成能拖动的桌面（第 3 轮的「重」）。

## 绝对不要（anti-goals）

- 不放剧照、片段、音频、标志和剧里的字体（剧名、角色名和一句以内的台词可以用，见上面的更新）；新写的文案不冒充剧里原话。
- 访客编号和阅读记录不上传，只存在浏览器 localStorage。
- 红色只给威胁：Samaritan 和 CRT 监控频道的 REC。
- 动效不挡阅读：「减少动效」时全部关掉。
- 文章正文里没有辉光和扫描线。

## 视觉方向

- **产品**：一个人的博客和档案，六年 200 多篇记录。来的人多半是读一篇文章，少数逛一圈。
- **性格**：安静、在看着、手感好、有点幽默。
- **世界**：POI Machine light，一台米色的老机器和它桌上的东西：小票机、公用电话、蓝图、冲洗的照片、磁带、访客证。
- **重点时刻**：首页的读数句和 CRT、首页的物件架、文章页。
- **签名**：`>#` 黑色提示符块，和跟着指针走的黄色四角框。

### Token

直接用 poi-theme 的 token（`src/styles/poi.css` 从 `themes/css/tokens.css` 复制，选择器换成本站的 `html.dark` 和 `html.sam`）。

|                             | Paper（浅，默认）                 | Screen（深）                      |
| --------------------------- | --------------------------------- | --------------------------------- |
| 桌面 `--desk`               | `#050505`                         | `#050505`                         |
| 窗口 `--color-bg`           | `#d4ccb8`                         | `#0b0b0b`                         |
| 纸 `--color-surface`        | `#f7f3e8`                         | `#111110`                         |
| 字 text / secondary / muted | `#1d1b17` / `#3f3a31` / `#5a5447` | `#e2e2df` / `#c9c9c6` / `#8b8b88` |
| 边 hi / lo / k              | `#f6f1e4` / `#8c8471` / `#3b362d` | `#3c3c3a` / `#000` / `#6e6e6b`    |
| 焦点 `--color-sel`          | `#f2e02a`                         | `#f2e02a`                         |
| 标题栏                      | `#0e0e0d` 底，黄字                | 同左                              |

- 三条规则（poi-theme DESIGN.md）：黄色只给焦点上的那一个东西，配四角框；红色只给威胁；方角、1px 边，凸起是能按，凹下是能输入。
- 字体：IBM Plex Sans 和 IBM Plex Mono；中文走系统字体。Mono 用在日期、数量、路径、命令和标签上。
- 动效 120ms 为主，物件自己的动作（撕纸、拿听筒、关机）另算。
- 辉光：只在 CRT 玻璃里，照 poi-theme 的 glow.glsl 做 text-shadow，加扫描线、暗角和反光。

## 结构

### 状态栏（每页都有，28px，黑底）

从左到右：标识 `▣ PSEUDOYU`（黄，回首页）；分区 Blog、Daily、Photos、Projects、About；通知格（线路 4 在响、记忆清除、Samaritan 之后那句）；文章页的 `READ 42%`；`VISITOR 4471 · IRRELEVANT`；`⌘K >#`；`Paper / Screen` 切换（背后仍是 `isDark`）。窄于 1100px 时分区收起，只留标识、⌘K 和切换；手机上的分区入口是首页的 `ls` 按钮行和 `>#` 按钮打开的命令面板。

### 窗口

状态栏下面一扇窗口：黑色标题栏写 `pseudoyu.com — <路径>`，右边写记录数；里面是凹下去的纸；底部一排状态格：`Ready`、记录数、访客、时钟。手机上窗口贴边。

### 首页 `/`

1. **读数句**：「pseudoyu, in Asakusa, Tokyo, is shipping ~~boring~~ projects.」（不写在职的事和公司所在城市）下划线的词点一下换下一个事实，悬停显示来源。下面是读数行：最近一条 Daily 和最近一篇文章，再下面一行快捷键提示。
2. **CRT**（右边）：米色外壳、深色边框、弧面藏青玻璃。
   - 亮度旋钮和行同步旋钮：拖、滚轮或方向键。行同步拧偏了画面会滚。
   - 4 个频道：1 终端；2 截获的 Daily（从 `/api/daily` 取）；3 房间监控（heyanpo 的画面，灰度加藏青，框出亮着的工作间，「ADMIN: NOT DETECTED」）；4 雪花屏，雪花里闪那句台词。
   - 消磁键：画面抖一下。电源键：关机缩成一条线再成一个点，开机重新自检。
   - 终端命令：`help` `ls` `cd <分区>` `whoami` `cat <词>` `random` `daily` `cam` `date` `clear` `god` `samaritan` `can you hear me?` `sudo` `exit`，Tab 补全，↑↓ 历史。`cat` 和 `random` 选中后回车打开。
3. **物件架** `>#  ls`：每个物件下面一块铭牌，点铭牌进分区。
   - Daily：小票机，FEED 多打一条，TEAR 撕下来重新打。内容来自 `/api/daily`。
   - Chat：公用电话，拿起听筒出现两条线（Cal.com 两种预约）；按键能拨号，拨自己的访客号和 110/911 有回应。
   - House：蓝图，点房间开关灯，下面写现在是白天还是夜里、哪些灯亮着。
   - Photos：三张冲洗出来的照片，慢慢显影；点一张放到最下面，重新显影。
4. **最近的文章**：凹下的表格，编号、日期、标题、时长，指着的那行变黄。
5. **Talks 磁带架**：每盘磁带是一次分享，点一盘放进播放机，卷轴转，VU 表跳；再点标题去 /talks。
6. **whoami**：原首页的自我介绍、Find me on 和赞助按钮，原样保留。
7. **页脚**：访客证（读完一篇打一个孔，三个孔变黄、变成 RELEVANT），About、Friends、Sponsors、Podcasts、RSS、GitHub，一句台词，版权。

### 文章页

- 标题上方一行 `>#  cat posts/<slug>.md`。标题 32px，下面一行 mono：日期、时长、评论数。
- 正文 704px 一栏。h2 前面加灰色 `## `；引用块左边一条 2px 深色线；行内代码是凹下的小格；代码块是凹下的面板。
- 目录 sticky 在正文右边，当前小节左边一条黄线，下面十格进度和「N min left」。
- 文末：`>#  next` 上一篇和下一篇，Remark42 评论（原样），`cd ..`。
- 评论区进入视口算读完一篇，记进 localStorage，访证打一个孔。

### 列表页 `/posts`、`/notes`、`/talks`、`/podcasts`

- 标题 `>#  ls -t posts/`，右边一句说明。SubNav 是一排 POI 分段按钮，带数量；English only 是一个勾选框。
- 按年分组：年份 mono 32px，旁边篇数，最右边十二根月柱。
- 每行：R-NNN、月-日、标题（EN 标记，读过的后面一个小方点）、时长。指着的那行变黄。

### 其他模块页

Daily、Projects、Media、Photos、Friends、Sponsors、Chat、About 的逻辑不变：换 token；页首一行英文提示符（`tail -f daily`、`ls projects/` 等）；ArtPlum 和 ArtDots 不再渲染（文件留着）。`/chat` 页首放那台公用电话。

### `/house`（新增）

左边是蓝图版户型图，房间能点：点了亮灯，右边显示英文房名、面积和类型。右边是 heyanpo 的介绍、「Walk in ↗」按钮（新标签打开 https://heyanpo.com）、一张预览图。

## 它的视角（M）

按 M（焦点不在输入框里时），或点首页右上的折角：照片变灰度监控画面；每个链接套淡色框；状态栏标识变成「ITS VIEW · WATCHING PSEUDOYU」；首页多一排现算的分析（记录总数、第一次出现、最长沉默、距上一篇周报）；头像套黄框「ADMIN」，照片页的猫是黄框「ASSET · CAT」，首页照片里的人是白框「IRRELEVANT」。刷新后回到普通视角。

## 彩蛋（全部做）

| 触发                     | 效果                                                                                                                                | 退出                        |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| ⌘K / Ctrl K / 状态栏按钮 | ⌘K：首页上 CRT 在屏幕里就把键盘交给它，否则打开命令面板。状态栏 `>#` 按钮总是打开命令面板（POI 窗口样式，搜文章和页面，也能输命令） | Esc                         |
| `can you hear me?`       | 在 CRT 里一行行打出；从命令面板触发时全屏黑底白字                                                                                   | Esc 或点一下                |
| `random`                 | 模拟条闪动「RUNNING SIMULATIONS 833,333」，留下一篇，写出概率，回车打开                                                             | —                           |
| `god`，或按住 G          | 每个链接标出去哪                                                                                                                    | 松开 G；命令触发的 2.6 秒后 |
| `samaritan`              | 10 秒换成 poi-theme 的 Samaritan 配色，标识变 SAMARITAN；之后「RESTORED. THOSE TEN SECONDS WERE NOT ME.」                           | 自动                        |
| 无操作 90 秒             | 状态栏「LINE 4 · RINGING」，点了去 /chat                                                                                            | 点击或继续操作              |
| 页面开着跨过东京 00:00   | 「MEMORY WIPE」，换访客编号，然后「I DON'T REMEMBER YOU. I KEPT THE N RECORDS YOU READ.」                                           | 自动，8 秒                  |
| 404                      | 路径算成号码 `088-17-6284`，框「IRRELEVANT」，保留 Nice to meet you tho!，列最近几篇                                                | —                           |
| devtools                 | 控制台一行 `>#` 招呼，`machine.help()`                                                                                              | —                           |
| 访客证                   | 读完一篇打一个孔，三个孔变 RELEVANT，CRT 报一句                                                                                     | —                           |

## 动效

- 跟随框：黄色四角框 140ms 滑到指针或 Tab 停的那个东西上。
- CRT：轻微闪烁、开关机、消磁、滚动；文字逐字打出。
- 物件：撕纸、拿听筒、电话铃抖、照片显影、卷轴转、访客证晃。
- 进入它的视角：一道扫描线从上扫到下。
- 「减少动效」时以上全关或直接到终态。

## antfu 上游更新（同一分支，单独的提交）

基线：上游 0be14a9，已在我们的 39e6ceb 同步。按顺序：

1. vite-ssg 28.3 升到 29，@unhead/vue 一起升到 3.5.5，同一个提交。
2. RSS 里去掉 ANSI 转义符（上游 0c465b3）。
3. 其余依赖升级：vite 8.4、vue-router 5.6、markdown-exit 2、markdown-it-anchor 10、unplugin-icons 24、@vueuse/core 15、feed 6、sharp 0.35、simple-git 4。
4. @antfu/eslint-config 10，单独一个提交。
5. pnpm 12，放最后，先确认 Vercel 支持。不支持就不升，并说明原因。

不拿：depth parallax 那组提交（1605d4c、312ec0c、44a8323、265dfad）、antfu 的个人脚本，以及我们改过的文件。

## 怎么验收

1. **URL 不变**：改版前后的 build 产物里各列一遍 html 路由，做 diff。唯一允许的差别是多出 `/house`。`dist/feed.xml` 的条目数和链接不变。
2. `pnpm test`、`pnpm lint` 和 `pnpm build` 都在远端机器上跑通。
3. 截图对比：改版前（线上）和改版后（预览），桌面 1440 宽、手机 390 宽，覆盖首页、/posts、一篇文章、/daily、/photos、/projects、/chat、/house、404，Paper 和 Screen 两种。
4. Vercel 预览部署跑完后读回：首页、一篇老的 `/zh/...` 文章、`/daily`、`/feed.xml`、`/daily/feed.xml`、一个短链的 301。
5. 彩蛋和物件逐个在预览上点一遍。

## 留给实现的

- 组件怎么拆、CSS 放哪：沿用仓库习惯，UnoCSS 加 `src/styles/*.css`。
- 首页照片里「IRRELEVANT」框的坐标：逐张手写。
- 手机上物件架两列，CRT 在读数句下面，高度变矮。

## 风险

- 物件和 CRT 的动画多，老手机可能掉帧：画面外的动画（雪花屏、卷轴）停掉，减少动效时全关。
- 视觉改动大，旧的 prose 和 markdown 样式（antfu 的）要逐个页面看一遍。
