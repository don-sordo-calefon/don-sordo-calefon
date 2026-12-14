import { CircleCheck, Eye, Hand, MessageSquareOff, PhoneOff, Video, Wallet } from 'lucide-react'

const problems = [
  {
    icon: PhoneOff,
    title: 'La llamada que no puede hacer',
    text: 'El primer contacto del rubro es telefónico. Sin voz, la conversación termina antes de empezar.',
  },
  {
    icon: MessageSquareOff,
    title: 'El audio que no puede escuchar',
    text: 'Los presupuestos llegan como nota de voz y se pierden entre mensajes que nadie traduce.',
  },
  {
    icon: Wallet,
    title: 'El precio que no puede discutir',
    text: 'Sin una referencia visual, aceptar un cobro es confiar a ciegas en un número dictado por teléfono.',
  },
]

const steps = [
  {
    icon: Video,
    title: 'El cliente graba la falla',
    text: 'Abre la cámara desde el botón principal y muestra el calefón.',
  },
  {
    icon: Eye,
    title: 'Don Sordo ve el video',
    text: 'El panel del técnico recibe el video con el nombre y la hora.',
  },
  {
    icon: Hand,
    title: 'Responde en Lengua de Señas',
    text: 'Graba la explicación y elige el precio con botones grandes.',
  },
  {
    icon: CircleCheck,
    title: 'Acepta con un toque',
    text: 'El presupuesto se ve enorme en pantalla y se confirma en verde.',
  },
]

export function Problem() {
  return (
    <>
      <section className="section section--cream" id="proyecto">
        <div className="wrap">
          <div className="problem">
            <div>
              <span className="eyebrow">01 — El problema</span>
              <h2 className="h2">
                Pedir un técnico no debería depender de <em>oír.</em>
              </h2>
              <p className="lead">
                En Chile, contratar una reparación casi siempre empieza con una llamada. Para una
                persona sorda, esa llamada no existe: depende de un familiar oyente, de un mensaje
                que nadie responde o de un audio que no puede escuchar.
              </p>
              <p className="lead">
                El calefón es un problema urgente y doméstico. Cuando falla, no hay tiempo para
                traducir.
              </p>
            </div>

            <div>
              <div className="problem__list">
                {problems.map(({ icon: Icon, title, text }) => (
                  <article className="pcard" key={title}>
                    <span className="pcard__icon">
                      <Icon size={22} />
                    </span>
                    <div>
                      <h3>{title}</h3>
                      <p>{text}</p>
                    </div>
                  </article>
                ))}
              </div>
              <div className="problem__answer">
                <i>
                  <Video size={24} />
                </i>
                <div>
                  <b>Todo el servicio cabe en un video.</b>
                  <span>Grabar, cotizar y aceptar con los ojos.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <span className="eyebrow">02 — El flujo</span>
          <h2 className="h2">Cuatro pasos, cero texto.</h2>
          <p className="lead">
            La app reemplaza la conversación telefónica por un intercambio de videos. Cada paso se
            resuelve con una cámara, un ícono o un número.
          </p>

          <div className="flow">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <div className="fstep" key={title}>
                <div className="fstep__ic">
                  <Icon size={30} strokeWidth={1.7} />
                </div>
                <span className="fstep__num">Paso 0{i + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
