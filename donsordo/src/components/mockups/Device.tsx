import type { CSSProperties, ReactNode } from 'react'
import {
  BatteryFull,
  Hand,
  Home as HomeIcon,
  Settings,
  ShoppingBag,
  Signal,
  User,
  Video,
  Wifi,
} from 'lucide-react'

type FrameProps = {
  children: ReactNode
  scale?: number
  className?: string
}

export function PhoneFrame({ children, scale, className = '' }: FrameProps) {
  return (
    <div
      className={`phone ${className}`}
      style={scale ? ({ '--s': scale } as CSSProperties) : undefined}
    >
      <div className="phone__body">
        <div className="phone__screen">{children}</div>
        <div className="phone__island" />
        <span className="phone__btn phone__btn--a" />
        <span className="phone__btn phone__btn--b" />
        <span className="phone__btn phone__btn--c" />
      </div>
    </div>
  )
}

export function TabletFrame({ children, scale, className = '' }: FrameProps) {
  return (
    <div
      className={`tablet ${className}`}
      style={scale ? ({ '--s': scale } as CSSProperties) : undefined}
    >
      <div className="tablet__body">
        <div className="tablet__screen">{children}</div>
        <span className="tablet__cam" />
      </div>
    </div>
  )
}

export function StatusBar({ dark = false }: { dark?: boolean }) {
  return (
    <div className={`statusbar ${dark ? 'statusbar--dark' : ''}`}>
      <span className="statusbar__time">9:41</span>
      <span className="statusbar__icons">
        <Signal size={13} strokeWidth={2.6} />
        <Wifi size={13} strokeWidth={2.6} />
        <BatteryFull size={17} strokeWidth={2} />
      </span>
    </div>
  )
}

const tabs = [
  { id: 'home', label: 'Inicio', icon: HomeIcon },
  { id: 'record', label: 'Grabar', icon: Video },
  { id: 'shop', label: 'Tienda', icon: ShoppingBag },
  { id: 'profile', label: 'Perfil', icon: User },
]

export function TabBar({ active }: { active: string }) {
  return (
    <nav className="tabbar" aria-label="Navegación principal">
      {tabs.map(({ id, label, icon: Icon }) => (
        <span key={id} className={`tabbar__item ${active === id ? 'is-active' : ''}`}>
          <span className="tabbar__icon">
            <Icon size={21} strokeWidth={2.2} />
          </span>
          <span className="tabbar__label">{label}</span>
        </span>
      ))}
    </nav>
  )
}

const railItems = [
  { id: 'home', icon: HomeIcon },
  { id: 'record', icon: Video },
  { id: 'shop', icon: ShoppingBag },
  { id: 'profile', icon: User },
  { id: 'config', icon: Settings },
]

export function Rail({ active }: { active: string }) {
  return (
    <aside className="rail">
      <span className="rail__logo">
        <img src={new URL('../../assets/avatar.png', import.meta.url).href} alt="" />
      </span>
      <div className="rail__items">
        {railItems.map(({ id, icon: Icon }) => (
          <span key={id} className={`rail__item ${active === id ? 'is-active' : ''}`}>
            <Icon size={21} strokeWidth={2.2} />
          </span>
        ))}
      </div>
      <span className="rail__lsc">
        <Hand size={20} />
      </span>
    </aside>
  )
}

export function LscFab() {
  return (
    <span className="lscfab" aria-hidden="true">
      <Hand size={20} strokeWidth={2.2} />
    </span>
  )
}
