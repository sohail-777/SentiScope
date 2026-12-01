import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useFetch } from '../lib/hooks'
import { useToast } from '../lib/toast.jsx'
import { Confirm, Empty, Field, Icon, Modal, PageHead, Skeleton, Spinner, rise, stagger } from '../components/ui.jsx'
import { StackBar } from '../components/Charts.jsx'

export function ProductForm({ product, onClose, onSaved }) {
  const toast = useToast()
  const [form, setForm] = useState({ name: product?.name || '', category: product?.category || '', description: product?.description || '' })
  const [fields, setFields] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError(''); setFields({})
    try {
      if (product) await api.put(`/api/products/${product.id}`, form)
      else await api.post('/api/products', form)
      toast(product ? 'Product updated' : 'Product created'); onSaved()
    } catch (err) { setError(err.message); setFields(err.fields || {}) }
    finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit}>
      {error && !fields.name && <div className="form-error">{error}</div>}
      <Field label="Name" error={fields.name}><input className={`input ${fields.name ? 'err' : ''}`} value={form.name} onChange={set('name')} autoFocus required maxLength={120} /></Field>
      <Field label="Category"><input className="input" value={form.category} onChange={set('category')} maxLength={80} placeholder="e.g. Electronics" /></Field>
      <Field label="Description"><textarea className="input" style={{ minHeight: 90 }} value={form.description} onChange={set('description')} maxLength={2000} /></Field>
      <div className="modal-actions">
        <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy}>{busy && <Spinner />} Save</button>
      </div>
    </form>
  )
}

export default function Products() {
  const toast = useToast()
  const { data, loading, reload } = useFetch(() => api.get('/api/products'), [])
  const [editing, setEditing] = useState(null) // null | {} (new) | product
  const [deleting, setDeleting] = useState(null)
  const remove = async () => {
    try { await api.del(`/api/products/${deleting.id}`); toast('Product deleted'); setDeleting(null); reload() }
    catch (e) { toast(e.message, 'error') }
  }
  return (
    <>
      <PageHead title="Products" subtitle="Group reviews by product and compare their sentiment.">
        <button className="btn primary" onClick={() => setEditing({})}><Icon name="plus" /> New product</button>
      </PageHead>

      {loading ? <div className="grid g3">{[0, 1, 2].map((i) => <Skeleton key={i} h={190} style={{ borderRadius: 18 }} />)}</div> : (
        <>
          {data.products.length === 0 && <div className="card"><Empty emoji="📦" title="No products yet">Create one to start grouping your reviews.</Empty></div>}
          <motion.div className="grid g3" variants={stagger} initial="hidden" animate="show">
            <AnimatePresence>
              {data.products.map((p) => (
                <motion.div key={p.id} layout variants={rise} exit={{ opacity: 0, scale: 0.9 }} whileHover={{ y: -5 }} className="card hover">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Link to={`/products/${p.id}`} style={{ minWidth: 0 }}>
                      <h3 style={{ marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</h3>
                      <span className="muted small">{p.category || 'Uncategorized'}</span>
                    </Link>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button className="btn ghost icon-only" aria-label="Edit" onClick={() => setEditing(p)}><Icon name="edit" /></button>
                      <button className="btn ghost icon-only" aria-label="Delete" onClick={() => setDeleting(p)}><Icon name="trash" /></button>
                    </div>
                  </div>
                  <div style={{ margin: '18px 0 10px' }}><StackBar {...p} /></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }} className="small">
                    <span className="muted">{p.review_count} review{p.review_count === 1 ? '' : 's'}</span>
                    <b style={{ color: p.score == null ? undefined : p.score >= 0 ? 'var(--pos)' : 'var(--neg)' }}>{p.score == null ? 'No data' : `Score ${p.score > 0 ? '+' : ''}${p.score}`}</b>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
          {data.unassigned.review_count > 0 && <p className="muted small" style={{ marginTop: 16 }}>{data.unassigned.review_count} reviews are not attached to any product.</p>}
        </>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit product' : 'New product'}>
        {editing && <ProductForm product={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
      </Modal>
      <Confirm open={!!deleting} title="Delete product?" message={`“${deleting?.name}” will be removed. Its reviews stay in your history as unassigned.`} onConfirm={remove} onClose={() => setDeleting(null)} />
    </>
  )
}
