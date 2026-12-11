export type Product = {
  id: string
  name: string
  price: number
  img: string
  tag: string
}

export const products: Product[] = [
  {
    id: 'termocupla',
    name: 'Termocupla universal',
    price: 12990,
    img: '/manus-storage/public/async-images/gGUPZFS3U9WK4uWeDCuPpG/image-1.webp',
    tag: 'Repuesto',
  },
  {
    id: 'valvula',
    name: 'Válvula de seguridad',
    price: 24990,
    img: '/manus-storage/public/async-images/gGUPZFS3U9WK4uWeDCuPpG/image-2.webp',
    tag: 'Repuesto',
  },
  {
    id: 'kit',
    name: 'Kit de instalación',
    price: 18990,
    img: '/manus-storage/public/async-images/gGUPZFS3U9WK4uWeDCuPpG/image-3.webp',
    tag: 'Kit',
  },
  {
    id: 'anodo',
    name: 'Ánodo de magnesio',
    price: 9990,
    img: '/manus-storage/public/async-images/gGUPZFS3U9WK4uWeDCuPpG/image-4.webp',
    tag: 'Insumo',
  },
]

export const clp = (value: number) => '$' + value.toLocaleString('es-CL')
