// Which comments a post shows: the site's own (machine) or Remark42's embed. The embed stays the default until Yu has
// tried the new one live; `?comments=machine` switches a browser over and `?comments=remark42` back, and the choice is
// kept so every later page follows it (docs/artideck/specs/2026-12-06-comments-design.md, 切换和回滚)

export type CommentsUi = 'machine' | 'remark42'
export const DEFAULT_UI: CommentsUi = 'remark42'
const KEY = 'comments-ui'
const known = (value: unknown): value is CommentsUi => value === 'machine' || value === 'remark42'

/** The query wins and is remembered; otherwise what was remembered; otherwise the default */
export function pickUi(query: unknown, stored: string | null): { ui: CommentsUi, remember: CommentsUi | null } {
  if (known(query))
    return { ui: query, remember: query }
  return {
    ui: known(stored)
      ? stored
      : DEFAULT_UI,
    remember: null,
  }
}

/** In the browser: this page's choice, kept for the next ones */
export function readUi(query: unknown): CommentsUi {
  let stored: string | null = null
  try {
    stored = localStorage.getItem(KEY)
  }
  catch {}
  const { ui, remember } = pickUi(query, stored)
  if (remember) {
    try {
      localStorage.setItem(KEY, remember)
    }
    catch {}
  }
  return ui
}
