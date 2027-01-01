import { useEffect, useState } from 'react'

export type Prefs = {
  fontSize: 'normal' | 'grande' | 'muy-grande'
  colorMode: 'normal' | 'daltonico'
  appearance: 'normal' | 'glass' | 'skeuo'
}

const KEY = 'dsc_prefs'
const DEFAULT: Prefs = { fontSize: 'normal', colorMode: 'normal', appearance: 'normal' }

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT
    const p = JSON.parse(raw)
    const app = p.appearance === 'glass' ? 'glass' : p.appearance === 'skeuo' ? 'skeuo' : 'normal'
    return {
      fontSize: p.fontSize || 'normal',
      colorMode: p.colorMode || 'normal',
      appearance: app,
    }
  } catch { return DEFAULT }
}

export function applyPrefs(p: Prefs) {
  const root = document.documentElement
  const body = document.body
  if (!body) return

  const scale = p.fontSize === 'muy-grande' ? 1.2 : p.fontSize === 'grande' ? 1.08 : 1
  ;(root.style as any).zoom = scale.toString()
  root.style.fontSize = p.fontSize === 'muy-grande' ? '19px' : p.fontSize === 'grande' ? '17px' : '16px'

  ;(body.style as any).zoom = ''
  body.style.filter = p.colorMode === 'daltonico'
    ? 'hue-rotate(180deg) saturate(1.2) contrast(1.05)'
    : ''

  root.dataset.fontSize = p.fontSize
  root.dataset.colorMode = p.colorMode
  root.dataset.appearance = p.appearance
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs())
  useEffect(() => { applyPrefs(prefs) }, [prefs])
  const update = (next: Partial<Prefs>) => {
    const merged = { ...prefs, ...next }
    setPrefs(merged)
    try { localStorage.setItem(KEY, JSON.stringify(merged)) } catch {}
    applyPrefs(merged)
  }
  return { prefs, update }
}
