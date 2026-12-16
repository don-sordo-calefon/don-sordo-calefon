import { useEffect, useState, type FormEvent } from 'react'
import App from '../App'
import { AppProvider, type AppUser } from './AppProvider'
import { authenticatedFetch, getSupabase } from './supabase'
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
  '/': TITULO_APLICACION,
  '/cliente': TITULO_APLICACION,
  '/tecnico': TITULO_APLICACION,
  '/caso': TITULO_APLICACION,
}

export function AppRoot() {
  const [ruta, setRuta] = useState(leerRuta)
  const [usuario, setUsuario] = useState<AppUser | null>(null)
  const [cargandoSesion, setCargandoSesion] = useState(true)
  const [errorSesion, setErrorSesion] = useState('')
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [appInstalada, setAppInstalada] = useState(() =>
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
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
    if (ruta === '/caso') {
      setCargandoSesion(false)
      return
    }
    let vivo = true
    let supabase
    try {
      supabase = getSupabase()
    } catch (error) {
      setErrorSesion(error instanceof Error ? error.message : 'Supabase no está configurado')
      setCargandoSesion(false)
      return
    }

    const cargarUsuario = async (
      session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session']
    ) => {
      if (!vivo) return
      setCargandoSesion(true)

      if (!session) {
        setUsuario(null)
        setCargandoSesion(false)
        return
      }

      try {
        const pendingRole = localStorage.getItem('dsc_role_pending')
        if (pendingRole === 'cliente' || pendingRole === 'tecnico') {
          const { error } = await supabase.rpc('choose_my_profile_role', {
            selected_role: pendingRole,
          })
          if (error) throw error
          localStorage.removeItem('dsc_role_pending')
        }

        // Intentar leer el perfil desde el backend
        try {
          const response = await authenticatedFetch('/api/auth/me')
          const result = (await response.json().catch(() => ({}))) as {
            user?: Partial<AppUser>
            error?: string
          }
          if (response.ok && result.user?.openId) {
            if (vivo) {
              setUsuario({
                openId: result.user.openId,
                email: result.user.email || session.user.email || '',
                name:
                  result.user.name ||
                  session.user.user_metadata?.full_name ||
                  'Cliente',
                role:
                  result.user.role === 'admin' || result.user.role === 'tecnico'
                    ? result.user.role
                    : 'cliente',
                roleSelected: Boolean(result.user.roleSelected),
              })
              setErrorSesion('')
            }
            return
          }
        } catch {
          // Si /api/auth/me falla, usamos la sesión de Supabase directamente
        }

        // Fallback: construir usuario desde la sesión de Supabase
        const pending = localStorage.getItem('dsc_role_pending')
        const rolFallback: AppUser['role'] =
          pending === 'tecnico' ? 'tecnico' : 'cliente'

        if (vivo) {
          setUsuario({
            openId: session.user.id,
            email: session.user.email || '',
            name: session.user.user_metadata?.full_name || 'Cliente',
            role: rolFallback,
            roleSelected: true,
          })
          setErrorSesion('')
        }
      } catch (error) {
        // Último fallback: usar datos de la sesión aunque el backend falle
        if (vivo) {
          const pending = localStorage.getItem('dsc_role_pending')
          setUsuario({
            openId: session.user.id,
            email: session.user.email || '',
            name: session.user.user_metadata?.full_name || 'Cliente',
            role: pending === 'tecnico' ? 'tecnico' : 'cliente',
            roleSelected: true,
          })
          setErrorSesion('')
        }
      } finally {
        if (vivo) setCargandoSesion(false)
      }
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => {
        void cargarUsuario(session)
      })
    })

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error
        return cargarUsuario(data.session)
      })
      .catch((error: unknown) => {
        if (vivo) {
          setUsuario(null)
          setErrorSesion(
            error instanceof Error ? error.message : 'No se pudo abrir la sesión Supabase'
          )
          setCargandoSesion(false)
        }
      })

    return () => {
      vivo = false
      subscription.unsubscribe()
    }
  }, [ruta])

  useEffect(() => {
    if (
      cargandoSesion ||
      !usuario ||
      !usuario.roleSelected ||
      !['/', '/cliente', '/tecnico'].includes(ruta)
    )
      return
    const destino = usuario.role === 'cliente' ? '/cliente' : '/tecnico'
    if (ruta === destino) return
    window.history.replaceState({}, '', destino)
    setRuta(destino)
  }, [cargandoSesion, usuario, ruta])

  const salir = async () => {
    await getSupabase().auth.signOut().catch(() => {})
    setUsuario(null)
    ir('/')
  }

  const elegirRol = async (role: 'cliente' | 'tecnico') => {
    try {
      const { error } = await getSupabase().rpc('choose_my_profile_role', {
        selected_role: role,
      })
      if (error) throw error
      localStorage.removeItem('dsc_role_pending')
      const response = await authenticatedFetch('/api/auth/me')
      const result = (await response.json()) as {
        user?: AppUser
        error?: string
      }
      if (!response.ok || !result.user) {
        throw new Error(result.error || 'No se pudo guardar el rol')
      }
      setUsuario(result.user)
      setErrorSesion('')
    } catch (error) {
      setErrorSesion(
        error instanceof Error ? error.message : 'No se pudo guardar el rol'
      )
    }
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

  if (
    usuario &&
    ['/', '/cliente', '/tecnico'].includes(ruta) &&
    ruta !== (usuario.role === 'cliente' ? '/cliente' : '/tecnico')
  )
    return <EstadoAcceso texto="Abriendo tu panel…" />

  if (usuario && !usuario.roleSelected)
    return <ElegirRol error={errorSesion} elegir={elegirRol} />

  if (!usuario && ruta === '/')
    return (
      <Landing
        entrar={() => ir('/cliente')}
        entrando={false}
        error={errorSesion}
        mostrarInstalar={Boolean(installPrompt) && !appInstalada}
        instalar={instalarPwa}
      />
    )

  if (!usuario) {
    const role = ruta === '/tecnico' ? 'tecnico' : 'cliente'
    return <Registro role={role} volver={() => ir('/')} error={errorSesion} />
  }

  return (
    <AppProvider user={usuario}>
      {ruta === '/tecnico' ? (
        <TechApp onRol={() => ir('/')} onSalir={salir} />
      ) : (
        <ClientApp onRol={() => ir('/tecnico')} onSalir={salir} />
      )}
    </AppProvider>
  )
}

function EstadoAcceso({ texto }: { texto: string }) {
  return (
    <main className="a-auth">
      <span className="a-spinner" aria-hidden="true" />
      <p>{texto}</p>
    </main>
  )
}

function Landing({
  entrar,
  entrando,
  error,
  mostrarInstalar,
  instalar,
}: {
  entrar: () => void
  entrando: boolean
  error: string
  mostrarInstalar: boolean
  instalar: () => Promise<void>
}) {
  return (
    <main className="a-auth a-auth--landing">
      <header className="a-landing-head">
        <img className="a-landing-logo" src={logo} alt="Logo de Don Sordo Calefón" />
      </header>
      <section className="a-landing-banner" aria-labelledby="landing-title">
        <div className="a-landing-banner__geometry" aria-hidden="true" />
        <div className="a-landing-banner__inside">
          <div className="a-landing-copy">
            <h1 id="landing-title">
              <span>DON SORDO</span>
              <strong>CALEFÓN</strong>
            </h1>
            <p>
              Servicio Técnico
              <br />
              Especializado en Chile
            </p>
          </div>
          <img
            className="a-landing-character"
            src={character}
            alt="Don Sordo con su llave inglesa junto a un calefón"
          />
        </div>
      </section>
      <div className="a-landing-action">
        <button
          className="a-btn a-btn--naranja a-btn--gigante"
          type="button"
          onClick={entrar}
          disabled={entrando}
        >
          {entrando ? 'CONECTANDO…' : 'INGRESAR'}
        </button>
        {mostrarInstalar ? (
          <button
            className="a-btn a-btn--instalar a-btn--gigante"
            type="button"
            onClick={() => void instalar()}
          >
            <span aria-hidden="true">↓</span> INSTALAR APP
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="a-auth__error" role="alert">
          {error}
        </p>
      ) : null}
    </main>
  )
}

function Registro({
  role,
  volver,
  error,
}: {
  role: 'cliente' | 'tecnico'
  volver: () => void
  error: string
}) {
  const [modo, setModo] = useState<'ingresar' | 'crear'>('ingresar')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nombre, setNombre] = useState('')
  const [rol, setRol] = useState<'cliente' | 'tecnico'>(role)
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [errorLocal, setErrorLocal] = useState('')

  const enviarEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setOcupado(true)
    setMensaje('')
    setErrorLocal('')
    try {
      const supabase = getSupabase()
      if (modo === 'crear') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { role: rol, full_name: nombre.trim() },
          },
        })
        if (authError) throw authError
        if (!data.session)
          setMensaje('Cuenta creada. Revisa tu correo para confirmar el registro.')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (authError) throw authError
      }
    } catch (error) {
      setErrorLocal(
        error instanceof Error ? error.message : 'No se pudo completar el acceso'
      )
    } finally {
      setOcupado(false)
    }
  }

  const ingresarGoogle = async () => {
    setOcupado(true)
    setMensaje('')
    setErrorLocal('')
    try {
      localStorage.setItem('dsc_role_pending', rol)
      const { error: authError } = await getSupabase().auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          queryParams: { prompt: 'select_account' },
        },
      })
      if (authError) throw authError
    } catch (error) {
      localStorage.removeItem('dsc_role_pending')
      setErrorLocal(
        error instanceof Error ? error.message : 'No se pudo iniciar con Google'
      )
      setOcupado(false)
    }
  }

  return (
    <main className="a-auth">
      <img src={logo} alt="Logotipo completo de Don Sordo Calefón" />
      {role === 'tecnico' ? (
        <span className="a-auth__sello">Acceso técnico</span>
      ) : null}
      <h1>
        {modo === 'crear'
          ? 'Crear cuenta'
          : role === 'cliente'
          ? 'Tu calefón, en buenas manos'
          : 'Acceso al panel técnico'}
      </h1>
      <p>Ingresa o crea tu cuenta con Google o correo y contraseña.</p>
      <button
        className="a-btn a-btn--fantasma a-btn--gigante"
        type="button"
        onClick={() => void ingresarGoogle()}
        disabled={ocupado}
      >
        {ocupado ? 'CONECTANDO…' : 'CONTINUAR CON GOOGLE'}
      </button>
      <form className="a-auth__form" onSubmit={(event) => void enviarEmail(event)}>
        {modo === 'crear' ? (
          <label>
            Nombre
            <input
              autoComplete="name"
              value={nombre}
              onChange={(event) => setNombre(event.target.value)}
              required
            />
          </label>
        ) : null}
        <label>
          Correo electrónico
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            autoComplete={modo === 'crear' ? 'new-password' : 'current-password'}
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        <label>
          Rol {modo === 'crear' ? 'de la cuenta' : 'si tu cuenta es nueva'}
          <select
            value={rol}
            onChange={(event) => setRol(event.target.value as 'cliente' | 'tecnico')}
          >
            <option value="cliente">Cliente</option>
            <option value="tecnico">Técnico</option>
          </select>
        </label>
        <button
          className="a-btn a-btn--naranja a-btn--gigante"
          type="submit"
          disabled={ocupado}
        >
          {ocupado
            ? 'CONECTANDO…'
            : modo === 'crear'
            ? 'CREAR CUENTA'
            : 'INGRESAR CON CORREO'}
        </button>
      </form>
      {modo === 'ingresar' ? (
        <button
          className="a-btn a-btn--fantasma a-btn--gigante"
          type="button"
          onClick={() => {
            setModo('crear')
            setErrorLocal('')
            setMensaje('')
          }}
        >
          Crear cuenta nueva
        </button>
      ) : (
        <button
          className="a-btn a-btn--fantasma a-btn--gigante"
          type="button"
          onClick={() => {
            setModo('ingresar')
            setErrorLocal('')
            setMensaje('')
          }}
        >
          Ya tengo cuenta
        </button>
      )}
      {mensaje ? (
        <p className="a-auth__notice" role="status">
          {mensaje}
        </p>
      ) : null}
      {errorLocal || error ? (
        <p className="a-auth__error" role="alert">
          {errorLocal || error}
        </p>
      ) : null}
      <button
        className="a-btn a-btn--fantasma a-btn--gigante"
        type="button"
        onClick={volver}
      >
        Volver
      </button>
    </main>
  )
}

function ElegirRol({
  error,
  elegir,
}: {
  error: string
  elegir: (role: 'cliente' | 'tecnico') => Promise<void>
}) {
  return (
    <main className="a-auth">
      <img src={logo} alt="Logotipo completo de Don Sordo Calefón" />
      <h1>Elige tu perfil</h1>
      <p>Selecciona cómo usarás la app. Tu elección se guarda en Supabase.</p>
      <button
        className="a-btn a-btn--naranja a-btn--gigante"
        onClick={() => void elegir('cliente')}
      >
        SOY CLIENTE
      </button>
      <button
        className="a-btn a-btn--fantasma a-btn--gigante"
        onClick={() => void elegir('tecnico')}
      >
        SOY TÉCNICO
      </button>
      {error ? (
        <p className="a-auth__error" role="alert">
          {error}
        </p>
      ) : null}
    </main>
  )
}

function SinPermiso({
  salir,
  volver,
}: {
  salir: () => void
  volver: () => void
}) {
  return (
    <main className="a-auth">
      <img src={logo} alt="" />
      <h1>Panel del técnico</h1>
      <p>
        Esta cuenta no tiene permisos de administrador. Pide al dueño que autorice
        el correo de tu cuenta Manus.
      </p>
      <button
        className="a-btn a-btn--naranja a-btn--gigante"
        onClick={volver}
      >
        Volver al inicio
      </button>
      <button
        className="a-btn a-btn--fantasma a-btn--gigante"
        onClick={salir}
      >
        Cerrar sesión
      </button>
    </main>
  )
}
