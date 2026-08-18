/** Main-content extraction for fetched HTML before model-facing Markdown conversion. */

import { Readability } from '@mozilla/readability'
import { JSDOM, VirtualConsole } from 'jsdom'

const NON_CONTENT_SELECTOR = 'script,style,noscript,nav,header,footer,aside,svg'
const MIN_MAIN_TEXT_CHARS = 120

/**
 * Extract documentation or article content while preserving code, tables, lists, and links.
 * @param html Retrieved HTML document.
 * @param url Final document URL used to resolve relative references.
 * @returns Extracted primary HTML, or a cleaned document body fallback.
 */
export function extractMainHtml(html: string, url: string): string {
  const withoutRawNonContent = html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
  const dom = new JSDOM(withoutRawNonContent, { url, virtualConsole: new VirtualConsole() })
  const { document } = dom.window
  document.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((anchor) => {
    const original = anchor.getAttribute('href')
    if (original === null) return
    if (!/^[a-z][a-z\d+.-]*:/i.test(original)) anchor.setAttribute('href', anchor.href)
  })
  document.querySelectorAll<HTMLImageElement>('img[src]').forEach((image) => {
    const original = image.getAttribute('src')
    if (original === null) return
    if (!/^[a-z][a-z\d+.-]*:/i.test(original)) image.setAttribute('src', image.src)
  })
  document.querySelectorAll('script,style,noscript').forEach(element => element.remove())
  const preferred = Array.from(document.querySelectorAll('main,[role="main"]'))
    .find(element => (element.textContent?.trim().length ?? 0) >= MIN_MAIN_TEXT_CHARS)
  if (preferred !== undefined) {
    preferred.querySelectorAll(NON_CONTENT_SELECTOR).forEach(element => element.remove())
    return preferred.innerHTML
  }
  document.querySelectorAll(NON_CONTENT_SELECTOR).forEach(element => element.remove())

  const article = new Readability(document.cloneNode(true) as Document).parse()
  if (article?.content != null && (article.textContent?.trim().length ?? 0) >= MIN_MAIN_TEXT_CHARS) return article.content
  return document.body?.innerHTML ?? html
}
