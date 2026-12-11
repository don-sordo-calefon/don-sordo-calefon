import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import { caseBlocks, casePlainText } from '../../data/caseText'

export function PortfolioText() {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(casePlainText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="section" id="texto">
      <div className="wrap">
        <div className="portfolio">
          <aside className="portfolio__aside">
            <span className="eyebrow">06 — Texto para el portafolio</span>
            <h2 className="h2">
              Lo que se cuenta <em>cuando se presenta.</em>
            </h2>
            <p className="lead" style={{ fontSize: 15 }}>
              Un texto listo para publicar en Behance, en el sitio personal o en una postulación:
              problema, decisión de diseño y por qué el proyecto importa.
            </p>

            <div className="portfolio__meta">
              <div>
                <span>Rol</span>
                <b>UX/UI Design</b>
              </div>
              <div>
                <span>Plataforma</span>
                <b>iOS · Android</b>
              </div>
              <div>
                <span>Enfoque</span>
                <b>Accesibilidad visual</b>
              </div>
              <div>
                <span>Alcance</span>
                <b>5 pantallas + sistema</b>
              </div>
            </div>

            <button className="btn btn--primary copybtn" type="button" onClick={copy}>
              {copied ? (
                <>
                  <Check size={17} /> Texto copiado
                </>
              ) : (
                <>
                  <Copy size={17} /> Copiar texto
                </>
              )}
            </button>
          </aside>

          <article className="article">
            {caseBlocks.map((block, i) => {
              if (block.type === 'h3') return <h3 key={i}>{block.text}</h3>
              if (block.type === 'quote')
                return (
                  <blockquote key={i}>
                    “{block.text}”
                    <span>{block.source}</span>
                  </blockquote>
                )
              return <p key={i}>{block.text}</p>
            })}
          </article>
        </div>
      </div>
    </section>
  )
}
