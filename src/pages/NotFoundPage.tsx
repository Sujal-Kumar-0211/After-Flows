import { Link } from 'react-router-dom'
import { ArrowUpRight, Home } from 'lucide-react'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

export function NotFoundPage() {
  useDocumentTitle('Page not found')
  return (
    <section className="not-found">
      <div className="container">
        <span className="eyebrow">404 · off the map</span>
        <h1>
          This page
          <br />
          <em>went quiet.</em>
        </h1>
        <p>
          The link may be old, or the page may have moved. The studio is still
          exactly where you left it.
        </p>
        <div className="not-found-actions">
          <Link className="button button-dark" to="/">
            <Home size={15} /> Back home
          </Link>
          <Link className="button button-ghost" to="/studio">
            Open Studio <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  )
}
