import { useState } from 'react'
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Hand,
  Play,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react'
import { LscFab, StatusBar } from '../mockups/Device'
import avatar from '../../assets/avatar.png'
import character from '../../assets/character-cut.png'

type Variant = 'phone' | 'tablet'
type Answer = 'idle' | 'ok' | 'no'

function VideoCard({ big = false }: { big?: boolean }) {
  return (
    <div className={`vcard ${big ? 'vcard--big' : ''}`}>
      <img className="vcard__bg" src={character} alt="" />
      <span className="vcard__shade" />
      <span className="vcard__play">
        <Play size={big ? 26 : 22} fill="currentColor" />
      </span>
      <span className="pill pill--glass vcard__lsc">
        <Hand size={13} /> LSC
      </span>
      <span className="vcard__time">0:42</span>
      <div className="vcard__who">
        <span className="avatar avatar--xs">
          <img src={avatar} alt="" />
        </span>
        <b>Don Sordo</b>
        <span className="vcard__badge">Técnico</span>
      </div>
      <div className="vcard__bar">
        <i />
      </div>
    </div>
  )
}

function PriceCard() {
  return (
    <div className="pricecard">
      <span className="pricecard__label">Presupuesto</span>
      <div className="pricecard__amount">$45.000</div>
      <div className="pricecard__chips">
        <span>
          <Wrench size={13} /> Repuesto
        </span>
        <span>
          <Clock size={13} /> 1 hora
        </span>
        <span>
          <ShieldCheck size={13} /> 6 meses
        </span>
      </div>
    </div>
  )
}

export function QuoteScreen({ variant = 'phone' }: { variant?: Variant }) {
  const [answer, setAnswer] = useState<Answer>('idle')
  const tablet = variant === 'tablet'

  return (
    <div className={`scr scr-quote ${tablet ? 'scr--tab' : ''}`}>
      <StatusBar />
      <div className="quote">
        <header className="quote__top">
          <span className="icobtn icobtn--plain">
            <ArrowLeft size={19} />
          </span>
          <span className="quote__step">Cotización</span>
          <span className="avatar avatar--sm">
            <img src={avatar} alt="" />
          </span>
        </header>

        <div className="quote__grid">
          <div className="quote__video">
            <VideoCard big={tablet} />
          </div>

          <div className="quote__side">
            <PriceCard />
            <div className="quote__actions">
              <button className="btn-ok" type="button" onClick={() => setAnswer('ok')}>
                <Check size={22} />
                Aceptar presupuesto
              </button>
              <button className="btn-no" type="button" onClick={() => setAnswer('no')}>
                <X size={20} />
                Rechazar
              </button>
            </div>
          </div>
        </div>

        {answer !== 'idle' && (
          <div className="quote__result">
            <div className={`result__card ${answer === 'no' ? 'is-no' : ''}`}>
              <span className="result__ic">
                {answer === 'ok' ? <Check size={34} /> : <X size={30} />}
              </span>
              <b>{answer === 'ok' ? '¡Presupuesto aceptado!' : 'Presupuesto rechazado'}</b>
              <p>
                {answer === 'ok'
                  ? 'Don Sordo te enviará el día de la visita en video.'
                  : 'Te mostraremos otras opciones de reparación.'}
              </p>
              {answer === 'ok' && (
                <span className="result__chip">
                  <Calendar size={14} /> Visita coordinada
                </span>
              )}
              <button className="result__btn" type="button" onClick={() => setAnswer('idle')}>
                {answer === 'ok' ? 'Listo' : 'Volver'}
              </button>
            </div>
          </div>
        )}

        <LscFab />
      </div>
    </div>
  )
}
