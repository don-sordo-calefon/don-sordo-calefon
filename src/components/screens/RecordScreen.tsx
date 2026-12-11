import { useEffect, useState } from 'react'
import {
  Check,
  Image as ImageIcon,
  Mic,
  RotateCcw,
  Send,
  Sun,
  X,
  Zap,
} from 'lucide-react'
import { StatusBar } from '../mockups/Device'
import { CalefonArt } from '../mockups/CalefonArt'

type Variant = 'phone' | 'tablet'

function useRecorder() {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!recording) return
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [recording])

  const toggle = () => {
    if (done) {
      setDone(false)
      setSeconds(0)
      return
    }
    if (recording) {
      setRecording(false)
      setDone(true)
      return
    }
    setSeconds(0)
    setRecording(true)
  }

  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  return { recording, done, time, toggle }
}

function Waveform() {
  return (
    <div className="rec__wave" aria-hidden="true">
      {Array.from({ length: 11 }).map((_, i) => (
        <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />
      ))}
    </div>
  )
}

export function RecordScreen({ variant = 'phone' }: { variant?: Variant }) {
  const { recording, done, time, toggle } = useRecorder()
  const tablet = variant === 'tablet'

  if (tablet) {
    return (
      <div className="scr scr-rec scr-rec--tab">
        <StatusBar dark />
        <div className="rec rec--tab">
          <div className="rec__left">
            <div className={`rec__view rec__view--big ${recording ? 'is-live' : ''}`}>
              <CalefonArt className="rec__calefon" />
              <span className="corner tl" />
              <span className="corner tr" />
              <span className="corner bl" />
              <span className="corner br" />
              {recording && <Waveform />}
              {done && (
                <div className="rec__ready">
                  <Check size={18} />
                  <b>Video listo</b>
                </div>
              )}
              <span className={`rec__timer rec__timer--float ${recording ? 'is-live' : ''}`}>
                {recording && <i />}
                {time}
              </span>
            </div>
            <div className="rec__hints rec__hints--tab">
              <span>
                <Sun size={15} /> Luz
              </span>
              <span>
                <Mic size={15} /> Sonido
              </span>
              <span>
                <RotateCcw size={15} /> Cámara
              </span>
            </div>
          </div>

          <aside className="rec__panel">
            <span className="mini-label">Paso 1 de 1</span>
            <h3 className="rec__title">Graba el problema de tu calefón</h3>
            <p className="rec__sub">No necesitas escribir nada. Muéstranos la falla con un video corto.</p>

            <ol className="rec__steps">
              <li>
                <span className="rec__step-ic">
                  <Zap size={19} />
                </span>
                <span>
                  <b>Enciende el calefón</b>
                  <small>Que se vea la llama o el agua</small>
                </span>
              </li>
              <li>
                <span className="rec__step-ic">
                  <ImageIcon size={19} />
                </span>
                <span>
                  <b>Enfoca la falla</b>
                  <small>Acércate a la zona del problema</small>
                </span>
              </li>
              <li>
                <span className="rec__step-ic">
                  <Mic size={19} />
                </span>
                <span>
                  <b>Graba 15 segundos</b>
                  <small>Si puedes, explica con señas</small>
                </span>
              </li>
            </ol>

            <div className="rec__panel-foot">
              {done ? (
                <button className="sendbtn sendbtn--tab" type="button">
                  <Send size={20} />
                  Enviar a Don Sordo
                </button>
              ) : (
                <>
                  <button
                    className={`recbtn recbtn--tab ${recording ? 'is-rec' : ''}`}
                    type="button"
                    onClick={toggle}
                    aria-label={recording ? 'Detener grabación' : 'Grabar video'}
                  >
                    <span className="recbtn__inner">
                      {recording ? <span className="recbtn__square" /> : <span className="recbtn__dot" />}
                    </span>
                  </button>
                  <div className="rec__panel-timer">
                    <b>{time}</b>
                    <span>{recording ? 'Grabando…' : 'Toca para grabar'}</span>
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
    )
  }

  return (
    <div className="scr scr-rec">
      <StatusBar dark />
      <div className="rec">
        <div className="rec__top">
          <span className="glassbtn">
            <X size={19} />
          </span>
          <span className={`rec__timer ${recording ? 'is-live' : ''}`}>
            {recording && <i />}
            {time}
          </span>
          <span className="glassbtn">
            <Zap size={19} />
          </span>
        </div>

        <div className={`rec__view ${recording ? 'is-live' : ''}`}>
          <CalefonArt className="rec__calefon" />
          <span className="corner tl" />
          <span className="corner tr" />
          <span className="corner bl" />
          <span className="corner br" />
          {recording && <Waveform />}
          {done && (
            <div className="rec__ready">
              <Check size={18} />
              <b>Video listo</b>
            </div>
          )}
        </div>

        <p className="rec__caption">Graba el problema de tu calefón</p>

        {done ? (
          <button className="sendbtn" type="button">
            <Send size={20} />
            Enviar a Don Sordo
          </button>
        ) : (
          <div className="rec__controls">
            <span className="ctl ctl--ghost">
              <ImageIcon size={21} />
            </span>
            <button
              className={`recbtn ${recording ? 'is-rec' : ''}`}
              type="button"
              onClick={toggle}
              aria-label={recording ? 'Detener grabación' : 'Grabar video'}
            >
              <span className="recbtn__inner">
                {recording ? <span className="recbtn__square" /> : <span className="recbtn__dot" />}
              </span>
            </button>
            <span className="ctl ctl--ghost">
              <RotateCcw size={21} />
            </span>
          </div>
        )}

        <div className="rec__hints">
          <span>
            <Sun size={15} /> Luz
          </span>
          <span>
            <Mic size={15} /> Sonido
          </span>
          <span>
            <RotateCcw size={15} /> Cámara
          </span>
        </div>
      </div>
    </div>
  )
}
