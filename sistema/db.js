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
  `);
}
