# Sentiment Analysis using Amazon Reviews Dataset
# Requirements:
# pip install pandas numpy scikit-learn nltk kaggle

import pandas as pd
import numpy as np
import re
import nltk
import pickle

from nltk.corpus import stopwords
from nltk.stem import WordNetLemmatizer

from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import ComplementNB
from sklearn.metrics import accuracy_score, classification_report

# Download NLTK resources
nltk.download('stopwords')
nltk.download('wordnet')

print("Loading dataset...")
df = pd.read_csv("Reviews.csv")

# Select relevant columns
df = df[['Score', 'Text']].dropna()

# Convert rating to sentiment
def convert_sentiment(score):
    if score <= 2:
        return "negative"
    elif score == 3:
        return "neutral"
    else:
        return "positive"

df['sentiment'] = df['Score'].apply(convert_sentiment)

# Reduce dataset size for performance
df = df.sample(50000, random_state=42)

# Text preprocessing
lemmatizer = WordNetLemmatizer()
stop_words = set(stopwords.words('english'))

def preprocess_text(text):
    text = text.lower()
    text = re.sub(r'[^a-zA-Z]', ' ', text)
    words = text.split()
    words = [lemmatizer.lemmatize(word) for word in words if word not in stop_words]
    return ' '.join(words)

print("Preprocessing text...")
df['cleaned_text'] = df['Text'].apply(preprocess_text)

# Feature extraction
vectorizer = TfidfVectorizer(max_features=5000, ngram_range=(1,2), min_df=5, max_df=0.8)
X = vectorizer.fit_transform(df['cleaned_text'])
y = df['sentiment']

# Train-test split
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

# Train model
print("Training model...")
model = ComplementNB()
model.fit(X_train, y_train)

# Evaluate
y_pred = model.predict(X_test)
print("Accuracy:", accuracy_score(y_test, y_pred))
print(classification_report(y_test, y_pred))

# Save model
pickle.dump(model, open("model.pkl", "wb"))
pickle.dump(vectorizer, open("vectorizer.pkl", "wb"))

print("Model saved as model.pkl and vectorizer.pkl")

# Prediction function
def predict_sentiment(text):
    text = preprocess_text(text)
    vector = vectorizer.transform([text])
    return model.predict(vector)[0]

# Test example
sample = "This product is really amazing and useful"
print("Sample Prediction:", predict_sentiment(sample))
