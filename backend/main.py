import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import CORS_ORIGINS
from app.routes import auth, chat, expedientes

app = FastAPI(title="UGEL 09 API - Gestión Documental e IA")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(expedientes.router)
app.include_router(chat.router)


@app.get("/", tags=["Estado"])
def read_root():
    return {"message": "API UGEL 09 con IA RAG funcionando correctamente"}


if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
