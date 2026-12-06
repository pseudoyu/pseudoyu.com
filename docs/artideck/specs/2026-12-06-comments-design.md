# 评论换成站内 Machine 界面 + Daily 评论旁注

Remark42 后端不动，前端换成站内 Vue 组件（Machine 风格，日夜两套），iframe 退场；comments 子域加一个 nginx，只把 XSRF 令牌交给 www。Daily 条目旁边显示 Telegram 讨论组的评论，服务端匿名化成 POI 编号。

- Design: `.artideck/artifacts/document/comments-own-system/doc.xml`
- Read: `node <adeck>/skills/artifacts/app/adeck.cjs get --artifact document/comments-own-system --detail`
- Approved: 2026-12-06（Yu「都批准 开始做吧」，四个问题都按推荐：Daily 源用公开 embed 抓取、照片只显示标签、assets 名单为空、批准）
