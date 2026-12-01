import { motion } from 'framer-motion'
import { Link, useParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useFetch } from '../lib/hooks'
import { fmtDate } from '../lib/sentiment'
import { AnimatedNumber, Empty, Icon, PageHead, SentimentBadge, Skeleton, rise, stagger } from '../components/ui.jsx'
import { Donut, Legend } from '../components/Charts.jsx'

export default function ProductDetail() {
  const { id } = useParams()
  const { data, loading, error } = useFetch(() => api.get(`/api/products/${id}`), [id])
  if (loading) return <Skeleton h={300} style={{ borderRadius: 18 }} />
  if (error) return <div className="card"><Empty emoji="🔍" title="Product not found">{error} <Link to="/products" className="grad-text">Back to products</Link></Empty></div>
  const p = data.product
  const dist = { positive: p.positive, neutral: p.neutral, negative: p.negative }
  return (
    <>
      <PageHead title={p.name} subtitle={p.description || p.category || 'No description'}>
        <Link to="/products" className="btn ghost">← All products</Link>
        <Link to={`/analyze?product=${p.id}`} className="btn primary"><Icon name="zap" /> Analyze review</Link>
      </PageHead>
      <div className="grid g-main">
        <div className="card">
          <h3>Sentiment</h3>
          <Donut data={dist} />
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}><Legend data={dist} /></div>
        </div>
        <div className="grid" style={{ alignContent: 'start' }}>
          <div className="card stat"><div className="label">Total reviews</div><div className="value"><AnimatedNumber value={p.review_count} /></div></div>
          <div className="card stat"><div className="label">Sentiment score</div><div className="value"><AnimatedNumber value={p.score} decimals={1} /></div><div className="sub">−100 (all negative) to +100 (all positive)</div></div>
        </div>
      </div>
      <div className="card" style={{ marginTop: 18 }}>
        <h3>Recent reviews</h3>
        {data.recent_reviews.length === 0 ? <Empty emoji="💬" title="No reviews yet">Analyze a review and attach it to this product.</Empty> : (
          <motion.div variants={stagger} initial="hidden" animate="show">
            {data.recent_reviews.map((r) => (
              <motion.div variants={rise} className="review-item" key={r.id}>
                <SentimentBadge value={r.sentiment} />
                <div className="text">{r.text}<div className="meta">{fmtDate(r.created_at)}</div></div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </>
  )
}
