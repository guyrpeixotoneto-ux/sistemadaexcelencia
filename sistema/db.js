// Banco do portal (Postgres). O schema é criado no boot, sem migração à parte.
import pg from "pg";

// No Replit, o banco Postgres do projeto já entrega a DATABASE_URL (com SSL).
export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL || "postgres://localhost/rebanho",
  ...(process.env.DATABASE_SSL === "1" ? { ssl: { rejectUnauthorized: false } } : {}),
  max: 10,
});

export const q = (sql, params) => pool.query(sql, params);

export async function criaSchema() {
  await q(`
    CREATE TABLE IF NOT EXISTS licencas (
      id            SERIAL PRIMARY KEY,
      email         TEXT NOT NULL UNIQUE,
      nome          TEXT NOT NULL DEFAULT '',
      empresa       TEXT NOT NULL DEFAULT '',
      senha_hash    TEXT,
      codigo_hash   TEXT,
      codigo_expira TIMESTAMPTZ,
      ativa         BOOLEAN NOT NULL DEFAULT TRUE,
      validade      DATE,
      criado_em     TIMESTAMPTZ NOT NULL DEFAULT now(),
      ultimo_acesso TIMESTAMPTZ
    );
    CREATE TABLE IF NOT EXISTS sessoes (
      token_hash  TEXT PRIMARY KEY,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      expira      TIMESTAMPTZ NOT NULL,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS sessoes_licenca ON sessoes(licenca_id);
    CREATE TABLE IF NOT EXISTS etapas (
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      agente      TEXT NOT NULL,
      etapa       TEXT NOT NULL,
      feito_em    TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (licenca_id, agente, etapa)
    );
    CREATE TABLE IF NOT EXISTS cerebros (
      licenca_id    INTEGER PRIMARY KEY REFERENCES licencas(id) ON DELETE CASCADE,
      dados         JSONB NOT NULL DEFAULT '{}'::jsonb,
      versao        INTEGER NOT NULL DEFAULT 1,
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS conversas (
      id          SERIAL PRIMARY KEY,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      agente      TEXT NOT NULL,
      titulo      TEXT NOT NULL DEFAULT 'Conversa',
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS conversas_licenca ON conversas(licenca_id, agente, atualizado_em DESC);
    CREATE TABLE IF NOT EXISTS mensagens (
      id          SERIAL PRIMARY KEY,
      conversa_id INTEGER NOT NULL REFERENCES conversas(id) ON DELETE CASCADE,
      papel       TEXT NOT NULL CHECK (papel IN ('user','assistant')),
      texto       TEXT NOT NULL,
      tokens_entrada INTEGER NOT NULL DEFAULT 0,
      tokens_saida   INTEGER NOT NULL DEFAULT 0,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS mensagens_conversa ON mensagens(conversa_id, id);
    ALTER TABLE licencas ADD COLUMN IF NOT EXISTS asaas_cliente TEXT;
    ALTER TABLE licencas ADD COLUMN IF NOT EXISTS asaas_assinatura TEXT;
    CREATE TABLE IF NOT EXISTS asaas_eventos (
      id          TEXT PRIMARY KEY,
      evento      TEXT NOT NULL,
      pagamento   TEXT,
      licenca_id  INTEGER REFERENCES licencas(id) ON DELETE SET NULL,
      resultado   TEXT NOT NULL DEFAULT '',
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS asaas_eventos_pagamento ON asaas_eventos(pagamento);
    -- A venda pela Cakto: o id da assinatura na licença e cada evento recebido (id = evento:pedido, para não tratar duas vezes).
    ALTER TABLE licencas ADD COLUMN IF NOT EXISTS cakto_assinatura TEXT;
    CREATE TABLE IF NOT EXISTS cakto_eventos (
      id          TEXT PRIMARY KEY,
      evento      TEXT NOT NULL,
      pedido      TEXT,
      licenca_id  INTEGER REFERENCES licencas(id) ON DELETE SET NULL,
      resultado   TEXT NOT NULL DEFAULT '',
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS cakto_eventos_pedido ON cakto_eventos(pedido);
    -- A assinatura de cada evento: diz se uma compra aprovada é de uma assinatura que já passou por aqui (a antiga, depois de trocar de plano).
    ALTER TABLE cakto_eventos ADD COLUMN IF NOT EXISTS assinatura TEXT;
    CREATE INDEX IF NOT EXISTS cakto_eventos_assinatura ON cakto_eventos(assinatura);

    -- O Motor no portal: o Marco Zero, as ovelhas ativas, a rodada da semana, as entregas e as pesquisas.
    CREATE TABLE IF NOT EXISTS marco_zero (
      licenca_id    INTEGER PRIMARY KEY REFERENCES licencas(id) ON DELETE CASCADE,
      dados         JSONB NOT NULL DEFAULT '{}'::jsonb,
      feito_em      TIMESTAMPTZ,
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS ativacoes (
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      agente      TEXT NOT NULL,
      ativada_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
      antecipada  BOOLEAN NOT NULL DEFAULT FALSE,
      engatada_em TIMESTAMPTZ,
      PRIMARY KEY (licenca_id, agente)
    );
    CREATE TABLE IF NOT EXISTS rodadas (
      id          SERIAL PRIMARY KEY,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      semana      DATE NOT NULL,
      estado      TEXT NOT NULL DEFAULT 'aberta' CHECK (estado IN ('aberta','processando','fechada')),
      prioridade  TEXT,
      resumo      TEXT,
      erro        TEXT,
      criada_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      fechada_em  TIMESTAMPTZ,
      UNIQUE (licenca_id, semana)
    );
    CREATE TABLE IF NOT EXISTS respostas (
      rodada_id   INTEGER NOT NULL REFERENCES rodadas(id) ON DELETE CASCADE,
      agente      TEXT NOT NULL,
      pergunta    TEXT NOT NULL,
      texto       TEXT NOT NULL DEFAULT '',
      prova       TEXT,
      nao_sei     BOOLEAN NOT NULL DEFAULT FALSE,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (rodada_id, agente, pergunta)
    );
    CREATE TABLE IF NOT EXISTS entregas (
      id          SERIAL PRIMARY KEY,
      rodada_id   INTEGER NOT NULL REFERENCES rodadas(id) ON DELETE CASCADE,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      agente      TEXT NOT NULL,
      texto       TEXT NOT NULL,
      propostas   JSONB NOT NULL DEFAULT '[]'::jsonb,
      engate      JSONB,
      aprovada_em TIMESTAMPTZ,
      tokens_entrada INTEGER NOT NULL DEFAULT 0,
      tokens_saida   INTEGER NOT NULL DEFAULT 0,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (rodada_id, agente)
    );
    CREATE INDEX IF NOT EXISTS entregas_licenca ON entregas(licenca_id, agente, criado_em DESC);
    CREATE TABLE IF NOT EXISTS pesquisas (
      token       TEXT PRIMARY KEY,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      tipo        TEXT NOT NULL CHECK (tipo IN ('cliente','equipe')),
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (licenca_id, tipo)
    );
    CREATE TABLE IF NOT EXISTS pesquisa_respostas (
      id          SERIAL PRIMARY KEY,
      token       TEXT NOT NULL REFERENCES pesquisas(token) ON DELETE CASCADE,
      nota        INTEGER NOT NULL CHECK (nota BETWEEN 0 AND 10),
      motivo      TEXT NOT NULL DEFAULT '',
      contato     TEXT,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS pesquisa_respostas_token ON pesquisa_respostas(token, criado_em);
    -- As sugestões que cada ovelha prepara ao abrir a rodada, para o dono só confirmar.
    -- itens: [{"pergunta":"poucas","texto":"...","porque":"..."}]. estado: preparando, pronta ou erro.
    CREATE TABLE IF NOT EXISTS sugestoes (
      rodada_id   INTEGER NOT NULL REFERENCES rodadas(id) ON DELETE CASCADE,
      agente      TEXT NOT NULL,
      estado      TEXT NOT NULL DEFAULT 'preparando' CHECK (estado IN ('preparando','pronta','erro')),
      itens       JSONB NOT NULL DEFAULT '[]'::jsonb,
      tokens_entrada INTEGER NOT NULL DEFAULT 0,
      tokens_saida   INTEGER NOT NULL DEFAULT 0,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (rodada_id, agente)
    );
    -- De onde veio a resposta: escrita pelo dono (NULL), a sugestão aceita, ajustada ou recusada.
    ALTER TABLE respostas ADD COLUMN IF NOT EXISTS origem TEXT;
    -- O resumo da semana em partes (manchete, decisões, sinais) e as respostas do dono às decisões.
    ALTER TABLE rodadas ADD COLUMN IF NOT EXISTS painel JSONB;
    ALTER TABLE rodadas ADD COLUMN IF NOT EXISTS decisoes JSONB NOT NULL DEFAULT '[]'::jsonb;
    -- A Árvore de Decisão do fim da rodada: as perguntas e os focos que o Shepherd montou, e o foco que o dono escolheu.
    -- O título do foco escolhido também vai para "prioridade", o campo de sempre.
    ALTER TABLE rodadas ADD COLUMN IF NOT EXISTS arvore JSONB;
    ALTER TABLE rodadas ADD COLUMN IF NOT EXISTS arvore_tokens_entrada INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE rodadas ADD COLUMN IF NOT EXISTS arvore_tokens_saida INTEGER NOT NULL DEFAULT 0;
    -- Os números que a empresa acompanha (indicadores.js). O histórico não é copiado aqui: vem das respostas
    -- da rodada e da linha de base do foco. A direção é sempre explícita: quem combinou fica em direcao_origem.
    CREATE TABLE IF NOT EXISTS indicadores (
      id                SERIAL PRIMARY KEY,
      licenca_id        INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      chave             TEXT NOT NULL,
      nome              TEXT NOT NULL,
      unidade           TEXT NOT NULL DEFAULT '',
      meta              TEXT NOT NULL DEFAULT '',
      direcao           JSONB,
      direcao_origem    TEXT CHECK (direcao_origem IN ('escolha','dono')),
      direcao_rodada_id INTEGER REFERENCES rodadas(id) ON DELETE SET NULL,
      critico           BOOLEAN NOT NULL DEFAULT FALSE,
      origem            TEXT NOT NULL CHECK (origem IN ('foco','marco_zero')),
      criado_em         TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (licenca_id, chave)
    );
    -- O número da resposta, quando o dono confirmou qual era (o texto tinha mais de um número).
    ALTER TABLE respostas ADD COLUMN IF NOT EXISTS valor NUMERIC;
    -- A entrevista do Shepherd (o Começar em conversa): as mensagens, na ordem.
    CREATE TABLE IF NOT EXISTS entrevistas (
      licenca_id  INTEGER PRIMARY KEY REFERENCES licencas(id) ON DELETE CASCADE,
      mensagens   JSONB NOT NULL DEFAULT '[]'::jsonb,
      tokens_entrada INTEGER NOT NULL DEFAULT 0,
      tokens_saida   INTEGER NOT NULL DEFAULT 0,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    -- O Plano da Excelência: os 90 dias, semana a semana. estado: preparando, pronto, aprovado ou erro.
    -- partes: o que cada ovelha respondeu ({"aurora-rotina":{"estado":"pronta","objetivo":"..."}}). dados: o plano.
    CREATE TABLE IF NOT EXISTS planos (
      licenca_id  INTEGER PRIMARY KEY REFERENCES licencas(id) ON DELETE CASCADE,
      estado      TEXT NOT NULL DEFAULT 'preparando' CHECK (estado IN ('preparando','pronto','aprovado','erro')),
      inicio      DATE NOT NULL,
      dados       JSONB,
      partes      JSONB NOT NULL DEFAULT '{}'::jsonb,
      conversa    JSONB NOT NULL DEFAULT '[]'::jsonb,
      erro        TEXT,
      tokens_entrada INTEGER NOT NULL DEFAULT 0,
      tokens_saida   INTEGER NOT NULL DEFAULT 0,
      aprovado_em TIMESTAMPTZ,
      geracao     INTEGER NOT NULL DEFAULT 1,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    -- O que o dono marcou como feito em cada ação do plano: { "s1a2": { "estado", "em", "texto" } }.
    ALTER TABLE planos ADD COLUMN IF NOT EXISTS marcas JSONB NOT NULL DEFAULT '{}'::jsonb;
    -- A passagem de uma ovelha para a próxima: a conversa com o Shepherd a cada troca (uma por semana).
    CREATE TABLE IF NOT EXISTS passagens (
      id          SERIAL PRIMARY KEY,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      ovelha      TEXT NOT NULL,
      semana      DATE NOT NULL,
      estado      TEXT NOT NULL DEFAULT 'aberta' CHECK (estado IN ('aberta','seguiu','esperou')),
      mensagens   JSONB NOT NULL DEFAULT '[]'::jsonb,
      fim         BOOLEAN NOT NULL DEFAULT FALSE,
      recomenda   TEXT,
      proposta    JSONB,
      tokens_entrada INTEGER NOT NULL DEFAULT 0,
      tokens_saida   INTEGER NOT NULL DEFAULT 0,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      fechada_em  TIMESTAMPTZ,
      UNIQUE (licenca_id, ovelha, semana)
    );
    -- Os ciclos anteriores: o que o dono fez antes de Recomeçar (cérebro, Marco Zero, entrevista, plano, rodadas).
    CREATE TABLE IF NOT EXISTS ciclos (
      id          SERIAL PRIMARY KEY,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      dados       JSONB NOT NULL,
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS ciclos_licenca ON ciclos(licenca_id, criado_em DESC);
    -- Os planos de assinatura (assinatura.js): o plano da licença, o que conta na franquia e os pacotes extras.
    ALTER TABLE licencas ADD COLUMN IF NOT EXISTS plano TEXT;
    -- O download (plano No seu Claude): comprado uma vez, vale para sempre, mesmo depois de uma assinatura acabar.
    -- ponte_em: quando o cliente do download usou o primeiro mês do Essencial com desconto (uma vez só).
    ALTER TABLE licencas ADD COLUMN IF NOT EXISTS vitalicio BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE licencas ADD COLUMN IF NOT EXISTS ponte_em TIMESTAMPTZ;
    -- O e-mail "seu 1º mês acaba em 3 dias" já foi (uma vez só).
    ALTER TABLE licencas ADD COLUMN IF NOT EXISTS aviso_ponte_em TIMESTAMPTZ;
    -- Configurações feitas na Administração (ex.: 'lancamento': os links e preços do download e do 1º mês).
    CREATE TABLE IF NOT EXISTS config (
      chave         TEXT PRIMARY KEY,
      valor         JSONB NOT NULL,
      atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE conversas ADD COLUMN IF NOT EXISTS contexto TEXT;
    CREATE TABLE IF NOT EXISTS usos (
      id          SERIAL PRIMARY KEY,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      tipo        TEXT NOT NULL,
      em          TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS usos_licenca ON usos(licenca_id, tipo, em);
    CREATE TABLE IF NOT EXISTS extras (
      id          SERIAL PRIMARY KEY,
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      mes         DATE NOT NULL,
      conversas   INTEGER NOT NULL,
      origem      TEXT NOT NULL DEFAULT '',
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS extras_licenca ON extras(licenca_id, mes);
    CREATE TABLE IF NOT EXISTS lembretes (
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      tipo        TEXT NOT NULL,
      semana      DATE NOT NULL,
      enviado_em  TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (licenca_id, tipo, semana)
    );
    CREATE TABLE IF NOT EXISTS lista_espera (
      licenca_id  INTEGER NOT NULL REFERENCES licencas(id) ON DELETE CASCADE,
      produto     TEXT NOT NULL,
      whatsapp    TEXT NOT NULL DEFAULT '',
      criado_em   TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (licenca_id, produto)
    );
  `);
}
