import assert from 'node:assert/strict'
import { normalizeStoreOrder } from '../server/store-rules'

const products = [
  { id: 'termocupla', name: 'Termocupla', price: 12990, stock: 5 },
  { id: 'valvula', name: 'Válvula', price: 24990, stock: 0 },
]
const order = normalizeStoreOrder([{ id: 'termocupla', cantidad: 2 }, { id: 'termocupla', cantidad: 1 }], products)
assert.equal(order.amount, 38_970)
assert.equal(order.quantities.get('termocupla'), 3)
assert.equal(order.lines.length, 2)
assert.throws(() => normalizeStoreOrder([{ id: 'termocupla', cantidad: 6 }], products), /Stock insuficiente/)
assert.throws(() => normalizeStoreOrder([{ id: 'valvula', cantidad: 1 }], products), /Stock insuficiente/)
assert.throws(() => normalizeStoreOrder([{ id: 'termocupla', cantidad: 0 }], products), /no válidos/)
console.log('OK: carrito CLP correcto; agrega duplicados; bloquea stock insuficiente y cantidades inválidas.')
