import type { ReactNode } from 'react'
import { Smartphone, Tablet, Check } from 'lucide-react'
import { PhoneFrame, TabletFrame } from '../mockups/Device'
import { HomeScreen } from '../screens/HomeScreen'
import { RecordScreen } from '../screens/RecordScreen'
import { QuoteScreen } from '../screens/QuoteScreen'
import { ShopScreen } from '../screens/ShopScreen'
import { TechScreen } from '../screens/TechScreen'

type BlockProps = {
  id: string
  number: string
  tag: string
  title: string
  lead: string
  phone: ReactNode
  tablet: ReactNode
  phoneNote: string
  tabletNote: string
  decisions: string[]
}

function ScreenBlock({
  id,
  number,
  tag,
  title,
  lead,
  phone,
  tablet,
  phoneNote,
  tabletNote,
  decisions,
}: BlockProps) {
  return (
    <article className="screen-block" id={id}>
      <div className="screen-block__head">
        <span className="screen-block__num">{number}</span>
        <div>
          <span className="screen-block__tag">{tag}</span>
          <h3 className="screen-block__title">{title}</h3>
        </div>
        <p className="screen-block__lead">{lead}</p>
      </div>

      <div className="screen-block__stage">
        <div className="device">
          <PhoneFrame>{phone}</PhoneFrame>
          <span className="device__caption">
            <Smartphone size={12} /> Celular · 390 × 844
          </span>
        </div>

        <div className="device">
          <TabletFrame>{tablet}</TabletFrame>
          <span className="device__caption">
            <Tablet size={12} /> Tablet · 1024 × 768
          </span>
        </div>

        <div className="screen-notes">
          <div className="note">
            <h4>
              <Smartphone size={14} /> En celular
            </h4>
            <p>{phoneNote}</p>
          </div>
          <div className="note">
            <h4>
              <Tablet size={14} /> En tablet
            </h4>
            <p>{tabletNote}</p>
          </div>
          <div className="note note--decisions">
            <h4>Decisiones de diseño</h4>
            <ul className="note__list">
              {decisions.map((d) => (
                <li key={d}>
                  <Check size={13} /> {d}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </article>
  )
}

export function ScreensSection() {
  return (
    <section className="section screens" id="pantallas">
      <div className="wrap">
        <div className="screens__head">
          <div>
            <span className="eyebrow">04 — Las pantallas</span>
            <h2 className="h2" style={{ marginBottom: 12 }}>
              Cinco pantallas, <em>una sola mano.</em>
            </h2>
            <p className="lead" style={{ marginBottom: 0 }}>
              La app se usa de pie, frente al calefón, muchas veces con una mano. Por eso los
              controles viven abajo, los precios ocupan el centro y el video manda.
            </p>
          </div>
          <div className="screens__legend">
            <span>
              <i /> Celular
            </span>
            <span>
              <i /> Tablet
            </span>
          </div>
        </div>

        <ScreenBlock
          id="pantalla-inicio"
          number="01"
          tag="Punto de entrada"
          title="Inicio"
          lead="La pantalla que decide en tres segundos: grabar el problema o comprar el repuesto."
          phone={<HomeScreen />}
          tablet={<HomeScreen variant="tablet" />}
          phoneNote="Una columna con saludo, tarjeta del técnico y el botón naranja a todo el ancho. La barra inferior deja Inicio, Grabar, Tienda y Perfil al alcance del pulgar, y la ayuda en LSC flota sobre ella."
          tabletNote="La barra inferior se convierte en una barra lateral de iconos. El contenido se abre en dos columnas: la tarjeta de solicitud a la izquierda y los accesos a Tienda y Perfil a la derecha. El botón principal crece a 86 px de alto."
          decisions={[
            'Botón principal de 74 px con icono de cámara y texto en 18 px.',
            'Accesos directos a Tienda de Repuestos y Mi Perfil con icono y etiqueta.',
            'Ayuda en Lengua de Señas a un toque desde cualquier pantalla.',
          ]}
        />

        <ScreenBlock
          id="pantalla-grabacion"
          number="02"
          tag="Captura visual"
          title="Solicitud en video"
          lead="La cámara primero: nada que leer antes de grabar."
          phone={<RecordScreen />}
          tablet={<RecordScreen variant="tablet" />}
          phoneNote="Visor oscuro a pantalla completa con esquinas naranjas y un botón rojo de 92 px. El único texto es “Graba el problema de tu calefón”. El contador y la onda confirman que está grabando; al detener aparece el botón de enviar."
          tabletNote="La cámara pasa a la izquierda y se suma un panel de instrucciones con tres pasos ilustrados. El botón de grabación queda junto al temporizador, con más aire para leer."
          decisions={[
            'Grabación en un toque, sin formularios ni permisos extra.',
            'Feedback en vivo con punto rojo, onda de audio y contador.',
            'Una sola instrucción de texto por pantalla.',
          ]}
        />

        <ScreenBlock
          id="pantalla-cotizacion"
          number="03"
          tag="Respuesta visual"
          title="Cotización"
          lead="El video explica; el número decide."
          phone={<QuoteScreen />}
          tablet={<QuoteScreen variant="tablet" />}
          phoneNote="Arriba, el video de Don Sordo con sello LSC y barra de avance. Al centro, $45.000 en 64 px sobre una tarjeta blanca con tres íconos: repuesto, tiempo y garantía. Abajo, el botón verde de aceptar y el rojo de rechazar."
          tabletNote="Video grande a la izquierda, precio y acciones a la derecha. El monto sube a 84 px, los botones crecen y la ayuda en LSC se mantiene en la esquina."
          decisions={[
            'Precio como protagonista, sin letra chica alrededor.',
            'Verde acepta y rojo rechaza: convención que no necesita explicación.',
            'Confirmación visual con calendario cuando el presupuesto se acepta.',
          ]}
        />

        <ScreenBlock
          id="pantalla-tienda"
          number="04"
          tag="Compra"
          title="Tienda de repuestos"
          lead="Un catálogo que se entiende sin leer."
          phone={<ShopScreen />}
          tablet={<ShopScreen variant="tablet" />}
          phoneNote="Dos columnas de productos con foto sobre fondo blanco, etiqueta, precio grande y botón “+” naranja. El carrito suma en vivo y aparece una barra con el total justo sobre la navegación."
          tabletNote="Grilla de cuatro productos más un panel de carrito a la derecha con líneas, total y botón de pago. La barra lateral reemplaza a la navegación inferior."
          decisions={[
            'Foto limpia y sin descripciones largas.',
            'Precio en 17 px: el dato más grande de cada tarjeta.',
            'Botón “+” de 32 px con confirmación de cantidad en el carrito.',
          ]}
        />

        <ScreenBlock
          id="pantalla-tecnico"
          number="05"
          tag="Operación"
          title="Panel del técnico"
          lead="El otro lado del video: ver, responder y cotizar."
          phone={<TechScreen />}
          tablet={<TechScreen variant="tablet" />}
          phoneNote="Lista de videos nuevos con miniatura, nombre y tiempo. El botón “Responder con Video” abre la grabación en LSC y el selector de precio ofrece $10.000, $20.000, $50.000 y Otro en botones de 56 px."
          tabletNote="Vista maestro-detalle: la lista queda a la izquierda, el reproductor ocupa el centro y la botonera de precios se ordena en una fila de cuatro."
          decisions={[
            'Precios predefinidos para responder en segundos.',
            'Estado “En línea” visible para que el cliente sepa que habrá respuesta.',
            'Confirmación “Cotización enviada” después de cada envío.',
          ]}
        />
      </div>
    </section>
  )
}
