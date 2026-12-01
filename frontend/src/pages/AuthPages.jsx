import { useState } from 'react'
import { motion } from 'framer-motion'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { Field, Spinner } from '../components/ui.jsx'

const shake = { x: [0, -10, 10, -8, 8, 0], transition: { duration: 0.4 } }

function AuthForm({ mode }) {
  const { user, login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [fields, setFields] = useState({})
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)
  const isLogin = mode === 'login'
  if (user) return <Navigate to="/dashboard" replace />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(''); setFields({})
    try {
      if (isLogin) await login(form.username, form.password)
      else await register(form)
      navigate(location.state?.from || '/dashboard', { replace: true })
    } catch (err) {
      setError(err.message); setFields(err.fields || {}); setTick((t) => t + 1)
    } finally { setBusy(false) }
  }

  return (
    <div className="auth-wrap">
      <motion.form className="card auth-card" onSubmit={submit} initial={{ opacity: 0, y: 40, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 230, damping: 22 }}>
        <h2>{isLogin ? 'Welcome back' : 'Create your account'}</h2>
        <p className="muted" style={{ marginBottom: 22 }}>{isLogin ? 'Sign in to continue to your dashboard.' : 'Start analyzing product reviews in seconds.'}</p>
        {error && !Object.keys(fields).length && <motion.div key={tick} className="form-error" animate={shake}>{error}</motion.div>}
        <Field label={isLogin ? 'Username or email' : 'Username'} error={fields.username}>
          <input className={`input ${fields.username ? 'err' : ''}`} value={form.username} onChange={set('username')} autoComplete="username" required autoFocus />
        </Field>
        {!isLogin && (
          <Field label="Email" error={fields.email}>
            <input className={`input ${fields.email ? 'err' : ''}`} type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
          </Field>
        )}
        <Field label="Password" error={fields.password}>
          <input className={`input ${fields.password ? 'err' : ''}`} type="password" value={form.password} onChange={set('password')} autoComplete={isLogin ? 'current-password' : 'new-password'} required />
        </Field>
        {!isLogin && <p className="muted small" style={{ margin: '-4px 0 14px' }}>At least 8 characters, including a letter and a number.</p>}
        <motion.button className="btn primary" style={{ width: '100%' }} disabled={busy} whileTap={{ scale: 0.97 }}>
          {busy && <Spinner />} {isLogin ? 'Sign in' : 'Create account'}
        </motion.button>
        <p className="muted small" style={{ marginTop: 18, textAlign: 'center' }}>
          {isLogin ? <>New here? <Link to="/register" className="grad-text">Create an account</Link></> : <>Already registered? <Link to="/login" className="grad-text">Sign in</Link></>}
        </p>
      </motion.form>
    </div>
  )
}
export const Login = () => <AuthForm mode="login" />
export const Register = () => <AuthForm mode="register" />
