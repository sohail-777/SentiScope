import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth.jsx'
import { useToast } from '../lib/toast.jsx'
import { fmtDate } from '../lib/sentiment'
import { Field, Modal, PageHead, Spinner } from '../components/ui.jsx'

export default function Profile() {
  const { user, setUser, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: user.username, email: user.email })
  const [pw, setPw] = useState({ current_password: '', new_password: '' })
  const [e1, setE1] = useState({}), [e2, setE2] = useState({})
  const [busy, setBusy] = useState('')
  const [del, setDel] = useState(null)
  const [delErr, setDelErr] = useState('')

  const save = async (e) => {
    e.preventDefault(); setBusy('p'); setE1({})
    try { const r = await api.put('/api/auth/me', form); setUser(r.user); toast('Profile updated') }
    catch (err) { setE1(err.fields || {}); toast(err.message, 'error') } finally { setBusy('') }
  }
  const change = async (e) => {
    e.preventDefault(); setBusy('w'); setE2({})
    try { await api.post('/api/auth/change-password', pw); setPw({ current_password: '', new_password: '' }); toast('Password changed') }
    catch (err) { setE2(err.fields || {}); toast(err.message, 'error') } finally { setBusy('') }
  }
  const destroy = async () => {
    setDelErr('')
    try { await api.del('/api/auth/me', { password: del }); logout(); navigate('/') }
    catch (err) { setDelErr(err.message) }
  }

  return (
    <>
      <PageHead title="Profile & settings" subtitle={`Member since ${fmtDate(user.created_at)} · role: ${user.role}`} />
      <div className="grid g2">
        <motion.form className="card" onSubmit={save} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h3>Account details</h3>
          <Field label="Username" error={e1.username}><input className="input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></Field>
          <Field label="Email" error={e1.email}><input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <button className="btn primary" disabled={busy === 'p'}>{busy === 'p' && <Spinner />} Save changes</button>
        </motion.form>
        <motion.form className="card" onSubmit={change} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <h3>Change password</h3>
          <Field label="Current password" error={e2.current_password}><input className="input" type="password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} autoComplete="current-password" /></Field>
          <Field label="New password" error={e2.password}><input className="input" type="password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} autoComplete="new-password" /></Field>
          <button className="btn primary" disabled={busy === 'w'}>{busy === 'w' && <Spinner />} Update password</button>
        </motion.form>
      </div>
      <motion.div className="card danger-zone" style={{ marginTop: 18 }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
        <h3>Danger zone</h3>
        <p className="muted small" style={{ marginBottom: 14 }}>Deleting your account permanently removes your products and all analyzed reviews.</p>
        <button className="btn danger" onClick={() => setDel('')}>Delete my account</button>
      </motion.div>
      <Modal open={del !== null} onClose={() => setDel(null)} title="Delete account?">
        <Field label="Confirm your password" error={delErr}><input className="input" type="password" value={del || ''} onChange={(e) => setDel(e.target.value)} /></Field>
        <div className="modal-actions"><button className="btn ghost" onClick={() => setDel(null)}>Cancel</button><button className="btn danger" onClick={destroy}>Delete forever</button></div>
      </Modal>
    </>
  )
}
