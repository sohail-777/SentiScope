import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, Navigate, NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { useAuth } from '../lib/auth.jsx'
import { Brand, Icon, Skeleton } from './ui.jsx'

export function Blobs() {
  return (
    <div className="bg-blobs" aria-hidden="true">
      <motion.div className="blob b1" animate={{ x: [0, 80, -20, 0], y: [0, 60, 20, 0] }} transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div className="blob b2" animate={{ x: [0, -90, 30, 0], y: [0, -50, -10, 0] }} transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div className="blob b3" animate={{ x: [0, -60, 40, 0], y: [0, 50, -30, 0], scale: [1, 1.2, 0.9, 1] }} transition={{ duration: 30, repeat: Infinity, ease: 'easeInOut' }} />
    </div>
  )
}

const pageVariants = {
  initial: { opacity: 0, y: 24, filter: 'blur(6px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] } },
  exit: { opacity: 0, y: -14, filter: 'blur(4px)', transition: { duration: 0.2 } },
}

/** Animates between child routes. useOutlet() freezes the outgoing element so exit animations work. */
export function AnimatedOutlet() {
  const location = useLocation()
  const outlet = useOutlet()
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div key={location.pathname} variants={pageVariants} initial="initial" animate="animate" exit="exit">
        {outlet}
      </motion.div>
    </AnimatePresence>
  )
}

/* --------------------------------------------------------------------- public shell */
export function PublicLayout() {
  const { user } = useAuth()
  const link = ({ isActive }) => `navlink ${isActive ? 'active' : ''}`
  const pill = (show) => show && <motion.span layoutId="top-pill" className="pill" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />
  const nav = (to, label, cls = '') => (
    <NavLink to={to} end className={({ isActive }) => `${link({ isActive })} ${cls}`}>
      {({ isActive }) => <>{pill(isActive)}{label}</>}
    </NavLink>
  )
  return (
    <>
      <Blobs />
      <motion.header className="topnav" initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 24 }}>
        <Link to="/"><Brand /></Link>
        <nav className="nav-links">
          {nav('/', 'Home', 'hide-sm')}
          {nav('/about', 'About')}
          {user ? (
            <Link to="/dashboard" className="btn primary sm">Dashboard</Link>
          ) : (
            <>
              {nav('/login', 'Sign in')}
              <Link to="/register" className="btn primary sm">Get started</Link>
            </>
          )}
        </nav>
      </motion.header>
      <AnimatedOutlet />
    </>
  )
}

/* --------------------------------------------------------------------- app shell */
const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: 'grid' },
  { to: '/analyze', label: 'Analyze', icon: 'zap' },
  { to: '/batch', label: 'Batch & CSV', icon: 'layers' },
  { to: '/products', label: 'Products', icon: 'box' },
  { to: '/history', label: 'History', icon: 'clock' },
  { to: '/insights', label: 'Insights', icon: 'chart' },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const items = (list) => list.map((n) => (
    <NavLink key={n.to} to={n.to} className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`} onClick={() => setOpen(false)}>
      {({ isActive }) => (<>
        {isActive && <motion.span layoutId="side-pill" className="pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
        <Icon name={n.icon} />{n.label}
      </>)}
    </NavLink>
  ))
  return (
    <>
      <Blobs />
      <div className="app">
        <AnimatePresence>
          {open && <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />}
        </AnimatePresence>
        <aside className={`sidebar ${open ? 'open' : ''}`}>
          <Link to="/" className="brand" onClick={() => setOpen(false)}><Brand /></Link>
          {items(NAV)}
          <div className="side-section">Account</div>
          {items([{ to: '/profile', label: 'Profile', icon: 'user' }, ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin', icon: 'shield' }] : [])])}
          <div className="side-user">
            <div className="avatar">{user?.username?.[0]}</div>
            <div className="who"><b>{user?.username}</b><span className="muted small">{user?.role}</span></div>
            <button className="btn ghost icon-only" title="Sign out" onClick={() => { logout(); navigate('/login') }}><Icon name="logout" /></button>
          </div>
        </aside>
        <div className="main">
          <div className="mobile-bar">
            <Brand />
            <button className="btn ghost icon-only" aria-label="Open menu" onClick={() => setOpen(true)}><Icon name="menu" /></button>
          </div>
          <main className="page"><AnimatedOutlet /></main>
        </div>
      </div>
    </>
  )
}

/* --------------------------------------------------------------------- route guards */
export function RequireAuth({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div style={{ padding: 40 }}><Skeleton h={40} w="40%" /><Skeleton h={200} style={{ marginTop: 20 }} /></div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

export function RequireAdmin({ children }) {
  const { user } = useAuth()
  return user?.role === 'admin' ? children : <Navigate to="/dashboard" replace />
}
