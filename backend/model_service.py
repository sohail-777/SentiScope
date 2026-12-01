"""Loads the pickled ComplementNB model + TF-IDF vectorizer and exposes analyze()."""
import logging
import pickle
import re
import threading

import numpy as np

log = logging.getLogger(__name__)
CLASSES = ("negative", "neutral", "positive")

_lock = threading.Lock()
_state = {}


def _load_nlp():
    """Use NLTK exactly as in training when available; otherwise degrade gracefully."""
    try:
        import nltk
        from nltk.corpus import stopwords
        from nltk.stem import WordNetLemmatizer

        for pkg in ("stopwords", "wordnet"):
            try:
                nltk.data.find(f"corpora/{pkg}")
            except LookupError:
                nltk.download(pkg, quiet=True)
        stop = set(stopwords.words("english"))
        lem = WordNetLemmatizer()
        lem.lemmatize("tests")  # forces wordnet load; raises if unavailable
        return stop, lem.lemmatize
    except Exception as exc:  # nltk missing or corpora not downloadable
        log.warning("NLTK unavailable (%s); using built-in fallback preprocessing.", exc)
        from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

        def crude_lemma(w):
            return w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith("ss") else w

        return set(ENGLISH_STOP_WORDS), crude_lemma


def STOPWORDS():
    return _get()["stop"]


def _get(settings=None):
    if _state:
        return _state
    with _lock:
        if _state:
            return _state
        if settings is None:
            from config import Settings

            settings = Settings()
        model_path, vec_path = settings["MODEL_PATH"], settings["VECTORIZER_PATH"]
        with open(model_path, "rb") as f:
            model = pickle.load(f)
        with open(vec_path, "rb") as f:
            vec = pickle.load(f)
        stop, lemma = _load_nlp()
        _state.update(
            model=model,
            vec=vec,
            stop=stop,
            lemma=lemma,
            vocab=np.array(vec.get_feature_names_out()),
        )
    return _state


def warm_up(settings):
    _get(settings)


def preprocess(text):
    s = _get()
    text = re.sub(r"[^a-zA-Z]", " ", text.lower())
    return " ".join(s["lemma"](w) for w in text.split() if w not in s["stop"])


def analyze_many(texts, top_k=6):
    """Return one result dict per text: sentiment, confidence, probabilities, keywords."""
    s = _get()
    model, vec = s["model"], s["vec"]
    X = vec.transform([preprocess(t) for t in texts])
    classes = list(model.classes_)
    proba = model.predict_proba(X)
    preds = model.predict(X)
    flp = model.feature_log_prob_
    results = []
    for i, text in enumerate(texts):
        probs = {c: float(proba[i][classes.index(c)]) for c in CLASSES if c in classes}
        for c in CLASSES:
            probs.setdefault(c, 0.0)
        label = str(preds[i])
        row = X.getrow(i)
        keywords = []
        if row.nnz:
            ci = classes.index(label)
            others = [j for j in range(len(classes)) if j != ci]
            for col, val in zip(row.indices, row.data):
                contrib = float(val * (flp[ci, col] - flp[others, col].mean()))
                word_class = classes[int(np.argmax(flp[:, col] - flp[:, col].mean()))]
                keywords.append({"word": str(s["vocab"][col]), "weight": round(contrib, 4), "sentiment": str(word_class)})
            keywords.sort(key=lambda k: -abs(k["weight"]))
            keywords = keywords[:top_k]
        results.append(
            {
                "sentiment": label,
                "confidence": round(probs[label], 4),
                "probabilities": {k: round(v, 4) for k, v in probs.items()},
                "keywords": keywords,
            }
        )
    return results


def analyze(text):
    return analyze_many([text])[0]
