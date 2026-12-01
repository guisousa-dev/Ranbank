/*
 * Base do banco: respostas, leitura de valores e operações atômicas.
 * Regra principal: todo dinheiro se move dentro de `atomically`. Ou a operação acontece inteira, ou nada muda.
 */

import type { NeonQueryFunction } from "@neondatabase/serverless";
import { compare } from "bcryptjs";

export type Sql = NeonQueryFunction<false, false>;
// Neon rows are runtime data with a schema validated by the existing Flyway migrations.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

const noStore = { "cache-control": "no-store" };

export const json = (body: unknown, status = 200, headers?: HeadersInit) =>
  Response.json(body, { status, headers: { ...noStore, ...headers } });
export const error = (message: string, status = 400) => json({ message }, status);
export const money = (value: unknown) => Number(value ?? 0);
export const digits = (value: unknown) => String(value ?? "").replace(/\D/g, "");

export async function body(request: Request): Promise<Row> {
  try { return (await request.json() as Row) ?? {}; } catch { return {}; }
}

/** Maior valor aceito numa operação. Evita números absurdos digitados por engano. */
const MAX_AMOUNT = 1_000_000;

/** Lê um valor em reais com no máximo 2 casas. Tudo que não for um valor positivo e normal vira 0. */
export function amountOf(value: unknown) {
  const number = typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : 0;
  if (!Number.isFinite(number) || number <= 0 || number > MAX_AMOUNT) return 0;
  return Math.round(number * 100) / 100;
}

/** Texto curto digitado pela pessoa: sem espaços sobrando e com tamanho limitado. */
export const textOf = (value: unknown, max: number) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Porcentagem entre 0 e `max`, ou null quando não for um número válido. */
export function percentOf(value: unknown, max: number) {
  const number = Number(value);
  return value !== null && value !== undefined && value !== "" && Number.isFinite(number) && number >= 0 && number <= max ? Math.round(number * 100) / 100 : null;
}

export const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));

/** Dia de hoje em Brasília, no formato AAAA-MM-DD. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

export async function verifyTransactionPin(data: Row, account: Row): Promise<boolean> {
  const pin = String(data.transactionPin ?? "");
  return /^\d{4}$/.test(pin) && Boolean(account.transaction_pin_hash) && await compare(pin, account.transaction_pin_hash);
}

export const WRONG_PIN = "Senha de 4 dígitos incorreta.";

/* Operações atômicas ------------------------------------------------------ */

export type Step = [text: string, params?: unknown[]];

/** Uma regra do banco disse "não". A mensagem já vem pronta para a pessoa. */
export class RuleError extends Error {
  readonly needsApproval: boolean;
  constructor(message: string, needsApproval = false) {
    super(message);
    this.needsApproval = needsApproval;
  }
}

const RULE = "RB422";
const NEEDS_APPROVAL = "RB409";
const RETRY = new Set(["40P01", "40001"]);

export const errorCode = (cause: unknown) => String((cause as { code?: unknown } | null)?.code ?? "");

/** Executa todos os passos numa transação só. Se um falhar, nenhum vale. */
export async function atomically(sql: Sql, steps: Step[]): Promise<Row[][]> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await sql.transaction(steps.map(([text, params]) => sql.query(text, params ?? []))) as Row[][];
    } catch (cause) {
      const code = errorCode(cause);
      if (code === RULE || code === NEEDS_APPROVAL) throw new RuleError((cause as Error).message, code === NEEDS_APPROVAL);
      // Duas operações cruzadas ao mesmo tempo: o Postgres desfaz uma, e ela tenta de novo.
      if (RETRY.has(code) && attempt < 3) continue;
      throw cause;
    }
  }
}

/** Passo que precisa mudar pelo menos uma linha. Se não mudar, desfaz tudo e mostra a mensagem. */
export function gate(change: string, params: unknown[], message: string): Step {
  return [`WITH done AS (${change}) SELECT rb_require((SELECT COUNT(*) FROM done) > 0, $${params.length + 1}::text) AS ok`, [...params, message]];
}

export type Transfer = { from: number; to: number; amount: number; outTitle: string; inTitle: string; outDetail: string; inDetail: string; ref?: string; idempotency?: string };

/** Passo que tira de uma conta e põe na outra, com as duas linhas no extrato. */
export const transferStep = (t: Transfer): Step => [
  `SELECT rb_transfer($1::bigint,$2::bigint,$3::numeric,$4::text,$5::text,$6::text,$7::text,$8::text,$9::text) AS id`,
  [t.from, t.to, t.amount, t.outTitle, t.inTitle, t.outDetail, t.inDetail, t.ref ?? null, t.idempotency ?? null],
];

export const noticeStep = (accountId: number, type: string, title: string, message: string, ref?: string | number): Step => [
  `INSERT INTO notifications(account_id,notification_type,title,message,reference_id,created_at) VALUES($1,$2,$3,$4,$5,CURRENT_TIMESTAMP)`,
  [accountId, type, title.slice(0, 255), message.slice(0, 1000), ref === undefined ? null : String(ref)],
];

export const reais = (value: number) => `R$ ${value.toFixed(2)}`;

/* Contas ------------------------------------------------------------------- */

/** Contas do sistema: ninguém entra nelas. São de onde sai o dinheiro criado e para onde vão contas de exemplo e doações. */
export const SYSTEM = { treasury: 9000001, companies: 9000002, donations: 9000003 } as const;

/** Contas em que uma pessoa adulta entra. Crianças (CHILD) e carteiras de turma (WALLET) têm regras próprias. */
export const isAdult = (account: Row) => account.role === "CUSTOMER" || account.role === "ADMIN";

/** Número de conta ainda não usado. */
export async function freeAccountId(sql: Sql): Promise<number> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const id = crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000;
    const used = await sql.query(`SELECT 1 FROM bank_accounts WHERE id=$1`, [id]);
    if (!used.length) return id;
  }
  throw new Error("Sem número de conta livre");
}

export const accountNumberOf = (id: number) => `${String(id).padStart(6, "0")}-${id % 10}`;

/** Passo que abre uma carteira sem senha (caixa da turma ou carteira do aluno). Ninguém entra nela: só o servidor move. */
export const walletStep = (id: number, name: string): Step => [
  `INSERT INTO bank_accounts(id,customer_name,account_number,balance,savings_balance,savings_goal,card_limit,card_spent,card_blocked,role,created_at,active,version)
   VALUES($1,$2,$3,0,0,0,0,0,TRUE,'WALLET',CURRENT_TIMESTAMP,TRUE,0)`,
  [id, name.slice(0, 120), accountNumberOf(id)],
];

/* Tempo -------------------------------------------------------------------- */

/** Coloca a conta em dia: juros, mesada, agendamentos e boletos vencidos. */
export async function settle(sql: Sql, accountId: number) {
  await atomically(sql, [[`SELECT rb_settle($1::bigint)`, [accountId]]]);
}

let lastSweep = 0;

/** De tempos em tempos, qualquer visita também adianta as pendências das outras contas. */
export async function sweep(sql: Sql) {
  if (Date.now() - lastSweep < 60_000) return;
  lastSweep = Date.now();
  try { await atomically(sql, [[`SELECT rb_sweep(25)`]]); }
  catch (cause) { console.error("[RanBank] pendências", cause instanceof Error ? cause.message : String(cause)); }
}
