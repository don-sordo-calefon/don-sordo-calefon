import { useState } from 'react'
import {
  Bell,
  Check,
  ChevronRight,
  Pencil,
  Play,
  Send,
  Video,
} from 'lucide-react'
import { StatusBar } from '../mockups/Device'
import { CalefonArt } from '../mockups/CalefonArt'
import avatar from '../../assets/avatar.png'

type Variant = 'phone' | 'tablet'

const jobs = [
  { id: 0, name: 'Camila R.', time: 'hace 5 min', dur: '0:18', tag: 'Nuevo' },
  { id: 1, name: 'Jorge M.', time: 'hace 22 min', dur: '0:31', tag: 'Nuevo' },
  { id: 2, name: 'Paula S.', time: 'hace 1 h', dur: '0:12', tag: 'Nuevo' },
]

const prices = [10000, 20000, 50000]

const clp = (n: number) => '$' + n.toLocaleString('es-CL')

export function TechScreen({ variant = 'phone' }: { variant?: Variant }) {
  const tablet = variant === 'tablet'
  const [job, setJob] = useState(0)
  const [price, setPrice] = useState<number | 'otro'>(20000)
  const [sent, setSent] = useState(false)

  const send = () => {
    setSent(true)
    window.setTimeout(() => setSent(false), 2600)
  }

  const visibleJobs = jobs

  const list = (
    <div className="tech__list">
      {visibleJobs.map((j) => (
        <button
          key={j.id}
          type="button"
          className={`job ${job === j.id ? 'is-active' : ''}`}
          onClick={() => setJob(j.id)}
        >
          <span className="job__thumb">
            <CalefonArt />
            <i className="job__play">
              <Play size={11} fill="currentColor" />
            </i>
            <span className="job__dur">{j.dur}</span>
          </span>
          <span className="job__info">
            <b>{j.name}</b>
            <small>{j.time}</small>
            <span className="job__tag">{j.tag}</span>
          </span>
          <ChevronRight size={16} className="job__arrow" />
        </button>
      ))}
    </div>
  )

  const pricePad = (
    <div className="tech__price">
      <span className="mini-label">Selecciona el precio</span>
      <div className={`pricepad ${tablet ? 'pricepad--row' : ''}`}>
        {prices.map((p) => (
          <button
            key={p}
            type="button"
            className={`pricebtn ${price === p ? 'is-active' : ''}`}
            onClick={() => setPrice(p)}
          >
            {clp(p)}
          </button>
        ))}
        <button
          type="button"
          className={`pricebtn pricebtn--otro ${price === 'otro' ? 'is-active' : ''}`}
          onClick={() => setPrice('otro')}
        >
          <Pencil size={14} /> Otro
        </button>
      </div>
    </div>
  )

  if (tablet) {
    return (
      <div className="scr scr-tech scr-tech--tab">
        <StatusBar />
        <div className="tech">
          <header className="tech__top">
            <div className="tech__user">
              <span className="avatar avatar--md">
                <img src={avatar} alt="" />
              </span>
              <div>
                <span className="mini-label">Panel del técnico</span>
                <b>Don Sordo</b>
                <span className="online">
                  <i /> En línea
                </span>
              </div>
            </div>
            <div className="tech__tabs">
              <span className="ttab is-active">Nuevos · 3</span>
              <span className="ttab">En curso · 1</span>
            </div>
            <span className="icobtn">
              <Bell size={19} />
              <i className="dot" />
            </span>
          </header>

          <div className="tech__grid">
            <aside className="tech__col">{list}</aside>

            <section className="tech__detail">
              <div className="tech__player">
                <CalefonArt className="tech__player-art" />
                <span className="tech__player-play">
                  <Play size={22} fill="currentColor" />
                </span>
                <span className="tech__player-name">{jobs[job].name}</span>
                <span className="tech__player-time">{jobs[job].time}</span>
              </div>
              <div className="tech__detail-body">
                <div className="tech__respond">
                  <div>
                    <span className="mini-label">Responder</span>
                    <b>Graba la explicación</b>
                  </div>
                  <button className="respondbtn" type="button">
                    <Video size={19} /> Responder con Video
                  </button>
                </div>
                {pricePad}
                <button className="sendquote" type="button" onClick={send}>
                  <Send size={18} /> Enviar cotización
                </button>
              </div>
            </section>
          </div>

          {sent && (
            <div className="toast">
              <Check size={16} /> Cotización enviada
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="scr scr-tech">
      <StatusBar />
      <div className="tech">
        <header className="tech__top">
          <div className="tech__user">
            <span className="avatar avatar--md">
              <img src={avatar} alt="" />
            </span>
            <div>
              <span className="mini-label">Panel del técnico</span>
              <b>Don Sordo</b>
              <span className="online">
                <i /> En línea
              </span>
            </div>
          </div>
          <span className="icobtn">
            <Bell size={19} />
            <i className="dot" />
          </span>
        </header>

        <div className="tech__tabs">
          <span className="ttab is-active">Nuevos · 3</span>
          <span className="ttab">En curso · 1</span>
        </div>

        {list}

        <div className="tech__respond">
          <div>
            <span className="mini-label">Responder</span>
            <b>Graba la explicación</b>
          </div>
          <button className="respondbtn" type="button">
            <Video size={18} /> Responder con Video
          </button>
        </div>

        {pricePad}

        <button className="sendquote" type="button" onClick={send}>
          <Send size={18} /> Enviar cotización
        </button>

        {sent && (
          <div className="toast">
            <Check size={16} /> Cotización enviada
          </div>
        )}
      </div>
    </div>
  )
}
