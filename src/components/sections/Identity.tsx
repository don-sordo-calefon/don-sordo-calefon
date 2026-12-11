import character from '../../assets/character-cut.png'
import logo from '../../assets/logo.png'
import avatar from '../../assets/avatar.png'
import badge from '../../assets/badge.png'
import dsicon from '../../assets/dsicon.png'

export function Identity() {
  return (
    <section className="section section--cream" id="identidad">
      <div className="wrap">
        <span className="eyebrow">03 — Identidad</span>
        <h2 className="h2">
          Un personaje que entra <em>por los ojos.</em>
        </h2>
        <p className="lead">
          Don Sordo es un técnico caricaturesco, de sonrisa ancha y overol azul, que sostiene una
          llave inglesa y un calefón. La marca mezcla azul marino de confianza con naranja de
          acción, y deja el blanco para que el video y los precios no compitan con nada.
        </p>

        <div className="identity__grid">
          <article className="idcard idcard--logo">
            <div className="idcard__label">
              Logotipo troquelado <b>Versión principal</b>
            </div>
            <div className="idcard__logo">
              <img src={logo} alt="Logotipo de Don Sordo Calefón" />
            </div>
          </article>

          <article className="idcard idcard--char">
            <div className="idcard__label">
              Personaje <b>3D caricaturesco</b>
            </div>
            <span className="idcard__ring" />
            <img src={character} alt="Personaje de Don Sordo" />
          </article>

          <article className="idcard idcard--avatar">
            <div className="idcard__label">
              Avatar y favicon <b>Uso digital</b>
            </div>
            <div className="idcard__avatars">
              <img src={avatar} alt="Avatar de Don Sordo" width={104} height={104} />
              <img src={badge} alt="Insignia circular de Don Sordo" width={104} height={104} />
              <img src={dsicon} alt="Ícono DS" width={72} height={72} />
            </div>
            <p className="palette-note" style={{ marginTop: 18 }}>
              El rostro funciona a 32 px en la barra de navegación y en la notificación del técnico.
            </p>
          </article>

          <article className="idcard idcard--palette">
            <div className="idcard__label">
              Paleta <b>3 colores</b>
            </div>
            <div className="palette">
              <div className="swatch swatch--navy">
                <b>Azul marino</b>
                #071A33
              </div>
              <div className="swatch swatch--orange">
                <b>Naranja</b>
                #FF6B1A
              </div>
              <div className="swatch swatch--white">
                <b>Blanco</b>
                #FFFFFF
              </div>
            </div>
            <p className="palette-note">
              El azul sostiene la confianza del oficio, el naranja marca cada acción y el blanco
              deja respirar los videos y los precios.
            </p>
          </article>

          <article className="idcard idcard--type">
            <div className="idcard__label">
              Tipografía <b>Outfit + Plus Jakarta Sans</b>
            </div>
            <div className="type-demo">
              <div>
                <h3>Aa</h3>
                <p>Outfit · títulos y botones</p>
              </div>
              <div>
                <span className="type-body">Aa</span>
                <p>Plus Jakarta Sans · texto y datos</p>
              </div>
            </div>
            <div className="type-row">
              <span>
                Botón principal <b>18 px / 700</b>
              </span>
              <span>
                Precio en pantalla <b>64 px / 800</b>
              </span>
              <span>
                Etiqueta <b>9 px / mono</b>
              </span>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
