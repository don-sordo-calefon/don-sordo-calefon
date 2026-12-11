import { useMemo, useState } from 'react'
import { Grid2X2, Plus, Search, ShoppingCart, Wrench } from 'lucide-react'
import { LscFab, Rail, StatusBar, TabBar } from '../mockups/Device'
import { clp, products } from '../../data/products'

type Variant = 'phone' | 'tablet'

const filters = [
  { id: 'todo', label: 'Todo', icon: Grid2X2 },
  { id: 'repuesto', label: 'Repuestos', icon: Wrench },
  { id: 'insumo', label: 'Insumos', icon: Plus },
  { id: 'kit', label: 'Kits', icon: ShoppingCart },
]

export function ShopScreen({ variant = 'phone' }: { variant?: Variant }) {
  const tablet = variant === 'tablet'
  const [cart, setCart] = useState<Record<string, number>>({})
  const [active, setActive] = useState('todo')

  const count = useMemo(() => Object.values(cart).reduce((a, b) => a + b, 0), [cart])
  const total = useMemo(
    () => products.reduce((sum, p) => sum + p.price * (cart[p.id] ?? 0), 0),
    [cart],
  )
  const add = (id: string) => setCart((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }))

  const list = active === 'todo' ? products : products.filter((p) => p.tag.toLowerCase().startsWith(active))

  return (
    <div className={`scr scr-shop ${tablet ? 'scr--tab' : ''}`}>
      <StatusBar />
      {tablet && <Rail active="shop" />}
      <div className="shop">
        <header className="shop__top">
          <div>
            <span className="mini-label">Tienda</span>
            <h2 className="shop__title">Repuestos</h2>
          </div>
          <span className="cartbtn">
            <ShoppingCart size={20} />
            {count > 0 && <i>{count}</i>}
          </span>
        </header>

        <div className="shop__search">
          <Search size={18} />
          <span>Buscar repuesto</span>
        </div>

        <div className="shop__filters">
          {filters.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`filter ${active === id ? 'is-active' : ''}`}
              onClick={() => setActive(id)}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>

        <div className="shop__content">
          <div className={`shop__grid ${tablet ? 'shop__grid--tab' : ''}`}>
            {list.map((p) => (
              <article className="prod" key={p.id}>
                <div className="prod__img">
                  <img src={p.img} alt={p.name} loading="lazy" />
                  <span className="prod__tag">{p.tag}</span>
                </div>
                <div className="prod__body">
                  <h4>{p.name}</h4>
                  <div className="prod__row">
                    <b>{clp(p.price)}</b>
                    <button
                      type="button"
                      className="prod__add"
                      onClick={() => add(p.id)}
                      aria-label={`Agregar ${p.name} al carrito`}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                  {cart[p.id] ? <span className="prod__count">{cart[p.id]} en el carrito</span> : null}
                </div>
              </article>
            ))}
          </div>

          {tablet && (
            <aside className="shop__cart">
              <span className="mini-label">Tu carrito</span>
              <div className="cartlist">
                {count === 0 && <p className="cartlist__empty">Aún no agregas repuestos.</p>}
                {products
                  .filter((p) => cart[p.id])
                  .map((p) => (
                    <div className="cartline" key={p.id}>
                      <span className="cartline__img">
                        <img src={p.img} alt="" />
                      </span>
                      <span className="cartline__txt">
                        <b>{p.name}</b>
                        <small>
                          {cart[p.id]} × {clp(p.price)}
                        </small>
                      </span>
                    </div>
                  ))}
              </div>
              <div className="carttotal">
                <span>Total</span>
                <b>{clp(total)}</b>
              </div>
              <button className="cartpay" type="button">
                <ShoppingCart size={18} /> Ir a pagar
              </button>
            </aside>
          )}
        </div>

        {!tablet && count > 0 && (
          <div className="cartbar">
            <span className="cartbar__count">{count}</span>
            <span className="cartbar__txt">
              <small>Total</small>
              <b>{clp(total)}</b>
            </span>
            <span className="cartbar__cta">Ver carrito</span>
          </div>
        )}

        {!tablet && <TabBar active="shop" />}
        {!tablet && count === 0 && <LscFab />}
      </div>
    </div>
  )
}
