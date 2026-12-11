import { ArrowDown, Camera, Hand, MonitorSmartphone, Play, ShieldCheck, VolumeX } from 'lucide-react'
import character from '../../assets/character-cut.png'
import logo from '../../assets/logo.png'
import { PhoneFrame } from '../mockups/Device'
import { HomeScreen } from '../screens/HomeScreen'

export function Hero() {
  return (
    <section className="hero" id="top">
      <div className="hero__glow" />
      <div className="wrap">
        <div className="hero__grid">
          <div>
            <span className="hero__badge">
              <b>UX/UI</b> Caso de estudio · Chile
            </span>
            <h1 className="hero__title">
              El calefón se arregla <em>sin una sola palabra.</em>
            </h1>
            <p className="hero__sub">
              Don Sordo Calefón es una app 100% visual para pedir reparaciones, recibir el
              presupuesto y comprar repuestos. La diseñé para una comunidad que resuelve todo con
              los ojos y las manos.
            </p>
            <div className="hero__ctas">
              <a className="btn btn--primary" href="#pantallas">
                Ver las 5 pantallas <ArrowDown size={18} />
              </a>
              <a className="btn btn--ghost" href="#texto">
                Leer el caso <Play size={16} />
              </a>
            </div>
            <div className="hero__meta">
              <span className="chip">
                <MonitorSmartphone size={14} /> Mobile-first
              </span>
              <span className="chip">
                <Hand size={14} /> Lengua de Señas Chilena
              </span>
              <span className="chip">
                <ShieldCheck size={14} /> Contraste AA
              </span>
              <span className="chip">
                <Camera size={14} /> Video primero
              </span>
            </div>
            <div className="hero__stats">
              <div className="stat">
                <b>0</b>
                <span>Llamadas</span>
              </div>
              <div className="stat">
                <b>0</b>
                <span>Audios</span>
              </div>
              <div className="stat">
                <b>100%</b>
                <span>Visual</span>
              </div>
              <div className="stat">
                <b>56px</b>
                <span>Áreas táctiles</span>
              </div>
            </div>
          </div>

          <div className="hero__art">
            <span className="hero__blob" />
            <div className="hero__note">
              <i>
                <VolumeX size={16} />
              </i>
              <b>Sin llamadas ni audios</b>
              <span>Todo se explica con video y señas.</span>
            </div>
            <img className="hero__char" src={character} alt="Don Sordo, técnico de calefones, con llave inglesa" />
            <div className="hero__sticker">
              <img src={logo} alt="Logotipo troquelado de Don Sordo Calefón" />
            </div>
            <div className="hero__phone">
              <PhoneFrame scale={0.58}>
                <HomeScreen />
              </PhoneFrame>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
