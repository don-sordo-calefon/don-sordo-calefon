import avatar from '../../assets/avatar.png'

const links = [
  { href: '#proyecto', label: 'Proyecto' },
  { href: '#identidad', label: 'Identidad' },
  { href: '#pantallas', label: 'Pantallas' },
  { href: '#accesibilidad', label: 'Accesibilidad' },
  { href: '#texto', label: 'Texto' },
]

export function Nav() {
  return (
    <header className="nav">
      <div className="nav__inner">
        <a className="nav__brand" href="#top" aria-label="Don Sordo Calefón, ir al inicio">
          <span className="nav__avatar">
            <img src={avatar} alt="" />
          </span>
          <span className="nav__name">
            Don Sordo
            <span>Calefón · Chile</span>
          </span>
        </a>

        <nav className="nav__links" aria-label="Secciones del caso">
          {links.map((l) => (
            <a key={l.href} className="nav__link" href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>

        <a className="nav__tag nav__tag--app" href="/cliente">
          <i /> Probar la app
        </a>
      </div>
    </header>
  )
}
