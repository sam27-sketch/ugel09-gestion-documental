-- 1. Habilitar extensión para vectores
create extension if not exists vector;

-- 2. Crear tabla de expedientes (documentos principales)
create table expedientes (
  id uuid primary key default gen_random_uuid(),
  nombre_archivo text not null,
  ruta_archivo text,
  estado text,
  creado_en timestamp with time zone default now()
);

-- 3. Crear tabla para los fragmentos de texto (chunks) y sus embeddings
create table document_chunks (
  id uuid primary key default gen_random_uuid(),
  expediente_id uuid references expedientes(id) on delete cascade,
  contenido text not null,
  embedding vector(768) -- 768 es la dimensión para gemini-embedding-001 (o text-embedding-004)
);

-- 4. Crear función para buscar documentos por similitud (RAG)
create or replace function match_documentos (
  query_embedding vector(768),
  match_threshold float,
  match_count int
)
returns table (
  id uuid,
  expediente_id uuid,
  contenido text,
  similitud float
)
language sql
as $$
  select
    document_chunks.id,
    document_chunks.expediente_id,
    document_chunks.contenido,
    1 - (document_chunks.embedding <=> query_embedding) as similitud
  from document_chunks
  where 1 - (document_chunks.embedding <=> query_embedding) > match_threshold
  order by document_chunks.embedding <=> query_embedding
  limit match_count;
$$;


-- 5. Función para vaciar tablas y reiniciar el contador del ID a 1
create or replace function reiniciar_tablas()
returns void
language plpgsql
security definer
as $$
begin
  truncate table document_chunks, expedientes restart identity cascade;
end;
$$;
