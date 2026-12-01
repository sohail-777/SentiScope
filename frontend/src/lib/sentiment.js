export const SENTIMENTS = {
  positive: { label: 'Positive', color: '#2dd4a7', emoji: '😊' },
  neutral: { label: 'Neutral', color: '#fbbf24', emoji: '😐' },
  negative: { label: 'Negative', color: '#fb7185', emoji: '😞' },
}
export const ORDER = ['positive', 'neutral', 'negative']
export const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0)
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—')
export const fmtDay = (d) => new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
export const SAMPLES = [
  'This product is really amazing and useful, works perfectly!',
  'Terrible quality. It broke after two days and support ignored me.',
  'It arrived on time. Does the job, nothing special.',
  'Absolutely love the flavor, will definitely buy again.',
]
