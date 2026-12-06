-- Permite respostas diretas a comentários sem alterar os registros existentes.
-- Comentários já publicados permanecem como comentários raiz (NULL).
ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS parent_comment_id uuid
  REFERENCES public.comments(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS comments_parent_comment_id_idx
  ON public.comments (parent_comment_id);
