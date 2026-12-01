import { motion } from 'framer-motion'
import { Reveal, stagger, rise } from '../components/ui.jsx'

const STEPS = [
  ['Preprocess', 'Reviews are lower-cased, stripped of punctuation and numbers, stop-words are removed and words are lemmatized with NLTK.'],
  ['Vectorize', 'A TF-IDF vectorizer (unigrams + bigrams, 5,000 features) converts clean text into a weighted sparse vector.'],
  ['Classify', 'A Complement Naïve Bayes model trained on 50,000 Amazon reviews predicts Positive, Neutral or Negative.'],
  ['Explain', 'We rank the words that pushed the prediction hardest and return class probabilities for transparency.'],
  ['Store & analyze', 'Results are saved in MySQL so you can search history, compare products and spot trends.'],
]
const STACK = [
  ['React 19 + Vite', 'Single-page app with client-side routing'],
  ['Framer Motion', 'Page transitions, springs, staggered reveals, animated charts'],
  ['FastAPI (Python)', 'REST API with routers, Pydantic validation, JWT auth, rate limiting and auto-generated docs'],
  ['MySQL', 'Users, products and reviews with foreign keys and indexes'],
  ['scikit-learn · NLTK', 'TF-IDF + Complement Naïve Bayes sentiment model'],
]

export default function About() {
  return (
    <div className="section" style={{ paddingTop: 50 }}>
      <h2>About <span className="grad-text">SentiScope</span></h2>
      <p className="sub" style={{ maxWidth: 680, margin: '0 auto 36px' }}>
        A sentiment analysis system that classifies product reviews and turns the results into insights businesses can act on.
      </p>
      <h3 style={{ marginBottom: 16 }}>How it works</h3>
      <motion.div className="steps" variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true }}>
        {STEPS.map(([t, d], i) => (
          <motion.div key={t} variants={rise} className="card step">
            <div className="n">{i + 1}</div>
            <div><b>{t}</b><p className="muted" style={{ marginTop: 4, lineHeight: 1.55 }}>{d}</p></div>
          </motion.div>
        ))}
      </motion.div>
      <Reveal>
        <h3 style={{ margin: '36px 0 16px' }}>Tech stack</h3>
        <div className="grid g3">
          {STACK.map(([t, d]) => (
            <motion.div key={t} className="card hover" whileHover={{ y: -5 }}>
              <b className="grad-text">{t}</b>
              <p className="muted small" style={{ marginTop: 6, lineHeight: 1.5 }}>{d}</p>
            </motion.div>
          ))}
        </div>
      </Reveal>
    </div>
  )
}
