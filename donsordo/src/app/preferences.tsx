import { useEffect, useState } from 'react'

export type Prefs = {
  fontSize: 'normal' | 'grande' | 'muy-grande'
  colorMode: 'normal' | 'daltonico'
  appearance: 'normal' | 'glass' | 'contrast'
}

const KEY = 'dsc_prefs'
const DEFAULT: Prefs = { fontSize: 'normal', colorMode: 'normal', appearance: 'normal' }

export function loadPrefs(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT
    const p = JSON.parse(raw)
    return {
      fontSize: p.fontSize || 'normal',
      colorMode: p.colorMode || 'normal',
      appearance: p.appearance || 'normal',
    }
  } catch { return DEFAULT }
}

export function applyPrefs(p: Prefs) {
  const root = document.documentElement
  const body = document.body
  if (!body) return

  // 1. Tamaño: zoom + font-size para que funcione en móvil y escritorio
  const scale = p.fontSize === 'muy-grande' ? 1.25 : p.fontSize === 'grande' ? 1.12 : 1
  ;(root.style as any).zoom = scale.toString()
  ;(body.style as any).zoom = scale.toString()
  root.style.fontSize = p.fontSize === 'muy-grande' ? '20px' : p.fontSize === 'grande' ? '18px' : '16px'

  // 2. Daltónico: filtro de color real
  body.style.filter = p.colorMode === 'daltonico'
    ? 'hue-rotate(180deg) saturate(1.2) contrast(1.05)'
    : ''

  // 3. Apariencia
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
