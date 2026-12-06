// The records as a network: posts carry no tags, so a record's topics are read off its title with the list below,
// and two records are linked when they share one. Within a topic each record links to the next two in time, so a
// long run (the weekly reviews) is a chain, not a knot. Then a short force pass lays it out once; nothing moves after.
// Only the network's own chunk loads this
export interface Rec { path: string, title: string, date: string, no: number }

export const TOPICS: [string, RegExp][] = [
  ['WEEKLY', /周报|weekly review/i],
  ['YEARLY', /年末回顾|岁的自白|yearly/i],
  ['BLOCKCHAIN', /区块链|blockchain|ethereum|solidity|fabric|比特币|跨链|稳定币|cosmos|ipfs|bitxhub|web3|ðapp|dapp|baas|智能合约|共识|cybercurrency|加密/i],
  ['GO', /\bgo\b|golang|govulncheck/i],
  ['BLOG', /博客|blog|hugo|ghost|评论系统|图床|umami|goatcounter|cusdis|remark42/i],
  ['RSS', /rss|follow|folo|信息获取/i],
  ['TOOLS', /工具|终端|yabai|warp|logseq|heptabase|readwise|obsidian|raycast|surge|知识管理/i],
  ['AI', /\bai\b|agent|llm|openclaw|multica|codex|claude|gpt/i],
  ['CLOUD', /docker|云服务|frp|cloudflare|vps|fly\.io|railway|zeabur|digital ocean|部署|onedrive/i],
  ['DATA', /mysql|postgres|database|数据库|clustering|association|top-k|spatial|recommender/i],
  ['COURSE', /\b(?:comp|ecom|icom)\d{4}\b|case study/i],
  ['LIFE', /生活|恋爱|求婚|搬家|成长|焦虑|情感|健康/],
  ['JAPAN', /日本|东京|tokyo|浅草|asakusa|京都|大阪/i],
  ['PHOTO', /摄影|photo/i],
]

export function topicsOf(title: string) {
  return TOPICS.filter(([, re]) => re.test(title)).map(([t]) => t)
}

export interface Node extends Rec { topics: string[], deg: number, x: number, y: number }
export interface Link { a: number, b: number, w: number }

export function network(records: Rec[]) {
  const nodes: Node[] = [...records]
    .sort((p, q) => +new Date(p.date) - +new Date(q.date))
    .map(r => ({
      ...r,
      topics: topicsOf(r.title),
      deg: 0,
      x: 0,
      y: 0,
    }))
  const key = new Map<string, Link>()
  for (const [t] of TOPICS) {
    const ids = nodes.flatMap((n, i) => n.topics.includes(t)
      ? [i]
      : [])
    ids.forEach((a, k) => {
      for (const b of ids.slice(k + 1, k + 3)) {
        const id = `${a}-${b}`
        const l = key.get(id)
        if (l)
          l.w++
        else key.set(id, { a, b, w: 1 })
      }
    })
  }
  const links = [
    ...key.values(),
  ]
  for (const l of links) {
    nodes[l.a].deg++
    nodes[l.b].deg++
  }
  return { nodes, links }
}

/** A short force pass in a unit square, from a fixed spiral, so every visitor sees the same picture */
export function layout({ nodes, links }: { nodes: Node[], links: Link[] }, steps = 240) {
  const n = nodes.length
  const k = Math.sqrt(1 / Math.max(1, n))
  nodes.forEach((p, i) => {
    const a = i * 2.39996
    const r = 0.45 * Math.sqrt((i + 0.5) / n)
    p.x = 0.5 + r * Math.cos(a)
    p.y = 0.5 + r * Math.sin(a)
  })
  const dx = new Float64Array(n)
  const dy = new Float64Array(n)
  for (let s = 0; s < steps; s++) {
    const t = 0.05 * (1 - s / steps) + 0.002
    dx.fill(0)
    dy.fill(0)
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const x = nodes[i].x - nodes[j].x
        const y = nodes[i].y - nodes[j].y
        const d2 = Math.max(1e-6, x * x + y * y)
        const f = k * k / d2
        dx[i] += x * f
        dy[i] += y * f
        dx[j] -= x * f
        dy[j] -= y * f
      }
    }
    for (const l of links) {
      const p = nodes[l.a]
      const q = nodes[l.b]
      const x = p.x - q.x
      const y = p.y - q.y
      const d = Math.sqrt(x * x + y * y) || 1e-6
      const f = d * d / k * (0.6 + 0.4 * l.w) / d
      dx[l.a] -= x * f
      dy[l.a] -= y * f
      dx[l.b] += x * f
      dy[l.b] += y * f
    }
    for (let i = 0; i < n; i++) {
      // a little gravity, so loose records stay in the picture
      dx[i] += (0.5 - nodes[i].x) * 0.6
      dy[i] += (0.5 - nodes[i].y) * 0.6
      const d = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]) || 1
      const m = Math.min(d, t)
      nodes[i].x += dx[i] / d * m
      nodes[i].y += dy[i] / d * m
    }
  }
  // fitted to the square, with a margin
  const xs = nodes.map(p => p.x)
  const ys = nodes.map(p => p.y)
  const [x0, x1, y0, y1] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ]
  const s = 1 / Math.max(x1 - x0, y1 - y0, 1e-6)
  for (const p of nodes) {
    p.x = (p.x - x0) * s + (1 - (x1 - x0) * s) / 2
    p.y = (p.y - y0) * s + (1 - (y1 - y0) * s) / 2
  }
}
