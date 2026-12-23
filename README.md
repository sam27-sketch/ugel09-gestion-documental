# 📄 Gestión Documental UGEL 09 — Sistema con Inteligencia Artificial

Sistema web de gestión documental para la **UGEL 09 (Huaura)** que permite digitalizar, clasificar automáticamente y consultar expedientes oficiales mediante OCR e Inteligencia Artificial (RAG).

---

## ✨ Características

- **OCR Inteligente:** Extrae texto de PDFs digitales y escaneados o imágenes usando PyMuPDF, Tesseract OCR y Gemini Vision como respaldo.
- **Clasificación con Machine Learning local:** Modelo propio entrenado con **scikit-learn** (`TF-IDF + SVM Lineal Calibrado`) que clasifica automáticamente **Oficio**, **Informe**, **Resolución**, **Memorándum** y **Expediente docente** sin usar APIs externas, más extracción local NLP de remitentes, DNIs, números de documento, folios y fechas.
- **Panel de Analítica en tiempo real:** Indicadores KPI y distribución documental por categoría.
- **Chat IA (RAG):** Asistente virtual con Gemini API que responde preguntas sobre los documentos almacenados usando búsqueda vectorial (`pgvector`) y muestra botones directos a los expedientes citados.
- **Seguridad Institucional:** Autenticación con Supabase Auth (tokens Bearer JWT), validación estricta de formatos (`PDF`, `JPG`, `PNG`) y límite máximo de **25 MB** tanto en cliente como en servidor.

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
|------|-------------|
| **Frontend** | React 19, TypeScript, CSS Puro, Vite, Lucide Icons |
| **Backend** | Python 3.10+, FastAPI, Uvicorn |
| **Machine Learning** | scikit-learn (`TfidfVectorizer` + `CalibratedClassifierCV(LinearSVC)`), joblib, pandas |
| **Base de Datos & Storage** | Supabase (PostgreSQL + `pgvector` + Auth + Storage) |
| **Chat IA & OCR** | Google Gemini API (solo Chat RAG y embeddings), PyMuPDF, Tesseract OCR |

---

## 📁 Estructura del Proyecto

```text
PROYECTUGEL09/
├── backend/
│   ├── app/
│   │   ├── core/
│   │   │   ├── config.py          # Configuración, clientes Supabase y Gemini
│   │   │   └── security.py        # Validación de tokens JWT
│   │   ├── routes/
│   │   │   ├── auth.py            # /login/
│   │   │   ├── chat.py            # /chat/ (RAG)
│   │   │   └── expedientes.py     # /upload/, /expedientes/, /ml/metrics, DELETE
│   │   └── services/
│   │       ├── ai_service.py      # Embeddings vectoriales para el Chat RAG
│   │       ├── ml_service.py      # Clasificación ML local + extractor NLP
│   │       └── ocr_service.py     # Extracción de texto, OCR y chunking
│   ├── ml/
│   │   ├── dataset_ugel09.csv     # Dataset etiquetado de documentos UGEL 09
│   │   ├── train_model.py         # Entrenamiento y comparación de modelos ML
│   │   ├── modelo_ugel09.joblib   # Modelo entrenado serializado
│   │   └── metrics.json           # Métricas de precisión, F1 y validación cruzada
│   ├── scripts/
│   │   ├── crear_usuarios.py      # Creación inicial de cuentas en Supabase
│   │   └── limpiar_tablas.py      # Limpieza de tablas y Storage
│   ├── main.py                    # Punto de entrada FastAPI
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── Procfile
│   ├── runtime.txt
│   └── .env.example
├── frontend/
│   ├── public/
│   │   └── img/
│   │       └── logo-ugel09.png
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/              # LoginView
│   │   │   ├── chat/              # ChatView
│   │   │   ├── documents/         # UploadView, SearchView, ExpedientesView, DashboardStats, DocumentModal
│   │   │   └── layout/            # Topbar, ToastContainer
│   │   ├── config/                # Constantes y URL del API
│   │   ├── services/              # Clientes API, Supabase Auth e IndexedDB
│   │   ├── styles/                # tokens.css, login.css, app.css (CSS puro)
│   │   ├── types/                 # Interfaces TypeScript
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── database/
│   └── supabase_setup.sql         # Tablas, pgvector y función match_documentos
├── scripts/
│   ├── iniciar_backend.bat        # Inicia FastAPI en puerto 8000
│   ├── iniciar_frontend.bat       # Inicia Vite React en puerto 3000
│   ├── iniciar_todo.bat           # Inicia ambos servidores y abre el navegador
│   └── limpiar_base_datos.bat     # Reinicia registros en Supabase
├── .gitignore
└── README.md
```

---

## 🚀 Ejecución Local

### Opción rápida (Windows)
Ejecuta `scripts/iniciar_todo.bat` para levantar automáticamente el backend y el frontend.

### Opción manual
1. **Backend:**
   ```bash
   cd backend
   pip install -r requirements.txt
   python -m uvicorn main:app --port 8000
   ```
2. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

Abrir **[http://localhost:3000/](http://localhost:3000/)** en el navegador.

---

## 🌐 Build de Producción

```bash
cd frontend
npm run build
```
Genera la carpeta optimizada `frontend/dist/` lista para desplegar en **Netlify** o **Vercel**, mientras que `backend/` incluye `Dockerfile`, `Procfile` y `runtime.txt` listos para **Railway** o **Render**.
