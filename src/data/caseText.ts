export type Block =
  | { type: 'p'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'quote'; text: string; source: string }

export const caseBlocks: Block[] = [
  {
    type: 'p',
    text: 'Un calefón que no enciende es una urgencia doméstica. En Chile, resolverla suele empezar con una llamada: el técnico pregunta qué pasa, cuánto cuesta y cuándo puede ir. Para miles de personas sordas, esa conversación no existe. El problema no es el calefón; es el canal.',
  },
  {
    type: 'p',
    text: 'Don Sordo Calefón nació de esa brecha. Su dueño es sordo, conoce el oficio y sabe que la comunidad sorda no necesita caridad: necesita un servicio que hable su idioma. Diseñé la app completa alrededor de una idea simple: si el problema se ve, la solución también puede verse.',
  },
  { type: 'h3', text: 'Video en lugar de voz, números en lugar de letra chica' },
  {
    type: 'p',
    text: 'Cada flujo reemplaza una llamada por un video. El cliente graba la falla con un toque; Don Sordo la recibe en su panel y responde con una explicación en Lengua de Señas Chilena. El presupuesto no llega como un párrafo: llega como $45.000 en 64 píxeles, con dos botones que no admiten dudas, verde para aceptar y rojo para rechazar.',
  },
  {
    type: 'p',
    text: 'La tienda sigue la misma lógica. Fotos limpias, precio grande y un “+” para agregar. Nadie tiene que leer una ficha técnica para comprar una termocupla.',
  },
  {
    type: 'quote',
    text: 'La accesibilidad no fue una capa al final. Fue el brief.',
    source: 'Diseño Don Sordo Calefón',
  },
  { type: 'h3', text: 'Decisiones que se notan en la mano' },
  {
    type: 'p',
    text: 'El pulgar manda. En celular, las acciones viven en la barra inferior y en botones de 56 píxeles como mínimo. En tablet, la navegación se mueve a una barra lateral y el contenido se abre en dos columnas para aprovechar el espacio. El botón de ayuda en Lengua de Señas flota sobre todo el sistema, porque la pregunta “¿cómo funciona?” tiene que resolverse sin salir de la pantalla.',
  },
  {
    type: 'p',
    text: 'El texto se redujo a lo indispensable. Donde normalmente habría un párrafo, hay un ícono de calefón, una cámara o un número. El color carga el significado: naranja para actuar, verde para aceptar, rojo para detener. Y el contraste cumple AA en todas las combinaciones.',
  },
  { type: 'h3', text: 'Por qué importa' },
  {
    type: 'p',
    text: 'Para una persona oyente, pedir un presupuesto por video es una comodidad. Para una persona sorda, es la diferencia entre resolver el problema solo o esperar a que alguien más llame. Ese cambio es el centro del proyecto: devolver autonomía a una tarea que debería ser cotidiana.',
  },
  {
    type: 'p',
    text: 'Don Sordo Calefón también dice algo sobre el oficio. La sordera del técnico no es una limitación del servicio: es la razón por la que el servicio entiende a su cliente. Un negocio dirigido por una persona sorda puede atender mejor a la comunidad sorda que cualquier competencia que solo ofrece un teléfono.',
  },
  {
    type: 'p',
    text: 'El resultado son cinco pantallas que se explican solas, un personaje que recibe con una sonrisa y una promesa concreta: nadie tiene que oír para que su calefón vuelva a funcionar.',
  },
]

export const casePlainText = caseBlocks
  .map((b) => (b.type === 'quote' ? `“${b.text}” — ${b.source}` : b.text))
  .join('\n\n')
