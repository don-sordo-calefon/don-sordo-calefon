export type StoreLineInput = { id: string; cantidad: number }
export type StoreProduct = { id: string; name: string; price: number; stock: number }
export type StoreLine = { id: string; nombre: string; precio: number; cantidad: number }

export function normalizeStoreOrder(items: StoreLineInput[], products: StoreProduct[]) {
  if (!items.length || items.length > 30) throw new Error('Carrito vacío o demasiado grande')
  const byId = new Map(products.map((product) => [String(product.id), product]))
  const quantities = new Map<string, number>()
  const lines: StoreLine[] = []
  for (const item of items) {
    const product = byId.get(String(item.id || ''))
    const quantity = Math.floor(Number(item.cantidad))
    if (!product || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) throw new Error('Producto o cantidad no válidos')
    quantities.set(product.id, (quantities.get(product.id) || 0) + quantity)
    lines.push({ id: product.id, nombre: product.name, precio: Number(product.price), cantidad: quantity })
  }
  for (const [id, quantity] of quantities) {
    const product = byId.get(id)
    if (!product || Number(product.stock) < quantity) throw new Error('Stock insuficiente para completar el pedido')
  }
  const amount = lines.reduce((sum, line) => sum + line.precio * line.cantidad, 0)
  if (!Number.isSafeInteger(amount) || amount < 50 || amount > 50_000_000) throw new Error('Monto no válido para pagar en CLP')
  return { lines, quantities, amount }
}
