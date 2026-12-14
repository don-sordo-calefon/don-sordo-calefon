import avatar from '../../assets/avatar.png'

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer__top">
          <div className="footer__brand">
            <img src={avatar} alt="" />
            <div>
              <b>Don Sordo Calefón</b>
              <span>Servicio técnico · Chile</span>
            </div>
          </div>

          <p className="footer__note">
            Caso de estudio conceptual de UX/UI. La marca, el personaje y las cinco pantallas
            forman parte de un portafolio de diseño.
          </p>

          <div className="hero__ctas">
            <a className="btn btn--ghost btn--sm" href="#pantallas">
              Ver pantallas
            </a>
            <a className="btn btn--primary btn--sm" href="#texto">
              Leer el caso
            </a>
          </div>
        </div>

        <div className="footer__bottom">
          <span>© 2026 Don Sordo Calefón</span>
          <span>Diseñado en Chile · Lengua de Señas Chilena</span>
        </div>
      </div>
    </footer>
  )
}
