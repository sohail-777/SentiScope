import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth.jsx'
import { useFetch } from '../lib/hooks'
import { fmtDate, pct } from '../lib/sentiment'
import { AnimatedNumber, Empty, Icon, PageHead, SentimentBadge, Skeleton, rise, stagger } from '../components/ui.jsx'
import { Donut, Legend, TrendChart } from '../components/Charts.jsx'

export default function Dashboard() {
  const { user } = useAuth()
  const stats = useFetch(() => api.get('/api/analytics/overview', { days: 14 }), [])
  const recent = useFetch(() => api.get('/api/reviews', { per_page: 6 }), [])
  const products = useFetch(() => api.get('/api/products'), [])
  const d = stats.data
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'

  const cards = d && [
    { label: 'Reviews (14 days)', icon: 'layers', value: d.total, sub: 'analyzed' },
    { label: 'Positive share', icon: 'check', value: pct(d.distribution.positive, d.total), suffix: '%', sub: `${d.distribution.positive} positive reviews` },
    { label: 'Sentiment score', icon: 'chart', value: d.sentiment_score, decimals: 1, sub: 'positive minus negative' },
    { label: 'Products tracked', icon: 'box', value: products.data?.products.length ?? 0, sub: 'in your catalog' },
  ]

  return (
    <>
      <PageHead title={<>{greet}, <span className="grad-text">{user.username}</span> 👋</>} subtitle="Here is how your customers feel lately.">
        <Link to="/analyze" className="btn primary"><Icon name="zap" /> New analysis</Link>
      </PageHead>

      <motion.div className="grid g4" variants={stagger} initial="hidden" animate="show">
        {!d ? [0, 1, 2, 3].map((i) => <Skeleton key={i} h={118} style={{ borderRadius: 18 }} />) : cards.map((c) => (
          <motion.div key={c.label} variants={rise} whileHover={{ y: -4 }} className="card stat">
            <div className="label"><Icon name={c.icon} /> {c.label}</div>
            <div className="value"><AnimatedNumber value={c.value} decimals={c.decimals || 0} suffix={c.suffix || ''} /></div>
            <div className="sub">{c.sub}</div>
          </motion.div>
        ))}
      </motion.div>

      <div className="grid g-main" style={{ marginTop: 18 }}>
        <div className="card">
          <h3>Sentiment trend · last 14 days</h3>
          {!d ? <Skeleton h={230} /> : d.total === 0 ? <Empty emoji="📈" title="No data yet">Analyze a few reviews to see your trend.</Empty> : (
            <><TrendChart trend={d.trend} /><Legend data={d.distribution} /></>
          )}
        </div>
        <div className="card">
          <h3>Distribution</h3>
          {!d ? <Skeleton h={190} /> : <Donut data={d.distribution} />}
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3>Latest reviews</h3>
          <Link to="/history" className="muted small">View all →</Link>
        </div>
        {recent.loading ? <Skeleton h={160} /> : recent.data.reviews.length === 0 ? (
          <Empty emoji="✍️" title="Nothing analyzed yet"><Link to="/analyze" className="grad-text">Analyze your first review</Link></Empty>
        ) : (
          <motion.div variants={stagger} initial="hidden" animate="show">
            {recent.data.reviews.map((r) => (
              <motion.div variants={rise} className="review-item" key={r.id}>
                <SentimentBadge value={r.sentiment} />
                <div className="text">{r.text.length > 160 ? r.text.slice(0, 160) + '…' : r.text}
                  <div className="meta"><span>{fmtDate(r.created_at)}</span>{r.product_name && <span>📦 {r.product_name}</span>}</div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </>
  )
}
