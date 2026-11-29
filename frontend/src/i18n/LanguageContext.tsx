import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import 'dayjs/locale/en'
import { en, enPatterns } from './dictionary'
import { enExtra, enPatternsExtra } from './dictionary-extra'
import { enMore } from './dictionary-more'

export type Language = 'zh' | 'en'

const STORAGE_KEY = 'talenthub_lang'

interface LanguageContextValue {
  language: Language
  setLanguage: (language: Language) => void
  toggleLanguage: () => void
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

const textOriginals = new WeakMap<Text, string>()
const textLastTranslated = new WeakMap<Text, string>()
const attrOriginals = new WeakMap<Element, Map<string, string>>()
const translatedAttrs = new WeakSet<Element>()

function translateText(text: string): string {
  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/)
  if (!match) return text
  const [, leading, body, trailing] = match
  const hasCjk = /[\u4e00-\u9fff]/.test(body)
  const punctuationOnly = /^[，。：；！？]/.test(body)
  if (!body || (!hasCjk && !punctuationOnly)) return text
  const exact = en[body] ?? enExtra[body] ?? enMore[body]
  if (exact !== undefined) return leading + exact + trailing
  for (const [pattern, replacement] of [...enPatterns, ...enPatternsExtra]) {
    const result = body.replace(pattern, replacement as never)
    if (result !== body) return leading + result + trailing
  }
  return text
}

function shouldSkip(node: Node): boolean {
  const parent = node.parentElement
  if (!parent) return true
  if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA'].includes(parent.tagName)) return true
  return Boolean(parent.closest('[data-i18n-skip]'))
}

function translateNode(node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node as Text
    if (shouldSkip(text)) return
    const current = text.nodeValue ?? ''
    if (!/[\u4e00-\u9fff]/.test(current) && !/^[，。：；！？]/.test(current)) return
    const last = textLastTranslated.get(text)
    if (!textOriginals.has(text) || (last && current !== last)) textOriginals.set(text, current)
    const translated = translateText(current)
    if (translated !== current) {
      textLastTranslated.set(text, translated)
      text.nodeValue = translated
    }
    return
  }
  if (!(node instanceof Element)) return
  for (const attr of ['placeholder', 'title', 'aria-label']) {
    const value = node.getAttribute(attr)
    if (!value || !/[\u4e00-\u9fff]/.test(value)) continue
    let originals = attrOriginals.get(node)
    if (!originals) {
      originals = new Map()
      attrOriginals.set(node, originals)
    }
    if (!originals.has(attr)) originals.set(attr, value)
    const translated = translateText(value)
    if (translated !== value) {
      node.setAttribute(attr, translated)
      translatedAttrs.add(node)
    }
  }
}

function walk(root: Node): void {
  translateNode(root)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  let node: Node | null
  while ((node = walker.nextNode())) translateNode(node)
}

function restore(root: Node): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  let node: Node | null = root
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node as Text
      const original = textOriginals.get(text)
      if (original !== undefined) {
        text.nodeValue = original
        textOriginals.delete(text)
        textLastTranslated.delete(text)
      }
    } else if (node instanceof Element) {
      const el = node
      const originals = attrOriginals.get(el)
      if (originals) {
        originals.forEach((value, attr) => el.setAttribute(attr, value))
        attrOriginals.delete(el)
      }
    }
    node = walker.nextNode()
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const stored = localStorage.getItem(STORAGE_KEY)
    const initial: Language = stored === 'en' ? 'en' : 'zh'
    dayjs.locale(initial === 'en' ? 'en' : 'zh-cn')
    return initial
  })

  const setLanguage = useCallback((next: Language) => {
    dayjs.locale(next === 'en' ? 'en' : 'zh-cn')
    localStorage.setItem(STORAGE_KEY, next)
    setLanguageState(next)
  }, [])

  const toggleLanguage = useCallback(() => {
    setLanguage(language === 'zh' ? 'en' : 'zh')
  }, [language, setLanguage])

  useEffect(() => {
    document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en'
    if (language === 'zh') {
      restore(document.body)
      restore(document.head)
      return
    }
    walk(document.body)
    walk(document.head)
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'characterData') translateNode(mutation.target)
        else if (mutation.type === 'attributes') {
          const target = mutation.target as Element
          if (target.nodeType === Node.ELEMENT_NODE) translateNode(target)
        } else {
          mutation.addedNodes.forEach((node) => walk(node))
        }
      }
    })
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['placeholder', 'title', 'aria-label'],
    })
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    })
    return () => observer.disconnect()
  }, [language])

  const value = useMemo(
    () => ({ language, setLanguage, toggleLanguage }),
    [language, setLanguage, toggleLanguage],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageContextValue {
  const value = useContext(LanguageContext)
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider')
  return value
}
