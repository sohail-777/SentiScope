import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../lib/api'
import { useFetch } from '../lib/hooks'
import { useToast } from '../lib/toast.jsx'
import { SAMPLES, fmtDate } from '../lib/sentiment'
import { Icon, PageHead, ResultCard, SentimentBadge, Spinner, stagger, rise } from '../components/ui.jsx'

export default function Analyze() {
  const [params] = useSearchParams()
  const toast = useToast()
  const [text, setText] = useState('')
  const [productId, setProductId] = useState(params.get('product') || '')
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const products = useFetch(() => api.get('/api/products'), [])
  const recent = useFetch(() => api.get('/api/reviews', { per_page: 5 }), [])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const r = await api.post('/api/analyze', { review: text, product_id: productId || null })
      setResult(r.result)
      recent.reload()
      toast('Review analyzed and saved')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }

  return (
    <>
      <PageHead title="Analyze a review" subtitle="Classify a single review and save it to your history." />
      <div className="grid g-main">
        <form className="card" onSubmit={submit}>
          <div className="chips" style={{ marginBottom: 12 }}>
            {SAMPLES.map((s) => <button type="button" key={s} className="chip" onClick={() => setText(s)}>{s.slice(0, 28)}…</button>)}
          </div>
          <textarea className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={5000} placeholder="Paste a customer review here…" style={{ minHeight: 170 }} />
          <div className="muted small" style={{ textAlign: 'right', marginTop: 4 }}>{text.length} / 5000</div>
          <div className="field" style={{ marginTop: 10 }}>
            <label>Attach to product (optional)</label>
            <select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">— No product —</option>
              {products.data?.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          {error && <div className="form-error">{error}</div>}
          <motion.button className="btn primary" disabled={busy || !text.trim()} whileTap={{ scale: 0.96 }}>
            {busy ? <Spinner /> : <Icon name="zap" />} Analyze
          </motion.button>
          <AnimatePresence mode="wait">{result && <ResultCard key={result.id} result={result} />}</AnimatePresence>
        </form>

        <div className="card">
          <h3>Recent analyses</h3>
          {recent.data?.reviews.length === 0 && <p className="muted small">Nothing yet. Your last five analyses will appear here.</p>}
          <motion.div variants={stagger} initial="hidden" animate="show" key={recent.data?.total}>
            {recent.data?.reviews.map((r) => (
              <motion.div variants={rise} className="review-item" key={r.id} style={{ flexDirection: 'column', gap: 6 }}>
                <SentimentBadge value={r.sentiment} />
                <div className="text small">{r.text.length > 110 ? r.text.slice(0, 110) + '…' : r.text}</div>
                <div className="meta">{fmtDate(r.created_at)}</div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
    </>
  )
}
