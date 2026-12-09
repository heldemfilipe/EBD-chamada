-- ══════════════════════════════════════════════════════════════════════════════
-- SCRIPT: Pedidos e pagamentos das revistas da EBD (por trimestre)
--
-- O pedido tem uma lista própria de revistas: copiar alunos/professores para o
-- pedido NÃO altera turmas, alunos nem a chamada. Mover alguém de turma no
-- pedido só muda a linha do pedido.
--
-- Idempotente — seguro rodar mais de uma vez. Requer a migration 009 (congregações).
-- Execute no Supabase SQL Editor.
-- ══════════════════════════════════════════════════════════════════════════════

-- ─── 1. Novo módulo de permissão: 'revistas' ─────────────────────────────────
ALTER TABLE permissoes_modulos DROP CONSTRAINT IF EXISTS permissoes_modulos_modulo_check;
ALTER TABLE permissoes_modulos ADD CONSTRAINT permissoes_modulos_modulo_check
  CHECK (modulo IN ('dashboard','alunos','professores','turmas','chamada','escala','relatorios','usuarios','revistas'));

ALTER TABLE perfis_acesso_modulos DROP CONSTRAINT IF EXISTS perfis_acesso_modulos_modulo_check;
ALTER TABLE perfis_acesso_modulos ADD CONSTRAINT perfis_acesso_modulos_modulo_check
  CHECK (modulo IN ('dashboard','alunos','professores','turmas','chamada','escala','relatorios','usuarios','revistas'));

-- ─── 2. Categorias de revista (Adultos, Jovens, Juniores...) ─────────────────
CREATE TABLE IF NOT EXISTS revista_categorias (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  congregacao_id  UUID NOT NULL REFERENCES congregacoes(id) ON DELETE CASCADE,
  nome            TEXT NOT NULL,
  faixa_idade     TEXT,                       -- texto livre: "13-14", "7-8"
  ordem           INT  NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_revista_categorias_cong ON revista_categorias(congregacao_id);

-- Em qual categoria de revista cada turma entra no resumo do pedido
ALTER TABLE turmas ADD COLUMN IF NOT EXISTS revista_categoria_id UUID
  REFERENCES revista_categorias(id) ON DELETE SET NULL;

-- ─── 3. Pedido do trimestre (com os preços daquele trimestre) ────────────────
CREATE TABLE IF NOT EXISTS revista_pedidos (
  id                 UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  congregacao_id     UUID NOT NULL REFERENCES congregacoes(id) ON DELETE CASCADE,
  ano                INT  NOT NULL,
  trimestre          INT  NOT NULL CHECK (trimestre BETWEEN 1 AND 4),
  preco_professor    NUMERIC(10,2) NOT NULL DEFAULT 15,
  preco_aluno        NUMERIC(10,2) NOT NULL DEFAULT 12,
  preco_livro_apoio  NUMERIC(10,2) NOT NULL DEFAULT 20,
  observacoes        TEXT,                    -- observações do resumo enviado no pedido
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (congregacao_id, ano, trimestre)
);

-- ─── 4. Revistas do pedido (uma linha por revista/pessoa) ────────────────────
CREATE TABLE IF NOT EXISTS revista_itens (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pedido_id     UUID NOT NULL REFERENCES revista_pedidos(id) ON DELETE CASCADE,
  turma_id      UUID REFERENCES turmas(id) ON DELETE SET NULL,  -- turma da revista (só no pedido)
  origem        TEXT NOT NULL CHECK (origem IN ('aluno','professor','avulso','reserva')),
  aluno_id      UUID REFERENCES alunos(id) ON DELETE SET NULL,
  professor_id  UUID REFERENCES professores(id) ON DELETE SET NULL,
  nome          TEXT,                         -- reserva pode ficar sem nome
  telefone      TEXT,                         -- da pessoa avulsa, ou só para a cobrança (aluno/professor)
  tipo          TEXT NOT NULL DEFAULT 'aluno' CHECK (tipo IN ('professor','aluno','livro_apoio')),
  quantidade    INT  NOT NULL DEFAULT 1 CHECK (quantidade > 0),
  livro_apoio   BOOLEAN NOT NULL DEFAULT FALSE,             -- leva também o livro de apoio
  recebido      BOOLEAN NOT NULL DEFAULT FALSE,
  pago          BOOLEAN NOT NULL DEFAULT FALSE,
  pagador_id    UUID REFERENCES revista_itens(id) ON DELETE SET NULL,  -- quem paga (null = a própria pessoa)
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_revista_itens_pedido ON revista_itens(pedido_id);
-- Para quem já rodou a primeira versão deste script
ALTER TABLE revista_itens ADD COLUMN IF NOT EXISTS livro_apoio BOOLEAN NOT NULL DEFAULT FALSE;
-- Cargo eclesiástico da pessoa avulsa (aluno/professor usam o do cadastro)
ALTER TABLE revista_itens ADD COLUMN IF NOT EXISTS cargo TEXT;

-- ─── 4b. Pagadores fora da EBD (ex.: o pai de uma aluna) ────────────────────
-- Só para cobrança: não entram em alunos, turmas, chamada nem na lista de revistas.
CREATE TABLE IF NOT EXISTS revista_pagadores (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  congregacao_id  UUID NOT NULL REFERENCES congregacoes(id) ON DELETE CASCADE,
  nome            TEXT NOT NULL,
  telefone        TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_revista_pagadores_cong ON revista_pagadores(congregacao_id);
-- Cargo (Presbítero, Diácono...): também ajuda a diferenciar pessoas com o mesmo nome
ALTER TABLE revista_pagadores ADD COLUMN IF NOT EXISTS cargo TEXT;
ALTER TABLE revista_itens ADD COLUMN IF NOT EXISTS pagador_externo_id UUID
  REFERENCES revista_pagadores(id) ON DELETE SET NULL;

-- Pagador cadastrado na EBD que não pega revista (ex.: paga a do cônjuge).
-- Nome, telefone e cargo vêm do cadastro; o telefone daqui só substitui para a cobrança.
ALTER TABLE revista_pagadores ADD COLUMN IF NOT EXISTS aluno_id UUID REFERENCES alunos(id) ON DELETE SET NULL;
ALTER TABLE revista_pagadores ADD COLUMN IF NOT EXISTS professor_id UUID REFERENCES professores(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS revista_pagadores_aluno_uk ON revista_pagadores(congregacao_id, aluno_id) WHERE aluno_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS revista_pagadores_professor_uk ON revista_pagadores(congregacao_id, professor_id) WHERE professor_id IS NOT NULL;

-- ─── 5. Ajustes manuais do resumo (números enviados no pedido) ───────────────
CREATE TABLE IF NOT EXISTS revista_resumo_ajustes (
  pedido_id     UUID NOT NULL REFERENCES revista_pedidos(id) ON DELETE CASCADE,
  categoria_id  UUID NOT NULL REFERENCES revista_categorias(id) ON DELETE CASCADE,
  professor     INT,
  aluno         INT,
  livro_apoio   INT,
  PRIMARY KEY (pedido_id, categoria_id)
);

-- ─── 6. Mensagem de cobrança pelo WhatsApp (por congregação) ─────────────────
CREATE TABLE IF NOT EXISTS revista_config (
  congregacao_id     UUID PRIMARY KEY REFERENCES congregacoes(id) ON DELETE CASCADE,
  mensagem_cobranca  TEXT NOT NULL,
  chave_pix          TEXT,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Acesso somente pelo servidor (mesmo padrão da migration 009)
ALTER TABLE revista_categorias     ENABLE ROW LEVEL SECURITY;
ALTER TABLE revista_pedidos        ENABLE ROW LEVEL SECURITY;
ALTER TABLE revista_itens          ENABLE ROW LEVEL SECURITY;
ALTER TABLE revista_resumo_ajustes ENABLE ROW LEVEL SECURITY;
ALTER TABLE revista_config         ENABLE ROW LEVEL SECURITY;
ALTER TABLE revista_pagadores      ENABLE ROW LEVEL SECURITY;

-- ─── 7. Verificação ──────────────────────────────────────────────────────────
SELECT table_name FROM information_schema.tables
WHERE table_name IN ('revista_categorias','revista_pedidos','revista_itens','revista_resumo_ajustes','revista_config','revista_pagadores')
ORDER BY table_name;
