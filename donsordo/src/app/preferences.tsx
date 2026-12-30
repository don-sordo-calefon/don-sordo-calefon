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
  const root = document.documentElement
  const body = document.body
  if (!body) return
  // Tamaño: escala TODO el layout (px incluidos)
  const scale = p.fontSize === 'muy-grande' ? 1.25 : p.fontSize === 'grande' ? 1.12 : 1
  ;(root.style as any).zoom = scale.toString()
  // Daltónico: filtro global real
  body.style.filter = p.colorMode === 'daltonico' ? 'hue-rotate(180deg) saturate(1.2) contrast(1.05)' : ''
  root.dataset.fontSize = p.fontSize
  root.dataset.colorMode = p.colorMode
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(() => loadPrefs())
  useEffect(() => { applyPrefs(prefs) }, [prefs])
  const update = (next: Partial<Prefs>) => {
    const merged = { ...prefs, ...next }
    setPrefs(merged)
    try { localStorage.setItem(KEY, JSON.stringify(merged)) } catch {}
    applyPrefs(merged) // aplica al instante
  }
  return { prefs, update }
}
