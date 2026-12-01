import { useState } from 'react'
import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { SAMPLES } from '../lib/sentiment'
import { Icon, Reveal, ResultCard, Spinner, rise, stagger } from '../components/ui.jsx'

const FEATURES = [
  ['zap', 'Instant analysis', 'Paste any product review and get Positive / Neutral / Negative with a confidence score in milliseconds.'],
  ['layers', 'Batch & CSV upload', 'Drop a CSV export from your store and classify hundreds of reviews in a single request.'],
  ['box', 'Product tracking', 'Group reviews by product and watch each one’s sentiment score over time.'],
  ['chart', 'Insights dashboard', 'Trend lines, keyword frequency and product comparisons that surface what customers really say.'],
  ['lock', 'Secure accounts', 'JWT authentication, hashed passwords, rate limiting and per-user data isolation.'],
  ['db', 'MySQL backed', 'Every analysis is stored in MySQL so history, exports and analytics are always available.'],
]

export default function Landing() {
  const [text, setText] = useState(SAMPLES[0])
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const run = async () => {
    setBusy(true); setErr('')
    try { setRes((await api.post('/api/public/analyze', { review: text })).result) }
    catch (e) { setErr(e.message) }
    finally { setBusy(false) }
  }

  return (
    <>
      <section className="hero">
        <motion.div className="eyebrow" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
          <Icon name="zap" /> NLP · Naïve Bayes · TF-IDF
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.6 }}>
          Understand what customers <span className="grad-text">really feel</span>
        </motion.h1>
        <motion.p className="lead" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.6 }}>
          SentiScope turns piles of unstructured product reviews into clear sentiment, trends and keywords, so you can fix what matters faster.
        </motion.p>
        <motion.div className="cta" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.6 }}>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}><Link to="/register" className="btn primary">Start free</Link></motion.div>
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.96 }}><Link to="/about" className="btn ghost">How it works</Link></motion.div>
        </motion.div>
      </section>

      <section className="section">
        <Reveal className="card tryit">
          <h3>Try it right now</h3>
          <div className="chips" style={{ marginBottom: 12 }}>
            {SAMPLES.map((s) => <button key={s} className="chip" onClick={() => setText(s)}>{s.slice(0, 32)}…</button>)}
          </div>
          <textarea className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Type or paste a product review…" />
          {err && <div className="form-error" style={{ marginTop: 12 }}>{err}</div>}
          <motion.button className="btn primary" style={{ marginTop: 14 }} disabled={busy || !text.trim()} onClick={run} whileTap={{ scale: 0.96 }}>
            {busy ? <Spinner /> : <Icon name="zap" />} Analyze sentiment
          </motion.button>
          {res && <ResultCard key={res.text + res.sentiment} result={res} />}
        </Reveal>
      </section>

      <section className="section">
        <h2>Everything you need to <span className="grad-text">listen at scale</span></h2>
        <p className="sub">A full-stack toolkit: React front end, FastAPI backend and a MySQL database.</p>
        <motion.div className="grid g3" variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-80px' }}>
          {FEATURES.map(([ic, title, body]) => (
            <motion.div key={title} variants={rise} whileHover={{ y: -6 }} className="card feature hover">
              <div className="ico"><Icon name={ic} /></div>
              <h3>{title}</h3>
              <p>{body}</p>
            </motion.div>
          ))}
        </motion.div>
      </section>

      <Reveal className="section">
        <div className="card" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <h2>Ready to analyze your reviews?</h2>
          <p className="sub">Create an account in seconds and get your first dashboard.</p>
          <Link to="/register" className="btn primary">Create your account</Link>
        </div>
      </Reveal>
      <footer className="footer">© {new Date().getFullYear()} SentiScope · Sentiment Analysis for Product Reviews</footer>
    </>
  )
}
