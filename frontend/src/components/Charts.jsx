import { useState } from 'react'
import { motion } from 'framer-motion'
import { AnimatedNumber } from './ui.jsx'
import { ORDER, SENTIMENTS, fmtDay } from '../lib/sentiment'

/** Animated donut of positive / neutral / negative counts. */
export function Donut({ data, size = 190, centerLabel = 'reviews' }) {
  const total = ORDER.reduce((a, k) => a + (data[k] || 0), 0)
  const R = 62, C = 80, SW = 20
  let acc = 0
  return (
    <div className="donut-wrap" style={{ width: size, height: size, margin: '0 auto' }}>
      <svg viewBox="0 0 160 160" width={size} height={size}>
        <circle cx={C} cy={C} r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={SW} />
        {total > 0 && ORDER.map((k, i) => {
          const frac = (data[k] || 0) / total
          const rot = (acc / total) * 360 - 90
          acc += data[k] || 0
          if (!frac) return null
          return (
            <g key={k} transform={`rotate(${rot} ${C} ${C})`}>
              <motion.circle cx={C} cy={C} r={R} fill="none" stroke={SENTIMENTS[k].color} strokeWidth={SW}
                initial={{ pathLength: 0 }} animate={{ pathLength: Math.max(frac - 0.008, 0.002) }}
                transition={{ duration: 1, delay: 0.15 + i * 0.2, ease: 'easeOut' }} />
            </g>
          )
        })}
      </svg>
      <div className="donut-center">
        <b><AnimatedNumber value={total} /></b>
        <span className="muted small">{centerLabel}</span>
      </div>
    </div>
  )
}

export function Legend({ data }) {
  return (
    <div className="legend">
      {ORDER.map((k) => <span key={k}><i style={{ background: SENTIMENTS[k].color }} />{SENTIMENTS[k].label} · {data?.[k] ?? 0}</span>)}
    </div>
  )
}

/** Multi-line trend chart with hover tooltip. `trend` = [{date, positive, neutral, negative}] */
export function TrendChart({ trend, height = 230 }) {
  const [hover, setHover] = useState(null)
  const W = 640, H = height, PL = 34, PR = 10, PT = 14, PB = 26
  const max = Math.max(3, ...trend.flatMap((d) => ORDER.map((k) => d[k])))
  const x = (i) => PL + (trend.length === 1 ? (W - PL - PR) / 2 : (i * (W - PL - PR)) / (trend.length - 1))
  const y = (v) => PT + (1 - v / max) * (H - PT - PB)
  const path = (k) => trend.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join(' ')
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f))
  const labelEvery = Math.max(1, Math.ceil(trend.length / 7))
  const hd = hover != null ? trend[hover] : null
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" className="tooltip-svg" onMouseLeave={() => setHover(null)} role="img" aria-label="Sentiment trend over time">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.08)" />
          <text x={PL - 8} y={y(t) + 4} textAnchor="end" fill="#9db4c0" style={{ fill: '#9db4c0' }}>{t}</text>
        </g>
      ))}
      {trend.map((d, i) => i % labelEvery === 0 && (
        <text key={d.date} x={x(i)} y={H - 6} textAnchor="middle" style={{ fill: '#9db4c0' }}>{fmtDay(d.date)}</text>
      ))}
      {ORDER.map((k, i) => (
        <motion.path key={k} d={path(k)} fill="none" stroke={SENTIMENTS[k].color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
          initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ duration: 1.2, delay: i * 0.18, ease: 'easeInOut' }} />
      ))}
      {trend.map((d, i) => (
        <rect key={d.date} x={x(i) - (W - PL - PR) / trend.length / 2} y={PT} width={(W - PL - PR) / trend.length} height={H - PT - PB} fill="transparent" onMouseEnter={() => setHover(i)} />
      ))}
      {hd && (
        <g pointerEvents="none">
          <line x1={x(hover)} x2={x(hover)} y1={PT} y2={H - PB} stroke="rgba(255,255,255,0.3)" strokeDasharray="4 4" />
          {ORDER.map((k) => <circle key={k} cx={x(hover)} cy={y(hd[k])} r="4" fill={SENTIMENTS[k].color} />)}
          <g transform={`translate(${Math.min(Math.max(x(hover) + 10, PL), W - 138)},${PT})`}>
            <rect width="128" height="68" rx="9" fill="#10242d" stroke="rgba(255,255,255,0.2)" />
            <text x="10" y="16" style={{ fill: '#fff', fontWeight: 700 }}>{fmtDay(hd.date)}</text>
            {ORDER.map((k, i) => <text key={k} x="10" y={32 + i * 14} style={{ fill: SENTIMENTS[k].color }}>{SENTIMENTS[k].label}: {hd[k]}</text>)}
          </g>
        </g>
      )}
    </svg>
  )
}

/** Horizontal animated bar list. items = [{label, value, color?, right?}] */
export function BarList({ items, max }) {
  const m = max || Math.max(1, ...items.map((i) => i.value))
  return (
    <div>
      {items.map((it, i) => (
        <div className="bar-row" key={it.label}>
          <div className="top"><span>{it.label}</span><b>{it.right ?? it.value}</b></div>
          <div className="bar-track">
            <motion.div className="bar-fill" style={{ background: it.color || 'linear-gradient(90deg,#00c6ff,#0072ff)' }}
              initial={{ width: 0 }} animate={{ width: `${(it.value / m) * 100}%` }} transition={{ duration: 0.8, delay: i * 0.06, ease: 'easeOut' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Thin stacked bar showing pos/neu/neg share. */
export function StackBar({ positive = 0, neutral = 0, negative = 0 }) {
  const total = positive + neutral + negative
  return (
    <div className="stack">
      {total > 0 && [['positive', positive], ['neutral', neutral], ['negative', negative]].map(([k, v], i) => (
        <motion.div key={k} style={{ background: SENTIMENTS[k].color }} initial={{ width: 0 }} animate={{ width: `${(v / total) * 100}%` }} transition={{ duration: 0.8, delay: i * 0.1 }} />
      ))}
    </div>
  )
}
