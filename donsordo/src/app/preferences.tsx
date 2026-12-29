import { useEffect, useState } from 'react'

export type Prefs = {
  fontSize: 'normal' | 'grande' | 'muy-grande'
  colorMode: 'normal' | 'daltonico'
}

const KEY = 'dsc_prefs'
const DEFAULT: Prefs = { fontSize: 'normal', colorMode: 'normal' }

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT
    const p = JSON.parse(raw)
    return { fontSize: p.fontSize || 'normal', colorMode: p.colorMode || 'normal' }
  } catch { return DEFAULT }
}

export function applyPrefs(p: Prefs) {
  const html = document.documentElement
  html.dataset.fontSize = p.fontSize
  html.dataset.colorMode = p.colorMode
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs())
  useEffect(() => { applyPrefs(prefs) }, [prefs])
  const update = (next: Partial<Prefs>) => {
    const merged = { ...prefs, ...next }
    setPrefs(merged)
    try { localStorage.setItem(KEY, JSON.stringify(merged)) } catch {}
  }
  return { prefs, update }
}
