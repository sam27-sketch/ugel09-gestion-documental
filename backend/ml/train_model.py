"""
Entrenamiento y evaluación del modelo de Machine Learning para clasificación
documental de la UGEL 09 (scikit-learn).

Ejecutar:
    python ml/train_model.py
"""

import json
import os
import sys
import joblib
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

sys.stdout.reconfigure(encoding="utf-8")

ML_DIR = os.path.dirname(os.path.abspath(__file__))
DATASET_PATH = os.path.join(ML_DIR, "dataset_ugel09.csv")
MODEL_PATH = os.path.join(ML_DIR, "modelo_ugel09.joblib")
METRICS_PATH = os.path.join(ML_DIR, "metrics.json")

SPANISH_STOPWORDS = [
    "de", "la", "que", "el", "en", "y", "a", "los", "del", "se", "las", "por",
    "un", "para", "con", "no", "una", "su", "al", "lo", "como", "mas", "pero",
    "sus", "le", "ya", "o", "este", "si", "porque", "esta", "entre", "cuando",
    "muy", "sin", "sobre", "tambien", "me", "hasta", "hay", "donde", "quien",
    "desde", "todo", "nos", "durante", "todos", "uno", "les", "ni", "contra",
    "otros", "ese", "eso", "ante", "ellos", "e", "esto", "mi", "antes",
    "algunos", "unos", "yo", "otro", "otras", "otra", "el", "cual", "poco",
    "ella", "estar", "estas", "algunas", "algo", "nosotros", "mi", "mis", "tu",
]


def limpiar_texto_ml(texto: str) -> str:
    """Normaliza tildes y espacios para mejorar el vocabulario TF-IDF."""
    import re
    import unicodedata

    t = unicodedata.normalize("NFKD", texto or "")
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = t.lower()
    t = re.sub(r"[^a-z0-9\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def entrenar_y_guardar() -> dict:
    df = pd.read_csv(DATASET_PATH)
    df["texto_limpio"] = df["texto"].astype(str).apply(limpiar_texto_ml)

    X = df["texto_limpio"]
    y = df["etiqueta"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    candidatos = {
        "LinearSVC_Calibrado": Pipeline([
            ("tfidf", TfidfVectorizer(
                ngram_range=(1, 2),
                sublinear_tf=True,
                stop_words=SPANISH_STOPWORDS,
                max_features=8000,
            )),
            ("clf", CalibratedClassifierCV(LinearSVC(C=1.2, random_state=42), cv=3)),
        ]),
        "LogisticRegression": Pipeline([
            ("tfidf", TfidfVectorizer(
                ngram_range=(1, 2),
                sublinear_tf=True,
                stop_words=SPANISH_STOPWORDS,
                max_features=8000,
            )),
            ("clf", LogisticRegression(C=3.0, max_iter=1000, random_state=42)),
        ]),
        "MultinomialNB": Pipeline([
            ("tfidf", TfidfVectorizer(
                ngram_range=(1, 2),
                sublinear_tf=True,
                stop_words=SPANISH_STOPWORDS,
                max_features=8000,
            )),
            ("clf", MultinomialNB(alpha=0.3)),
        ]),
    }

    resultados = {}
    mejor_nombre = None
    mejor_tuple = (-1.0, -1.0)

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)

    print("=" * 60)
    print("  ENTRENAMIENTO MACHINE LEARNING - CLASIFICADOR UGEL 09")
    print(f"  Muestras totales: {len(df)} | Clases: {sorted(y.unique())}")
    print("=" * 60)

    for nombre, pipe in candidatos.items():
        cv_scores = cross_val_score(pipe, X_train, y_train, cv=cv, scoring="f1_macro")
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)
        acc = accuracy_score(y_test, preds)
        f1 = f1_score(y_test, preds, average="macro")
        cv_mean = float(cv_scores.mean())

        resultados[nombre] = {
            "accuracy_test": round(float(acc), 4),
            "f1_macro_test": round(float(f1), 4),
            "f1_cv_5fold": round(cv_mean, 4),
        }
        print(
            f"  • {nombre:22s} | Test Acc: {acc:.2%} | Test F1: {f1:.2%} | CV(5-fold): {cv_mean:.2%}"
        )

        score_actual = (cv_mean, f1)
        if score_actual > mejor_tuple:
            mejor_tuple = score_actual
            mejor_nombre = nombre

    # Reentrenar el mejor pipeline con el 100% del dataset validado para producción
    modelo_final = candidatos[mejor_nombre]
    modelo_final.fit(X_train, y_train)
    report_dict = classification_report(
        y_test, modelo_final.predict(X_test), output_dict=True, zero_division=0
    )

    # Fit final con todo el dataset
    modelo_final.fit(X, y)
    joblib.dump(modelo_final, MODEL_PATH)

    metrics = {
        "modelo_ganador": mejor_nombre,
        "algoritmo_legible": {
            "LinearSVC_Calibrado": "TF-IDF + SVM Lineal (CalibratedClassifierCV)",
            "LogisticRegression": "TF-IDF + Regresión Logística",
            "MultinomialNB": "TF-IDF + Naive Bayes Multinomial",
        }[mejor_nombre],
        "total_muestras": int(len(df)),
        "clases": sorted(y.unique().tolist()),
        "accuracy_test": resultados[mejor_nombre]["accuracy_test"],
        "f1_macro_test": resultados[mejor_nombre]["f1_macro_test"],
        "f1_cv_5fold": resultados[mejor_nombre]["f1_cv_5fold"],
        "comparativa_modelos": resultados,
        "reporte_por_clase": {
            k: {
                "precision": round(v["precision"], 4),
                "recall": round(v["recall"], 4),
                "f1_score": round(v["f1-score"], 4),
            }
            for k, v in report_dict.items()
            if k in y.unique()
        },
    }

    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(metrics, f, ensure_ascii=False, indent=2)

    print("-" * 60)
    print(f"  ✓ Modelo ganador: {metrics['algoritmo_legible']}")
    print(f"  ✓ Guardado en: {MODEL_PATH}")
    print("=" * 60)
    return metrics


if __name__ == "__main__":
    entrenar_y_guardar()
