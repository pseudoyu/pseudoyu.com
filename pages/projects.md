---
title: Projects - pseudoyu
display: Projects
subtitle: Projects that I created or maintain.
description: Projects pseudoyu created or maintains, RSSHub and Web3Insight among them.
projects:
  Current Focus:
    - name: 'Web3Insight'
      link: 'https://github.com/web3insight-ai/web3insight'
      desc: 'A comprehensive metric system for Web3'
    - name: 'RSSHub'
      link: 'https://github.com/DIYgod/RSSHub'
      desc: 'Everything is RSSible'
  Web3Insight:
    - name: 'Web3Insight Landing Page'
      link: 'https://web3insight.ai/'
      desc: 'Web3Insight landing page'
    - name: 'Web3Insight Dashboard'
      link: 'https://dash.web3insight.ai/'
      desc: 'Web3Insight data metrics dashboard'
    - name: 'Web3Insight Dev Card'
      link: 'https://card.web3insight.ai/'
      desc: 'Web3Insight Dev Card'
  Design:
    - name: 'Heyanpo'
      link: 'https://heyanpo.pseudoyu.com/'
      desc: 'My home, to walk around in 3D and pixel 2D'
    - name: 'In the Mood for Love'
      link: 'https://www.yuloveboyi.com'
      desc: 'An online exhibition for Boyi & Yu'
    - name: 'The Dome'
      link: 'https://www.thedomestory.com/'
      desc: 'An online fantasy novel reading website'
  Websites:
    - name: 'Tingtanmei'
      link: 'https://www.tingtanmei.com/'
      desc: 'The official website of Tingtanmei'
    - name: 'YISH EDU'
      link: 'https://yishedu.com/'
      desc: 'the official website of YISH EDU'
    - name: 'FAOA'
      link: 'https://faoaglobal.org/'
      desc: 'The official website of FAOA Global'
    - name: 'Flashydeal'
      link: 'https://flashydeal.com/'
      desc: 'Daily Deals, Coupon and more discounts'
  Applications:
    - name: 'Wan - The Final Sea'
      link: 'https://apps.apple.com/cn/app/thewan/id6670795669'
      desc: 'A personal digital footprint aggregation tool that helps you easily and automatically collect valuable content (iOS only)'
    - name: 'EpubKit'
      link: 'https://epubkit.app/'
      desc: 'The best tool to convert web to ebook'
  RSS3:
    - name: 'RSS3 Network'
      link: 'https://rss3.io/'
      desc: 'Smart contracts for the RSS3 Network'
    - name: 'Crossbell'
      link: 'https://crossbell.io/'
      desc: 'The protocol for an ownership platform'
    - name: 'RSS3 Node'
      link: 'https://github.com/RSS3-Network/Node'
      desc: 'The RSS3 Node, an RSS3 Data Sublayer (DSL) component'
    - name: 'Folo'
      link: 'https://github.com/RSSNext/Folo'
      desc: 'Follow everything in one place'
    - name: 'OpenAgent'
      link: 'https://github.com/webisopen/OpenAgent'
      desc: 'The Web3 AI Agent Solution'
  OpenBuild:
    - name: 'OpenBuild SkillHub'
      link: 'https://openbuild.xyz/shilling'
      desc: 'Smart contracts for the OpenBuild SkillHub'
  Productivity:
    - name: 'POI Theme'
      link: 'https://poi.pseudoyu.com/'
      desc: 'One theme for the whole computer: two looks, 27 ports, an installer and an MCP server'
    - name: 'Yu Tools'
      link: 'https://github.com/pseudoyu/yu-tools'
      desc: 'A collection of tools for productivity'
    - name: 'dotfiles'
      link: 'https://github.com/pseudoyu/dotfiles'
      desc: 'My macOS and Linux setup'
  Books:
    - name: 'Blockchain Guide'
      link: 'https://guide.pseudoyu.com'
      desc: 'Blockchain/Web3 fundamentals'

cmd: 'ls projects/'
cmdNote: 'built'
---

<!-- @layout-full-width -->
<ListProjects :projects="frontmatter.projects" />
