/** The pages with line 4's phone on them: home's desk and the payphone */
export const PHONE_PAGES = ['/', '/chat']

/** The page a route is, without a trailing slash */
export const pageOf = (path: string) => path.replace(/(.)\/$/, '$1')

/**
 * Whether line 4 may ring by itself now: on a page with the phone, once the visitor has clicked or typed on that page,
 * the tab in front, and they've gone quiet (Yu 12-07)
 */
export function mayRing(path: string, touched: ReadonlySet<string>, shown: boolean, idle: boolean) {
  const page = pageOf(path)
  return idle && shown && PHONE_PAGES.includes(page) && touched.has(page)
}
