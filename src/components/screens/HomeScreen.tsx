import {
  ArrowUpRight,
  Bell,
  Camera,
  Droplets,
  Flame,
  Search,
  ShoppingBag,
  User,
  Wrench,
} from 'lucide-react'
import { LscFab, PhoneFrame, Rail, StatusBar, TabBar } from '../mockups/Device'
import character from '../../assets/character-cut.png'
import avatar from '../../assets/avatar.png'

type Variant = 'phone' | 'tablet'

export function HomeScreen({ variant = 'phone' }: { variant?: Variant }) {
  const tablet = variant === 'tablet'

  return (
    <div className={`scr scr-home ${tablet ? 'scr--tab' : ''}`}>
      <StatusBar />
      {tablet && <Rail active="home" />}
      <div className="home">
        <div className="home__body">
          <header className="home__top">
            <div className="home__user">
              <span className="avatar avatar--lg">
                <img src={avatar} alt="" />
              </span>
              <div className="home__hi">
                <small>Hola 👋</small>
                <b>Don Sordo Calefón</b>
              </div>
            </div>
            <div className="home__top-actions">
              {tablet && (
                <span className="searchp">
                  <Search size={17} />
                  <span>Buscar</span>
                </span>
              )}
              <span className="icobtn">
                <Bell size={19} />
                <i className="dot" />
              </span>
            </div>
          </header>

          <div className="home__grid">
            <section className="herocard">
              <img className="herocard__char" src={character} alt="" />
              <span className="pill pill--glass">
                <Flame size={13} /> Servicio técnico
              </span>
              <h2 className="herocard__title">
                Tu calefón
                <br />
                en buenas manos
              </h2>
              <button className="bigcta" type="button">
                <Camera size={24} />
                <span>Solicitar reparación</span>
              </button>
            </section>

            <div className="home__side">
              <button className="quick quick--shop" type="button">
                <span className="quick__icon">
                  <ShoppingBag size={22} />
                </span>
                <span className="quick__txt">
                  <b>Tienda de Repuestos</b>
                  <small>Envío a todo Chile</small>
                </span>
                <ArrowUpRight size={17} className="quick__arrow" />
              </button>
              <button className="quick quick--me" type="button">
                <span className="quick__icon">
                  <User size={22} />
                </span>
                <span className="quick__txt">
                  <b>Mi Perfil</b>
                  <small>Videos e historial</small>
                </span>
                <ArrowUpRight size={17} className="quick__arrow" />
              </button>

              {tablet && (
                <div className="home__services">
                  <span className="mini-label">Servicios</span>
                  <div className="srv-grid">
                    <span className="srv">
                      <i className="srv__ic srv__ic--o">
                        <Wrench size={18} />
                      </i>
                      Reparación
                    </span>
                    <span className="srv">
                      <i className="srv__ic srv__ic--n">
                        <Droplets size={18} />
                      </i>
                      Mantención
                    </span>
                    <span className="srv">
                      <i className="srv__ic srv__ic--y">
                        <Flame size={18} />
                      </i>
                      Instalación
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {!tablet && <TabBar active="home" />}
        <LscFab />
      </div>
    </div>
  )
}

export function HomePreview({ scale = 0.6 }: { scale?: number }) {
  return (
    <PhoneFrame scale={scale}>
      <HomeScreen />
    </PhoneFrame>
  )
}
