import { useEffect, useState } from 'react'
import { authenticatedFetch } from '../supabase'
import { clp } from '../types'
import { AppBar } from '../ui'

type MonthRow = { month: string; total: number; cantidad: number }
type Resumen = {
  clientes: number
  solicitudes: number
  tecnicos: number
  gananciasMes: number
  gananciasTotal: number
  comisionesMes: number
}

export function DevPanel({ onSalir }: { onSalir: () => void }) {
  const [resumen, setResumen] = useState<Resumen | null>(null)
  const [meses, setMeses] = useState<MonthRow[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    let vivo = true
    void (async () => {
      try {
        const now = new Date()
        const mesActual = now.toISOString().slice(0, 7)
        const r = await authenticatedFetch('/api/admin/finances?month=' + mesActual)
        const actual = await r.json()

        const lista: MonthRow[] = []
        for (let i = 11; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
          const m = d.toISOString().slice(0, 7)
          const rr = await authenticatedFetch('/api/admin/finances?month=' + m)
          const j = await rr.json().catch(() => ({}))
          lista.push({ month: m, total: Number(j.montoTotal || j.totalCobrado || 0), cantidad: Number(j.pagosAprobados || 0) })
        }

        const team = await authenticatedFetch('/api/admin/team')
        const teamJson = await team.json().catch(() => [])

        if (!vivo) return
        setMeses(lista)
        setResumen({
          clientes: Number(teamJson.filter((x: any) => !x.principal).length || 0),
          solicitudes: Number(actual.pagosAprobados || 0),
          tecnicos: Number(teamJson.length || 0),
          gananciasMes: Number(actual.montoTotal || actual.totalCobrado || 0),
          gananciasTotal: lista.reduce((a, b) => a + b.total, 0),
          comisionesMes: Number(actual.comisionDesarrollador || actual.totalComision || 0),
        })
        setError('')
      } catch (e) {
        if (vivo) setError(e instanceof Error ? e.message : 'No se pudo cargar el panel')
      }
    })()
    return () => { vivo = false }
  }, [])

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
            <div className="a-stat a-stat--naranja"><strong>{resumen.solicitudes}</strong><span>Pagos del mes</span></div>
            <div className="a-stat a-stat--verde"><strong>{clp(resumen.gananciasMes)}</strong><span>Ganancias del mes</span></div>
          </div>

          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>$</span> Comisión del mes</h2>
            <div className="a-admin-linea"><span>Tu comisión (desarrollador)</span><strong>{clp(resumen.comisionesMes)}</strong></div>
            <div className="a-admin-linea"><span>Total acumulado 12 meses</span><strong>{clp(resumen.gananciasTotal)}</strong></div>
          </section>

          <section className="a-bloque">
            <h2 className="a-bloque__titulo"><span>📈</span> Ganancias últimos 12 meses</h2>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 160, padding: '12px 4px', overflowX: 'auto' }}>
              {meses.map((m) => (
                <div key={m.month} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 34 }}>
                  <div
                    title={clp(m.total)}
                    style={{
                      width: 22,
                      height: Math.max(4, Math.round((m.total / max) * 120)),
                      background: '#ff6b1a',
                      borderRadius: 6,
                    }}
                  />
                  <small style={{ fontSize: 10, color: '#64748b', marginTop: 4 }}>
                    {m.month.slice(5)}
                  </small>
                </div>
              ))}
            </div>
            <p className="a-bloque__pie">Cada barra es un mes (MM). Toca el título para ver el monto.</p>
          </section>
        </> : null}
      </main>
    </>
  )
}
