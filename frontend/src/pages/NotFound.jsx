import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="auth-wrap" style={{ textAlign: 'center' }}>
      <div>
        <motion.div style={{ fontSize: '6rem', fontWeight: 800 }} className="grad-text" animate={{ rotate: [0, -4, 4, 0] }} transition={{ duration: 4, repeat: Infinity }}>404</motion.div>
        <p className="muted" style={{ margin: '8px 0 22px' }}>This page does not exist (or the sentiment on it was too negative).</p>
        <Link to="/" className="btn primary">Back to home</Link>
      </div>
    </div>
  )
}
