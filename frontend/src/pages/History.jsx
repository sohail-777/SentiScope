import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../lib/api'
import { useDebounced, useFetch } from '../lib/hooks'
import { useToast } from '../lib/toast.jsx'
import { fmtDate } from '../lib/sentiment'
import { Confirm, Empty, Icon, PageHead, Pagination, ProbBars, SentimentBadge, Skeleton, Tabs } from '../components/ui.jsx'

const FILTERS = [{ value: '', label: 'All' }, { value: 'positive', label: 'Positive' }, { value: 'neutral', label: 'Neutral' }, { value: 'negative', label: 'Negative' }]

export default function History() {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [sentiment, setSentiment] = useState('')
  const [product, setProduct] = useState('')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState([])
  const [open, setOpen] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const dq = useDebounced(q)
  useEffect(() => { setPage(1); setSelected([]) }, [dq, sentiment, product, sort])
  const products = useFetch(() => api.get('/api/products'), [])
  const { data, loading, reload } = useFetch(() => api.get('/api/reviews', { q: dq, sentiment, product_id: product, sort, page, per_page: 10 }), [dq, sentiment, product, sort, page])

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const all = data?.reviews.length > 0 && data.reviews.every((r) => selected.includes(r.id))
  const bulkDelete = async () => {
    try { const r = await api.post('/api/reviews/bulk-delete', { ids: selected }); toast(`${r.deleted} deleted`); setSelected([]); setConfirm(false); reload() }
    catch (e) { toast(e.message, 'error') }
  }
  const remove = async (id) => { try { await api.del(`/api/reviews/${id}`); toast('Review deleted'); reload() } catch (e) { toast(e.message, 'error') } }
  const move = async (id, product_id) => { try { await api.patch(`/api/reviews/${id}`, { product_id: product_id ? Number(product_id) : null }); toast('Moved'); reload() } catch (e) { toast(e.message, 'error') } }
  const exportCsv = () => api.download('/api/reviews/export', { q: dq, sentiment, product_id: product }, 'reviews_export.csv').catch((e) => toast(e.message, 'error'))

  return (
    <>
      <PageHead title="History" subtitle="Search, filter and manage every review you have analyzed.">
        <button className="btn ghost" onClick={exportCsv}><Icon name="download" /> Export CSV</button>
      </PageHead>
      <div className="toolbar">
        <div className="search-box"><Icon name="search" /><input className="input" placeholder="Search reviews…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input" value={product} onChange={(e) => setProduct(e.target.value)}>
          <option value="">All products</option><option value="none">Unassigned</option>
          {products.data?.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="confidence">Highest confidence</option>
        </select>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <Tabs id="hist" options={FILTERS} value={sentiment} onChange={setSentiment} />
        <AnimatePresence>
          {selected.length > 0 && (
            <motion.button className="btn danger sm" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} onClick={() => setConfirm(true)}>
              <Icon name="trash" /> Delete {selected.length} selected
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="card" style={{ padding: '8px 22px' }}>
        {loading && !data ? <Skeleton h={300} style={{ margin: '14px 0' }} /> : data.reviews.length === 0 ? <Empty emoji="🔎" title="No reviews match">Try changing your filters.</Empty> : (
          <>
            <label className="small muted" style={{ display: 'flex', gap: 8, padding: '12px 0', alignItems: 'center' }}>
              <input type="checkbox" checked={all} onChange={() => setSelected(all ? [] : data.reviews.map((r) => r.id))} /> Select all on this page · {data.total} total
            </label>
            <AnimatePresence initial={false}>
              {data.reviews.map((r) => (
                <motion.div key={r.id} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40, height: 0 }} transition={{ duration: 0.25 }}>
                  <div className="review-item">
                    <input type="checkbox" checked={selected.includes(r.id)} onChange={() => toggle(r.id)} aria-label="Select review" style={{ marginTop: 6 }} />
                    <SentimentBadge value={r.sentiment} />
                    <div className="text">
                      <span style={{ cursor: 'pointer' }} onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id || r.text.length <= 180 ? r.text : r.text.slice(0, 180) + '…'}</span>
                      <div className="meta"><span>{fmtDate(r.created_at)}</span><span>{(r.confidence * 100).toFixed(0)}% confidence</span><span>{r.source}</span>{r.product_name && <span>📦 {r.product_name}</span>}</div>
                      <AnimatePresence>
                        {open === r.id && (
                          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
                            <div style={{ paddingTop: 14, maxWidth: 420 }}>
                              <ProbBars probabilities={r.probabilities} />
                              <select className="input" style={{ marginTop: 6 }} value={r.product_id || ''} onChange={(e) => move(r.id, e.target.value)}>
                                <option value="">Unassigned</option>
                                {products.data?.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                              </select>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <button className="btn ghost icon-only" aria-label="Delete" onClick={() => remove(r.id)}><Icon name="trash" /></button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </>
        )}
      </div>
      {data && <Pagination page={data.page} pages={data.pages} onChange={setPage} />}
      <Confirm open={confirm} title="Delete selected reviews?" message={`${selected.length} review(s) will be permanently deleted.`} onConfirm={bulkDelete} onClose={() => setConfirm(false)} />
    </>
  )
}
