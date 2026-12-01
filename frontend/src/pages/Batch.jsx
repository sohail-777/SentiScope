import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { api } from '../lib/api'
import { useFetch } from '../lib/hooks'
import { useToast } from '../lib/toast.jsx'
import { Empty, Icon, PageHead, SentimentBadge, Spinner, Tabs, rise, stagger } from '../components/ui.jsx'
import { Donut, Legend } from '../components/Charts.jsx'

export default function Batch() {
  const toast = useToast()
  const [mode, setMode] = useState('paste')
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [over, setOver] = useState(false)
  const [productId, setProductId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [out, setOut] = useState(null)
  const input = useRef(null)
  const products = useFetch(() => api.get('/api/products'), [])
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)

  const run = async () => {
    setBusy(true); setError(''); setOut(null)
    try {
      let r
      if (mode === 'paste') r = await api.post('/api/analyze/batch', { reviews: lines, product_id: productId || null })
      else {
        const fd = new FormData()
        fd.append('file', file)
        if (productId) fd.append('product_id', productId)
        r = await api.upload('/api/analyze/upload', fd)
      }
      setOut(r)
      toast(`${r.summary.total} reviews analyzed`)
    } catch (e) { setError(e.message) }
    finally { setBusy(false) }
  }
  const ready = mode === 'paste' ? lines.length > 0 : !!file

  return (
    <>
      <PageHead title="Batch & CSV analysis" subtitle="Analyze many reviews at once: paste one per line, or upload a CSV exported from your store." />
      <div className="grid g-main">
        <div className="card">
          <Tabs id="batch" value={mode} onChange={(m) => { setMode(m); setError('') }} options={[{ value: 'paste', label: 'Paste reviews' }, { value: 'csv', label: 'Upload CSV' }]} />
          <div style={{ marginTop: 18 }}>
            {mode === 'paste' ? (
              <>
                <textarea className="input" style={{ minHeight: 220 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={'One review per line…\nGreat battery life, love it\nStopped working after a week'} />
                <div className="muted small" style={{ marginTop: 4 }}>{lines.length} review{lines.length === 1 ? '' : 's'} detected</div>
              </>
            ) : (
              <motion.div className={`dropzone ${over ? 'over' : ''}`} whileHover={{ scale: 1.01 }}
                onClick={() => input.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); setFile(e.dataTransfer.files[0] || null) }}>
                <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 2, repeat: Infinity }}><Icon name="upload" className="" /></motion.div>
                <p style={{ marginTop: 8 }}>{file ? <b>{file.name}</b> : 'Drag & drop a .csv / .txt file, or click to browse'}</p>
                <p className="muted small" style={{ marginTop: 4 }}>The review text column is auto-detected (review, text, comment…). Max 500 rows, 2 MB.</p>
                <input ref={input} type="file" accept=".csv,.txt" hidden onChange={(e) => setFile(e.target.files[0] || null)} />
              </motion.div>
            )}
          </div>
          <div className="field" style={{ marginTop: 14 }}>
            <label>Attach to product (optional)</label>
            <select className="input" value={productId} onChange={(e) => setProductId(e.target.value)}>
              <option value="">— No product —</option>
              {products.data?.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          {error && <div className="form-error">{error}</div>}
          <motion.button className="btn primary" disabled={busy || !ready} onClick={run} whileTap={{ scale: 0.96 }}>
            {busy ? <Spinner /> : <Icon name="layers" />} Analyze {mode === 'paste' ? lines.length || '' : ''} reviews
          </motion.button>
        </div>

        <div className="card">
          <h3>Summary</h3>
          {!out ? <Empty emoji="📊" title="Results appear here">Run an analysis to see the breakdown.</Empty> : (
            <>
              <Donut data={out.summary} />
              <div style={{ marginTop: 14 }}><Legend data={out.summary} /></div>
              {out.summary.skipped > 0 && <p className="muted small" style={{ marginTop: 10 }}>{out.summary.skipped} rows were skipped (batch limit).</p>}
            </>
          )}
        </div>
      </div>

      {out && (
        <div className="card" style={{ marginTop: 18 }}>
          <h3>Results ({out.results.length})</h3>
          <motion.div variants={stagger} initial="hidden" animate="show" style={{ maxHeight: 520, overflow: 'auto' }}>
            {out.results.slice(0, 200).map((r) => (
              <motion.div variants={rise} className="review-item" key={r.id}>
                <SentimentBadge value={r.sentiment} />
                <div className="text">{r.text.length > 200 ? r.text.slice(0, 200) + '…' : r.text}</div>
                <b className="muted small">{(r.confidence * 100).toFixed(0)}%</b>
              </motion.div>
            ))}
          </motion.div>
          {out.results.length > 200 && <p className="muted small" style={{ marginTop: 10 }}>Showing the first 200. Everything is saved in your History.</p>}
        </div>
      )}
    </>
  )
}
