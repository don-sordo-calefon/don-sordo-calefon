import { useEffect, useState } from 'react'
import { authenticatedFetch } from '../supabase'
import { clp } from '../types'
import { AppBar } from '../ui'
import { DevTecnicos, DevTransacciones, DevLogs, DevTienda } from './DevAdmin'

type MonthRow = { month: string; total: number }
type Resumen = { tecnicos: number; pagosMes: number; gananciasMes: number; comisionesMes: number; gananciasTotal12: number }
type Flujo = { total: number; enviadas: number; respondidas: number; aceptadas: number; pagadas: number; rechazadas: number }
type Vista = 'resumen' | 'tecnicos' | 'transacciones' | 'logs' | 'tienda' | 'marketing'

export function DevPanel({ onSalir }: { onSalir: () => void }) {
  const [vista, setVista] = useState<Vista>('resumen')
  const [resumen, setResumen] = useState<Resumen | null>(null)
  const [flujo, setFlujo] = useState<Flujo | null>(null)
  const [meses, setMeses] = useState<MonthRow[]>([])
  const [error, setError] = useState('')
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    if (vista !== 'resumen') return
    let vivo = true
    void (async () => {
      try {
        const now = new Date()
        const actualMes = now.toISOString().slice(0, 7)
        const r = await authenticatedFetch('/api/admin/finances?month=' + actualMes)
        const actual = await r.json()

        const lista: MonthRow[] = []
        for (let i = 11; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
          const m = d.toISOString().slice(0, 7)
          const rr = await authenticatedFetch('/api/admin/finances?month=' + m)
          const j = await rr.json().catch(() => ({}))
          lista.push({ month: m, total: Number(j.montoTotal || j.totalCobrado || 0) })
        }
        const team = await authenticatedFetch('/api/admin/team')
        const teamJson = await team.json().catch(() => [])
        const rep = await authenticatedFetch('/api/admin/reports')
        const repJson = await rep.json().catch(() => ({}))

        if (!vivo) return
        setMeses(lista)
        setResumen({
          tecnicos: Number(teamJson.length || 0),
          pagosMes: Number(actual.pagosAprobados || 0),
          gananciasMes: Number(actual.montoTotal || actual.totalCobrado || 0),
          comisionesMes: Number(actual.comisionDesarrollador || actual.totalComision || 0),
          gananciasTotal12: lista.reduce((a, b) => a + b.total, 0),
        })
        setFlujo({
          total: Number(repJson?.solicitudes?.total || 0),
          enviadas: Number(repJson?.solicitudes?.nuevas || 0),
          respondidas: Number(repJson?.solicitudes?.cotizadas || 0),
          aceptadas: Number(repJson?.solicitudes?.aceptadas || 0),
          pagadas: Number(repJson?.solicitudes?.pagadas || 0),
          rechazadas: Number(repJson?.solicitudes?.rechazadas || 0),
        })
        setError('')
      } catch (e) {
        if (vivo) setError(e instanceof Error ? e.message : 'No se pudo cargar')
      }
    })()
    return () => { vivo = false }
  }, [vista])

  if (vista === 'tecnicos') return <DevTecnicos onVolver={() => setVista('resumen')} />
  if (vista === 'transacciones') return <DevTransacciones onVolver={() => setVista('resumen')} />
  if (vista === 'logs') return <DevLogs onVolver={() => setVista('resumen')} />
  if (vista === 'tienda') return <DevTienda onVolver={() => setVista('resumen')} />

  if (vista === 'marketing') {
    const link = typeof window !== 'undefined' ? window.location.origin : ''
    return (
      <>
        <AppBar sub="Captar más clientes" titulo="Marketing" />
        <main className="a-main">
          <button type="button" className="a-btn a-btn--fantasma" onClick={() => setVista('resumen')}>← Volver</button>
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>📣</span> Compartir app</h2>
            <p className="a-bloque__pie">Copia este enlace y compártelo por WhatsApp, redes o QR.</p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input readOnly value={link} style={{ flex: 1, padding: 10, borderRadius: 10, border: '1px solid #ccc' }} />
              <button type="button" className="a-btn a-btn--naranja" onClick={async () => {
                try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000) } catch {}
              }}>{copiado ? '¡Copiado!' : 'Copiar'}</button>
            </div>
          </section>
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>🔗</span> Mensaje listo</h2>
            <textarea readOnly rows={4} style={{ width: '100%', padding: 12, borderRadius: 12, border: '1px solid #ccc' }}
              value={`¡Don Sordo Calefón! Servicio técnico en Lengua de Señas. Graba tu problema en 1 minuto y recibe diagnóstico visual.\n${link}`} />
          </section>
          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>⭐</span> Ideas para captar clientes</h2>
            <ul style={{ lineHeight: 1.7 }}>
              <li>Publica en grupos de sordos y asociaciones de personas sordas.</li>
              <li>Pide a clientes satisfechos que compartan el enlace.</li>
              <li>Ofrece diagnóstico visual gratis por video de 1 minuto.</li>
              <li>Imprime el QR con el logo y pégalo en negocios.</li>
            </ul>
          </section>
        </main>
      </>
    )
  }

  const max = Math.max(1, ...meses.map((m) => m.total))

  return (
    <>
      <AppBar sub="Panel desarrollador" titulo="Resumen" accion={<button type="button" className="a-rol-btn" onClick={onSalir}>Salir</button>} />
      <main className="a-main">
        {error ? <div className="a-resultado a-resultado--no"><b>Error</b><span>{error}</span></div> : null}
        {!resumen && !error ? <div className="a-espera"><span className="a-spinner" /><b>Cargando panel</b></div> : null}

        {resumen ? <>
          <div className="a-stats">
            <div className="a-stat"><strong>{resumen.tecnicos}</strong><span>Técnicos</span></div>
            <div className="a-stat a-stat--naranja"><strong>{resumen.pagosMes}</strong><span>Pagos del mes</span></div>
            <div className="a-stat a-stat--verde"><strong>{clp(resumen.gananciasMes)}</strong><span>Ganancias del mes</span></div>
          </div>

          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>🔄</span> Flujo de solicitudes</h2>
            {flujo ? (
              <>
                <div className="a-admin-linea"><span>Total solicitudes</span><strong>{flujo.total}</strong></div>
                <div className="a-admin-linea"><span>Enviadas</span><strong>{flujo.enviadas}</strong></div>
                <div className="a-admin-linea"><span>Cotizadas</span><strong>{flujo.respondidas}</strong></div>
                <div className="a-admin-linea"><span>Aceptadas</span><strong>{flujo.aceptadas}</strong></div>
                <div className="a-admin-linea"><span>Pagadas</span><strong>{flujo.pagadas}</strong></div>
                <div className="a-admin-linea"><span>Rechazadas</span><strong>{flujo.rechazadas}</strong></div>
              </>
            ) : <p className="a-bloque__pie">Cargando flujo…</p>}
          </section>

          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>$</span> Comisión del mes</h2>
            <div className="a-admin-linea"><span>Tu comisión (desarrollador)</span><strong>{clp(resumen.comisionesMes)}</strong></div>
            <div className="a-admin-linea"><span>Total acumulado 12 meses</span><strong>{clp(resumen.gananciasTotal12)}</strong></div>
          </section>

          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>📈</span> Ganancias últimos 12 meses</h2>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 160, padding: '12px 4px', overflowX: 'auto' }}>
              {meses.map((m) => (
                <div key={m.month} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 34 }}>
                  <div title={clp(m.total)} style={{ width: 22, height: Math.max(4, Math.round((m.total / max) * 120)), background: '#ff6b1a', borderRadius: 6 }} />
                  <small style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>{m.month.slice(5)}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>⚙</span> Accesos del desarrollador</h2>
            <div className="a-settings-menu">
              <button type="button" onClick={() => setVista('tecnicos')}><span className="a-settings-menu__symbol">👥</span><span>TÉCNICOS</span><b>›</b></button>
              <button type="button" onClick={() => setVista('tienda')}><span className="a-settings-menu__symbol">🛒</span><span>TIENDA</span><b>›</b></button>
              <button type="button" onClick={() => setVista('transacciones')}><span className="a-settings-menu__symbol">$</span><span>TRANSACCIONES</span><b>›</b></button>
              <button type="button" onClick={() => setVista('logs')}><span className="a-settings-menu__symbol">!</span><span>REGISTRO DE ERRORES</span><b>›</b></button>
              <button type="button" onClick={() => setVista('marketing')}><span className="a-settings-menu__symbol">📣</span><span>MARKETING</span><b>›</b></button>
            </div>
          </section>
        </> : null}
      </main>
    </>
  )
}
