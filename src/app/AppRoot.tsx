import { useEffect, useState } from 'react'
import App from '../App'
import { AppProvider, type AppUser } from './AppProvider'
import { ClientApp } from './client/ClientApp'
import { TechApp } from './tech/TechApp'
import logo from '../assets/don-sordo-logo-original.png'
import character from '../assets/character-cut.png'
import './auth.css'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const leerRuta = () => {
  const r = window.location.pathname.replace(/\/+$/, '')
  return r === '' ? '/' : r
}
const TITULO_APLICACION = 'Don Sordo Calefón - Servicio Técnico'
const TITULOS: Record<string, string> = {
  '/': TITULO_APLICACION, '/cliente': TITULO_APLICACION,
  '/tecnico': TITULO_APLICACION, '/caso': TITULO_APLICACION,
}

export function AppRoot() {
  const [ruta, setRuta] = useState(leerRuta)
  const [usuario, setUsuario] = useState<AppUser | null>(null)
  const [cargandoSesion, setCargandoSesion] = useState(true)
  const [errorSesion, setErrorSesion] = useState('')
  const [entrando, setEntrando] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [appInstalada, setAppInstalada] = useState(() =>
    window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone),
  )

  useEffect(() => {
    const onPop = () => setRuta(leerRuta())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setAppInstalada(true)
      setInstallPrompt(null)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  useEffect(() => {
    document.title = TITULOS[ruta] ?? TITULOS['/']
    const esCaso = ruta === '/caso'
    document.documentElement.classList.toggle('modo-app', !esCaso)
    return () => document.documentElement.classList.remove('modo-app')
  }, [ruta])

  const ir = (destino: string) => {
    if (destino === ruta) return
    window.history.pushState({}, '', destino)
    setRuta(destino)
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    if (ruta === '/caso') { setCargandoSesion(false); return }
    let vivo = true
    setCargandoSesion(true)
    fetch('/api/auth/me', { credentials: 'same-origin' })
      .then(async (response) => {
        if (!response.ok) throw new Error('sin-sesion')
        return response.json() as Promise<{ user?: unknown }>
      })
      .then((data) => {
        const candidate = data?.user
        if (!candidate || typeof candidate !== 'object') throw new Error('La sesión no devolvió un perfil válido. Vuelve a iniciar sesión.')
        const profile = candidate as Partial<AppUser> & { open_id?: unknown }
        const openId = typeof profile.openId === 'string' ? profile.openId : profile.open_id
        if (typeof openId !== 'string' || !openId.trim()) throw new Error('La sesión no contiene una identidad válida. Vuelve a iniciar sesión.')
        if (vivo) {
          setUsuario({
            openId,
            email: typeof profile.email === 'string' ? profile.email : '',
            name: typeof profile.name === 'string' && profile.name.trim() ? profile.name : 'Cliente',
            role: profile.role === 'admin' || profile.role === 'tecnico' ? profile.role : 'cliente',
          })
          setErrorSesion('')
        }
      })
      .catch((error: unknown) => {
        if (vivo) {
          setUsuario(null)
          if (error instanceof Error && error.message !== 'sin-sesion') setErrorSesion(error.message)
        }
      })
      .finally(() => { if (vivo) setCargandoSesion(false) })
    return () => { vivo = false }
  }, [ruta])

  useEffect(() => {
    if (cargandoSesion || !usuario || !['/', '/cliente', '/tecnico'].includes(ruta)) return
    const destino = usuario.role === 'cliente' ? '/cliente' : '/tecnico'
    if (ruta === destino) return
    window.history.replaceState({}, '', destino)
    setRuta(destino)
  }, [cargandoSesion, usuario, ruta])

  const iniciarSesion = async (role?: 'cliente' | 'tecnico') => {
    setEntrando(true)
    setErrorSesion('')
    try {
      const response = await fetch('/api/auth/start', {
        method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ origin: window.location.origin, ...(role ? { requestedRole: role } : {}) }),
      })
      const result = await response.json() as { url?: string; error?: string }
      if (!response.ok || !result.url) throw new Error(result.error || 'No se pudo iniciar sesión')
      window.location.assign(result.url)
    } catch (error) {
      setEntrando(false)
      setErrorSesion(error instanceof Error ? error.message : 'No se pudo iniciar sesión')
    }
  }

  const salir = async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {})
    setUsuario(null)
    ir('/')
  }

  const instalarPwa = async () => {
    if (!installPrompt) return
    await installPrompt.prompt()
    const { outcome } = await installPrompt.userChoice
    setInstallPrompt(null)
    if (outcome === 'accepted') setAppInstalada(true)
  }

  if (ruta === '/caso') return <App />
  if (cargandoSesion) return <EstadoAcceso texto="Comprobando tu cuenta…" />
  if (usuario && ['/', '/cliente', '/tecnico'].includes(ruta) && ruta !== (usuario.role === 'cliente' ? '/cliente' : '/tecnico')) return <EstadoAcceso texto="Abriendo tu panel…" />
  if (!usuario && ruta === '/') return <Landing entrar={() => void iniciarSesion()} entrando={entrando} error={errorSesion} mostrarInstalar={Boolean(installPrompt) && !appInstalada} instalar={instalarPwa} />
  if (!usuario) {
    const role = ruta === '/tecnico' ? 'tecnico' : 'cliente'
    const accesoDenegado = new URLSearchParams(window.location.search).get('access') === 'denied'
    return <Registro role={role} entrar={() => iniciarSesion(role)} entrando={entrando} volver={() => ir('/')} error={accesoDenegado ? 'Esta cuenta no está autorizada como técnico.' : errorSesion || (new URLSearchParams(window.location.search).get('auth') === 'error' ? 'No pudimos completar el registro. Inténtalo nuevamente.' : '')} />
  }
  return (
    <AppProvider user={usuario}>
      {ruta === '/tecnico'
        ? <TechApp onRol={() => ir('/')} onSalir={salir} />
        : <ClientApp onRol={() => ir('/tecnico')} onSalir={salir} />}
    </AppProvider>
  )
}

function EstadoAcceso({ texto }: { texto: string }) {
  return <main className="a-auth"><span className="a-spinner" aria-hidden="true" /><p>{texto}</p></main>
}

function Landing({ entrar, entrando, error, mostrarInstalar, instalar }: { entrar: () => void; entrando: boolean; error: string; mostrarInstalar: boolean; instalar: () => Promise<void> }) {
  return <main className="a-auth a-auth--landing">
    <header className="a-landing-head">
      <img className="a-landing-logo" src={logo} alt="Logo de Don Sordo Calefón" />
    </header>
    <section className="a-landing-banner" aria-labelledby="landing-title">
      <div className="a-landing-banner__geometry" aria-hidden="true" />
      <div className="a-landing-banner__inside">
        <div className="a-landing-copy">
          <h1 id="landing-title"><span>DON SORDO</span><strong>CALEFÓN</strong></h1>
          <p>Servicio Técnico<br />Especializado en Chile</p>
        </div>
        <img className="a-landing-character" src={character} alt="Don Sordo con su llave inglesa junto a un calefón" />
      </div>
    </section>
    <div className="a-landing-action">
      <button className="a-btn a-btn--naranja a-btn--gigante" type="button" onClick={entrar} disabled={entrando}>
        {entrando ? 'CONECTANDO…' : 'INGRESAR'}
      </button>
      {mostrarInstalar ? <button className="a-btn a-btn--instalar a-btn--gigante" type="button" onClick={() => void instalar()}>
        <span aria-hidden="true">↓</span> INSTALAR APP
      </button> : null}
    </div>
    {error ? <p className="a-auth__error" role="alert">{error}</p> : null}
  </main>
}

function Registro({ role, entrar, entrando, volver, error }: { role: 'cliente' | 'tecnico'; entrar: () => void; entrando: boolean; volver: () => void; error: string }) {
  return (
    <main className="a-auth">
      <img src={logo} alt="Logotipo completo de Don Sordo Calefón" />
      {role === 'tecnico' ? <span className="a-auth__sello">Acceso técnico</span> : null}
      <h1>{role === 'cliente' ? 'Tu calefón, en buenas manos' : 'Acceso al panel técnico'}</h1>
      <p>{role === 'cliente' ? 'Ingresa para enviar videos, recibir cotizaciones en señas y pagar en Mercado Pago.' : 'Inicia sesión con el correo autorizado por el administrador.'}</p>
      <button className="a-btn a-btn--naranja a-btn--gigante" type="button" onClick={entrar} disabled={entrando}>
        {entrando ? 'Conectando…' : role === 'cliente' ? 'CONTINUAR COMO CLIENTE' : 'INICIAR SESIÓN TÉCNICA'}
      </button>
      {role === 'tecnico' ? <small>Acceso seguro con tu cuenta Manus.</small> : null}
      {error ? <p className="a-auth__error" role="alert">{error}</p> : null}
      <button className="a-btn a-btn--fantasma a-btn--gigante" type="button" onClick={volver}>Volver</button>
    </main>
  )
}

function SinPermiso({ salir, volver }: { salir: () => void; volver: () => void }) {
  return (
    <main className="a-auth">
      <img src={logo} alt="" />
      <h1>Panel del técnico</h1>
      <p>Esta cuenta no tiene permisos de administrador. Pide al dueño que autorice el correo de tu cuenta Manus.</p>
      <button className="a-btn a-btn--naranja a-btn--gigante" onClick={volver}>Volver al inicio</button>
      <button className="a-btn a-btn--fantasma a-btn--gigante" onClick={salir}>Cerrar sesión</button>
    </main>
  )
}
