import { useState } from 'react'
import { motion } from 'framer-motion'
import { api } from '../lib/api'
import { useFetch } from '../lib/hooks'
import { ORDER, SENTIMENTS, pct } from '../lib/sentiment'
import { AnimatedNumber, Empty, PageHead, Skeleton, Tabs, rise, stagger } from '../components/ui.jsx'
import { BarList, Donut, Legend, TrendChart } from '../components/Charts.jsx'

export default function Insights() {
  const [days, setDays] = useState(30)
  const [product, setProduct] = useState('')
  const products = useFetch(() => api.get('/api/products'), [])
  const { data: d, loading } = useFetch(() => api.get('/api/analytics/overview', { days, product_id: product }), [days, product])

  return (
    <>
      <PageHead title="Insights" subtitle="Trends, keywords and product comparisons.">
        <select className="input" style={{ width: 'auto' }} value={product} onChange={(e) => setProduct(e.target.value)}>
          <option value="">All products</option>
          {products.data?.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <Tabs id="range" value={days} onChange={setDays} options={[{ value: 7, label: '7 days' }, { value: 30, label: '30 days' }, { value: 90, label: '90 days' }]} />
      </PageHead>

      {loading && !d ? <Skeleton h={400} style={{ borderRadius: 18 }} /> : d.total === 0 ? (
        <div className="card"><Empty emoji="🧭" title="No data in this range">Analyze reviews or widen the time range.</Empty></div>
      ) : (
        <motion.div key={`${days}-${product}`} variants={stagger} initial="hidden" animate="show" className="grid">
          <div className="grid g4">
            {[['Reviews', d.total, 0, ''], ['Positive', pct(d.distribution.positive, d.total), 0, '%'], ['Negative', pct(d.distribution.negative, d.total), 0, '%'], ['Avg. confidence', d.average_confidence * 100, 1, '%']].map(([l, v, dec, suf]) => (
              <motion.div variants={rise} className="card stat" key={l}><div className="label">{l}</div><div className="value"><AnimatedNumber value={v} decimals={dec} suffix={suf} /></div></motion.div>
            ))}
          </div>
          <motion.div variants={rise} className="grid g-main">
            <div className="card"><h3>Sentiment over time</h3><TrendChart trend={d.trend} /><Legend data={d.distribution} /></div>
            <div className="card"><h3>Overall mix</h3><Donut data={d.distribution} /><div style={{ marginTop: 14 }}><Legend data={d.distribution} /></div></div>
          </motion.div>
          <motion.div variants={rise} className="card">
            <h3>Most mentioned words</h3>
            <div className="grid g3">
              {ORDER.map((k) => (
                <div className="kw-col" key={k}>
                  <h4 style={{ color: SENTIMENTS[k].color }}>{SENTIMENTS[k].emoji} {SENTIMENTS[k].label}</h4>
                  {d.keywords[k].length === 0 ? <p className="muted small">No reviews</p> : d.keywords[k].map((w) => <div className="kw-row" key={w.word}><span>{w.word}</span><b className="muted">{w.count}</b></div>)}
                </div>
              ))}
            </div>
          </motion.div>
          {d.by_product.length > 0 && (
            <motion.div variants={rise} className="card">
              <h3>Product comparison (sentiment score)</h3>
              <BarList items={d.by_product.map((p) => ({ label: `${p.name} · ${p.total} reviews`, value: Math.max(p.score + 100, 0), right: `${p.score > 0 ? '+' : ''}${p.score}`, color: p.score >= 0 ? SENTIMENTS.positive.color : SENTIMENTS.negative.color }))} max={200} />
            </motion.div>
          )}
        </motion.div>
      )}
    </>
  )
}
