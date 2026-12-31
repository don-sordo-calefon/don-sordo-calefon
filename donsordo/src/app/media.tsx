import { useCallback, useEffect, useRef, useState } from 'react'
import { obtener } from './db'
import { authenticatedFetch } from './supabase'
import type { VideoRec } from './types'

export type FaseGrabacion = 'inicial' | 'abriendo' | 'preparado' | 'grabando' | 'listo' | 'error'
export type CamaraTipo = 'environment' | 'user'

function elegirMime() {
  if (typeof MediaRecorder === 'undefined') return ''
  const opciones = [
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ]
  return opciones.find((m) => MediaRecorder.isTypeSupported(m)) ?? ''
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function useGrabadora() {
  const [fase, setFase] = useState<FaseGrabacion>('inicial')
  const [error, setError] = useState('')
  const [seg, setSeg] = useState(0)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [mime, setMime] = useState('video/webm')
  const [camara, setCamara] = useState<CamaraTipo>('environment')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recRef = useRef<MediaRecorder | null>(null)
  const inicioRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const camaraRef = useRef<CamaraTipo>('environment')
  const cambiandoRef = useRef(false)

  const soltarCamara = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    if (timerRef.current) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const buscarDispositivo = useCallback(async (tipo: CamaraTipo): Promise<string | null> => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const camaras = devices.filter((d) => d.kind === 'videoinput')
      if (camaras.length === 0) return null
      const etiquetaBuscada = tipo === 'user'
        ? ['front', 'user', 'selfie', 'frontal']
        : ['back', 'rear', 'environment', 'trasera']
      const porEtiqueta = camaras.find((c) => {
        const label = (c.label || '').toLowerCase()
        return etiquetaBuscada.some((e) => label.includes(e))
      })
      if (porEtiqueta?.deviceId) return porEtiqueta.deviceId
      if (tipo === 'environment') return camaras[camaras.length - 1]?.deviceId || null
      return camaras[0]?.deviceId || null
    } catch { return null }
  }, [])

  const abrirCamara = useCallback(async (tipoCamara: CamaraTipo) => {
    setError('')
    setBlob(null)
    setSeg(0)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setFase('error')
      setError('Tu navegador no permite grabar video. Puedes elegir un video guardado.')
      return
    }
    setFase('abriendo')
    try {
      let stream: MediaStream
      const deviceId = await buscarDispositivo(tipoCamara)
      if (deviceId) {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      } else {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: tipoCamara }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
      }
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play().catch(() => {})
      }
      // Queda en PREPARADO, no graba todavía
      setFase('preparado')
    } catch (e) {
      soltarCamara()
      setFase('error')
      const motivo = e instanceof DOMException && e.name === 'NotAllowedError'
      setError(motivo ? 'No nos diste permiso para usar la cámara.' : 'No pudimos abrir la cámara. Revisa permisos.')
    }
  }, [buscarDispositivo, soltarCamara])

  const iniciar = useCallback(async () => {
    await abrirCamara(camaraRef.current)
  }, [abrirCamara])

  const empezarGrabacion = useCallback(() => {
    const stream = streamRef.current
    if (!stream) return
    try {
      const tipo = elegirMime()
      const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined)
      chunksRef.current = []
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      rec.onstop = () => {
        const salida = new Blob(chunksRef.current, { type: rec.mimeType || 'video/webm' })
        setMime(rec.mimeType || 'video/webm')
        setBlob(salida)
        setSeg(Math.floor((Date.now() - inicioRef.current) / 1000))
        setFase('listo')
        soltarCamara()
      }
      recRef.current = rec
      inicioRef.current = Date.now()
      rec.start(250)
      setSeg(0)
      setFase('grabando')
      if (timerRef.current) window.clearInterval(timerRef.current)
      timerRef.current = window.setInterval(() => {
        const s = Math.floor((Date.now() - inicioRef.current) / 1000)
        setSeg(s)
      }, 200)
    } catch {
      setError('No se pudo iniciar la grabación.')
      setFase('preparado')
    }
  }, [soltarCamara])

  const detener = useCallback(() => {
    const rec = recRef.current
    if (!rec) return
    if (rec.state === 'recording') {
      try { rec.stop() } catch {}
    }
  }, [])

  const cambiarCamara = useCallback(async () => {
    if (cambiandoRef.current) return
    cambiandoRef.current = true
    try {
      const rec = recRef.current
      if (rec && rec.state === 'recording') { try { rec.stop() } catch {} }
      recRef.current = null
      if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null }
      soltarCamara()
      await esperar(250)
      const nueva: CamaraTipo = camaraRef.current === 'environment' ? 'user' : 'environment'
      camaraRef.current = nueva
      setCamara(nueva)
      await abrirCamara(nueva)
    } finally { cambiandoRef.current = false }
  }, [abrirCamara, soltarCamara])

  const reiniciar = useCallback(() => {
    soltarCamara()
    recRef.current = null
    if (timerRef.current) { window.clearInterval(timerRef.current); timerRef.current = null }
    void abrirCamara(camaraRef.current)
  }, [abrirCamara, soltarCamara])

  const usarArchivo = useCallback((file: File, duration = 0) => {
    soltarCamara()
    setBlob(file)
    setMime(file.type || 'video/mp4')
    setSeg(Math.floor(duration))
    setFase('listo')
  }, [soltarCamara])

  const cerrar = useCallback(() => {
    try { if (recRef.current && recRef.current.state === 'recording') recRef.current.stop() } catch {}
    recRef.current = null
    soltarCamara()
  }, [soltarCamara])

  useEffect(() => () => cerrar(), [cerrar])

  return {
    fase, error, seg, blob, mime, videoRef, camara,
    iniciar, empezarGrabacion, detener, reiniciar, cerrar, usarArchivo, cambiarCamara,
  }
}

export function Reproductor({ videoId, className = '' }: { videoId?: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  const [fallo, setFallo] = useState(false)
  useEffect(() => {
    let vivo = true
    let actual: string | null = null
    let objetoLocal = false
    setUrl(null); setFallo(false)
    if (!videoId) return
    void (async () => {
      try {
        const response = await authenticatedFetch(`/api/media/${encodeURIComponent(videoId)}/url`)
        if (response.ok) {
          const result = await response.json() as { url: string }
          if (vivo) { actual = result.url; setUrl(result.url) }
          return
        }
        const v = await obtener<VideoRec>('videos', videoId)
        if (!v) throw new Error('Video no encontrado')
        actual = URL.createObjectURL(v.blob); objetoLocal = true
        if (vivo) setUrl(actual)
      } catch { if (vivo) setFallo(true) }
    })()
    return () => { vivo = false; if (actual && objetoLocal) URL.revokeObjectURL(actual) }
  }, [videoId])

  if (!videoId || fallo) {
    return <div className={`a-video a-video--vacio ${className}`}><span>Video no disponible</span></div>
  }
  if (!url) {
    return <div className={`a-video a-video--cargando ${className}`}><span className="a-spinner" aria-hidden="true" /></div>
  }
  return <video className={`a-video ${className}`} src={url} controls playsInline preload="metadata" />
}

export function DescargaVideo({ videoId }: { videoId?: string }) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  if (!videoId) return null
  const descargar = async () => {
    setOcupado(true); setError('')
    try {
      const response = await authenticatedFetch(`/api/media/${encodeURIComponent(videoId)}/download`)
      if (!response.ok) {
        const data = await response.json().catch(() => ({})) as { error?: string }
        throw new Error(data.error || 'No se pudo preparar la descarga')
      }
      const file = await response.blob()
      const localUrl = URL.createObjectURL(file)
      const anchor = document.createElement('a')
      anchor.href = localUrl
      const extension = file.type.includes('webm') ? 'webm' : 'mp4'
      anchor.download = `donsordo-${videoId}.${extension}`
      document.body.appendChild(anchor); anchor.click(); anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(localUrl), 60_000)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo completar la descarga')
    } finally { setOcupado(false) }
  }
  return (
    <div className="a-media-download">
      <button type="button" className="a-btn a-btn--fantasma" onClick={() => void descargar()} disabled={ocupado}>
        {ocupado ? 'Preparando descarga…' : 'Descargar video antes del vencimiento'}
      </button>
      {error ? <small role="alert">{error}</small> : null}
    </div>
  )
}

export function VencimientoVideo({ venceEn }: { venceEn?: number }) {
  const [ahora, setAhora] = useState(Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setAhora(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])
  if (!venceEn) return null
  const restante = venceEn - ahora
  if (restante <= 0) return <p className="a-media-expiry a-media-expiry--expired">Acceso vencido · usa la copia descargada antes del límite</p>
  const dias = Math.floor(restante / 86_400_000)
  const horas = Math.floor((restante % 86_400_000) / 3_600_000)
  const minutos = Math.floor((restante % 3_600_000) / 60_000)
  return <p className="a-media-expiry">El acceso vence en {dias} d {horas} h {minutos} min</p>
}
