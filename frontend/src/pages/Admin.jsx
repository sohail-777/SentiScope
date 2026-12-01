import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth.jsx'
import { useDebounced, useFetch } from '../lib/hooks'
import { useToast } from '../lib/toast.jsx'
import { fmtDate } from '../lib/sentiment'
import { AnimatedNumber, Confirm, Icon, PageHead, Pagination, Skeleton, rise, stagger } from '../components/ui.jsx'
import { BarList, Donut, Legend } from '../components/Charts.jsx'

export default function Admin() {
  const { user: me } = useAuth()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [del, setDel] = useState(null)
  const dq = useDebounced(q)
  useEffect(() => setPage(1), [dq])
  const stats = useFetch(() => api.get('/api/admin/stats'), [])
  const users = useFetch(() => api.get('/api/admin/users', { q: dq, page, per_page: 8 }), [dq, page])
  const patch = async (u, body, msg) => {
    try { await api.patch(`/api/admin/users/${u.id}`, body); toast(msg); users.reload(); stats.reload() } catch (e) { toast(e.message, 'error') }
  }
  const remove = async () => {
    try { await api.del(`/api/admin/users/${del.id}`); toast('User deleted'); setDel(null); users.reload(); stats.reload() } catch (e) { toast(e.message, 'error') }
  }
  const s = stats.data
  return (
    <>
      <PageHead title="Admin console" subtitle="System-wide statistics and user management." />
      {!s ? <Skeleton h={120} /> : (
        <>
          <motion.div className="grid g4" variants={stagger} initial="hidden" animate="show">
            {[['Users', s.users], ['Active users', s.active_users], ['Products', s.products], ['Reviews analyzed', s.reviews]].map(([l, v]) => (
              <motion.div variants={rise} className="card stat" key={l}><div className="label">{l}</div><div className="value"><AnimatedNumber value={v} /></div></motion.div>
            ))}
          </motion.div>
          <div className="grid g2" style={{ marginTop: 18 }}>
            <div className="card"><h3>Platform sentiment</h3><Donut data={s.sentiments} /><div style={{ marginTop: 14 }}><Legend data={s.sentiments} /></div></div>
            <div className="card"><h3>Most active users</h3>{s.top_users.length ? <BarList items={s.top_users.map((u) => ({ label: u.username, value: u.reviews }))} /> : <p className="muted small">No activity yet.</p>}</div>
          </div>
        </>
      )}
      <div className="card" style={{ marginTop: 18 }}>
        <div className="toolbar" style={{ marginBottom: 8 }}>
          <h3 style={{ margin: 0 }}>Users</h3>
          <div className="search-box"><Icon name="search" /><input className="input" placeholder="Search username or email…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>User</th><th>Role</th><th>Reviews</th><th>Joined</th><th>Status</th><th /></tr></thead>
            <tbody>
              <AnimatePresence initial={false}>
                {users.data?.users.map((u) => (
                  <motion.tr key={u.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <td><b>{u.username}</b><div className="muted small">{u.email}</div></td>
                    <td><span className={`badge ${u.role === 'admin' ? 'neutral' : 'positive'}`}>{u.role}</span></td>
                    <td>{u.review_count}</td>
                    <td className="small muted">{fmtDate(u.created_at)}</td>
                    <td>{u.is_active ? <span className="small" style={{ color: 'var(--pos)' }}>● Active</span> : <span className="small" style={{ color: 'var(--neg)' }}>● Disabled</span>}</td>
                    <td>
                      {u.id !== me.id && (
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button className="btn ghost sm" onClick={() => patch(u, { role: u.role === 'admin' ? 'user' : 'admin' }, 'Role updated')}>{u.role === 'admin' ? 'Make user' : 'Make admin'}</button>
                          <button className="btn ghost sm" onClick={() => patch(u, { is_active: !u.is_active }, u.is_active ? 'User disabled' : 'User enabled')}>{u.is_active ? 'Disable' : 'Enable'}</button>
                          <button className="btn danger sm icon-only" aria-label="Delete user" onClick={() => setDel(u)}><Icon name="trash" /></button>
                        </div>
                      )}
                    </td>
                  </motion.tr>
                ))}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
        {users.data && <Pagination page={users.data.page} pages={users.data.pages} onChange={setPage} />}
      </div>
      <Confirm open={!!del} title="Delete user?" message={`${del?.username} and all of their data will be permanently deleted.`} onConfirm={remove} onClose={() => setDel(null)} />
    </>
  )
}
