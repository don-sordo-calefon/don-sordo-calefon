import { Contrast, Eye, Hand, Smartphone, Type, MousePointerClick } from 'lucide-react'

const items = [
  {
    icon: Contrast,
    title: 'Contraste AA en todo',
    text: 'Azul marino sobre blanco y blanco sobre naranja. Ningún texto informativo baja de la relación 4.5:1 que exige WCAG 2.2.',
    metric: 'WCAG 2.2 AA',
  },
  {
    icon: MousePointerClick,
    title: 'Áreas táctiles de 56 px',
    text: 'Los botones están dimensionados para el pulgar, con separación mínima de 8 px para evitar toques equivocados.',
    metric: '56 × 56 px',
  },
  {
    icon: Type,
    title: 'Una frase por pantalla',
    text: 'Donde normalmente habría un párrafo, hay un ícono, una foto o un número. El texto nunca compite con el video.',
    metric: 'Texto mínimo',
  },
  {
    icon: Hand,
    title: 'Lengua de Señas a un toque',
    text: 'Un botón flotante abre videos explicativos en LSC desde cualquier pantalla, sin salir del flujo.',
    metric: '1 toque',
  },
  {
    icon: Eye,
    title: 'Respuesta visual en cada acción',
    text: 'Cada toque devuelve color, ícono y un mensaje breve. Ninguna confirmación depende de un sonido.',
    metric: '0 audio',
  },
  {
    icon: Smartphone,
    title: 'Navegación con el pulgar',
    text: 'Barra inferior fija en celular y barra lateral en tablet. Las acciones importantes siempre quedan al alcance de la mano.',
    metric: 'Mobile-first',
  },
]

export function Accessibility() {
  return (
    <section className="section section--cream" id="accesibilidad">
      <div className="wrap">
        <span className="eyebrow">05 — Accesibilidad</span>
        <h2 className="h2">
          Reglas que <em>no se negocian.</em>
        </h2>
        <p className="lead">
          La accesibilidad no aparece como una sección aparte del producto. Está en el tamaño de
          cada botón, en el contraste de cada etiqueta y en la decisión de no pedir ni una palabra
          escrita.
        </p>

        <div className="acc__grid">
          {items.map(({ icon: Icon, title, text, metric }) => (
            <article className="acc" key={title}>
              <span className="acc__ic">
                <Icon size={21} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
              <span className="acc__metric">{metric}</span>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
