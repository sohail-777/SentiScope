import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, animate, motion, useInView } from 'framer-motion'
import { SENTIMENTS } from '../lib/sentiment'

/* ------------------------------------------------------------------ icons */
const PATHS = {
  grid: <><rect x="3" y="3" width="7" height="9" rx="1" /><rect x="14" y="3" width="7" height="5" rx="1" /><rect x="14" y="12" width="7" height="9" rx="1" /><rect x="3" y="16" width="7" height="5" rx="1" /></>,
  zap: <path d="M13 2 3 14h9l-1 8 10-12h-9z" />,
  layers: <><path d="m12 2 10 5-10 5L2 7z" /><path d="m2 17 10 5 10-5" /><path d="m2 12 10 5 10-5" /></>,
  box: <><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5" /><path d="M12 13v8" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  chart: <><path d="M3 3v18h18" /><path d="M7 15v3M12 9v9M17 5v13" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  shield: <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m6 6 1 15h10l1-15" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></>,
  download: <><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 21h16" /></>,
  upload: <><path d="M12 15V3" /><path d="m7 8 5-5 5 5" /><path d="M4 21h16" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  check: <path d="m5 12 5 5L20 7" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  db: <><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" /></>,
}
export function Icon({ name, className = '' }) {
  return <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>
}

/* ------------------------------------------------------------------ small pieces */
export function Brand() {
  return (
    <span className="brand">
      <span className="logo"><Icon name="zap" /></span>
      <span>Senti<span className="grad-text">Scope</span></span>
    </span>
  )
}

export function SentimentBadge({ value }) {
  const s = SENTIMENTS[value]
  return <span className={`badge ${value}`}>{s.emoji} {s.label}</span>
}

export function Spinner() { return <span className="spinner" /> }

export function Skeleton({ h = 20, w = '100%', style }) {
  return <div className="skeleton" style={{ height: h, width: w, ...style }} />
}

export function Empty({ emoji = '🗂️', title, children }) {
  return (
    <motion.div className="empty" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="big">{emoji}</div>
      <b>{title}</b>
      <div className="small" style={{ marginTop: 6 }}>{children}</div>
    </motion.div>
  )
}

export function AnimatedNumber({ value, decimals = 0, suffix = '' }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (value == null) return
    const c = animate(0, value, { duration: 1.1, ease: 'easeOut', onUpdate: (v) => setN(v) })
    return () => c.stop()
  }, [value])
  if (value == null) return <>—</>
  return <>{n.toFixed(decimals)}{suffix}</>
}

export function Field({ label, error, children }) {
  return (
    <div className="field">
      {label && <label>{label}</label>}
      {children}
      <AnimatePresence>
        {error && <motion.span className="field-error" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>{error}</motion.span>}
      </AnimatePresence>
    </div>
  )
}

export function Tabs({ options, value, onChange, id }) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} className={`tab ${value === o.value ? 'active' : ''}`} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.span layoutId={`tab-${id}`} className="tab-bg" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return
    const h = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div className="modal" role="dialog" aria-modal="true" initial={{ opacity: 0, y: 40, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 30, scale: 0.96 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
            <h3>{title}</h3>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Confirm({ open, title, message, confirmLabel = 'Delete', onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="muted" style={{ marginBottom: 20, lineHeight: 1.5 }}>{message}</p>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn danger" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  )
}

/* Staggered list/grid container + item */
export const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.07 } } }
export const rise = { hidden: { opacity: 0, y: 22 }, show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 260, damping: 26 } } }

export function Reveal({ children, delay = 0, className = '', ...rest }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })
  return (
    <motion.div ref={ref} className={className} initial={{ opacity: 0, y: 30 }} animate={inView ? { opacity: 1, y: 0 } : {}} transition={{ duration: 0.55, delay, ease: 'easeOut' }} {...rest}>
      {children}
    </motion.div>
  )
}

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {children && <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>{children}</div>}
    </div>
  )
}

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null
  return (
    <div className="pagination">
      <button className="btn ghost sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>← Prev</button>
      <span className="muted small">Page {page} of {pages}</span>
      <button className="btn ghost sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next →</button>
    </div>
  )
}

export function ProbBars({ probabilities }) {
  return (
    <div>
      {['positive', 'neutral', 'negative'].map((k, i) => (
        <div className="bar-row" key={k} style={{ marginBottom: 10 }}>
          <div className="top"><span>{SENTIMENTS[k].emoji} {SENTIMENTS[k].label}</span><b>{(probabilities[k] * 100).toFixed(1)}%</b></div>
          <div className="bar-track">
            <motion.div className="bar-fill" style={{ background: SENTIMENTS[k].color }} initial={{ width: 0 }} animate={{ width: `${probabilities[k] * 100}%` }} transition={{ duration: 0.9, delay: i * 0.1, ease: 'easeOut' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ResultCard({ result }) {
  const s = SENTIMENTS[result.sentiment]
  return (
    <motion.div className="result-box" initial={{ opacity: 0, y: 20, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}>
      <div className="result-head">
        <motion.div className="result-emoji" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.1 }}>{s.emoji}</motion.div>
        <div>
          <SentimentBadge value={result.sentiment} />
          <div className="muted small" style={{ marginTop: 6 }}>Model confidence <b style={{ color: s.color }}>{(result.confidence * 100).toFixed(1)}%</b></div>
        </div>
      </div>
      <ProbBars probabilities={result.probabilities} />
      {result.keywords?.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="muted small" style={{ marginBottom: 8 }}>Words that influenced this prediction</div>
          <motion.div className="chips" variants={stagger} initial="hidden" animate="show">
            {result.keywords.map((k) => <motion.span variants={rise} key={k.word} className={`chip ${k.sentiment}`}>{k.word}</motion.span>)}
          </motion.div>
        </div>
      )}
    </motion.div>
  )
}
