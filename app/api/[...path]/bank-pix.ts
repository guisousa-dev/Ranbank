/* Pix entre contas do RanBank: achar quem recebe, enviar e agendar. */

import { RuleError, WRONG_PIN, amountOf, atomically, body, digits, error, errorCode, gate, isDate, json, money, noticeStep, reais, today, transferStep, verifyTransactionPin, type Row, type Sql, type Step } from "./bank-core";
import { askGuardian } from "./bank-family";

export function normalizePixKey(value: unknown) {
  const raw = String(value ?? "").trim();
  if (raw.includes("@")) return raw.toLowerCase();
  // Chave aleatória tem letras: não pode virar só números.
  return /[a-z]/i.test(raw) ? raw.toLowerCase() : digits(raw) || raw.toLowerCase();
}

/** Conta dona da chave. Contas desativadas não recebem. */
export async function pixRecipient(sql: Sql, key: unknown) {
  const rows = await sql.query(
    `SELECT a.id,a.customer_name,a.account_number,a.role,k.display_key,k.key_type FROM pix_keys k JOIN bank_accounts a ON a.id=k.account_id
     WHERE k.normalized_key=$1 AND a.active=TRUE AND a.deleted_at IS NULL`, [normalizePixKey(key)]);
  return rows[0] as Row | undefined;
}

export type PixData = { id: string; from: Row; to: Row; amount: number; key: string; idempotency: string };

/** Passos de um Pix: registro, dinheiro e avisos. Rodam sempre juntos. */
export const pixSteps = (pix: PixData): Step[] => [
  [`INSERT INTO pix_transfers(id,sender_account_id,recipient_account_id,pix_key,amount,idempotency_key,status,created_at) VALUES($1,$2,$3,$4,$5::numeric,$6,'COMPLETED',CURRENT_TIMESTAMP)`,
    [pix.id, Number(pix.from.id), Number(pix.to.id), pix.key, pix.amount, pix.idempotency]],
  transferStep({ from: Number(pix.from.id), to: Number(pix.to.id), amount: pix.amount, outTitle: "Pix enviado", inTitle: "Pix recebido", outDetail: `${pix.to.customer_name} · agora`, inDetail: `${pix.from.customer_name} · agora`, ref: pix.id, idempotency: pix.idempotency }),
  noticeStep(Number(pix.from.id), "PIX_SENT", "Pix enviado", `Seu Pix de ${reais(pix.amount)} para ${pix.to.customer_name} foi concluído.`, pix.id),
  noticeStep(Number(pix.to.id), "PIX_RECEIVED", "Pix recebido", `Você recebeu ${reais(pix.amount)} de ${pix.from.customer_name}.`, pix.id),
];

async function receiptOf(sql: Sql, senderId: number, idempotency: string) {
  const rows = await sql.query(
    `SELECT p.*,a.customer_name,a.account_number,t.id AS transaction_id FROM pix_transfers p JOIN bank_accounts a ON a.id=p.recipient_account_id
     LEFT JOIN bank_transactions t ON t.account_id=p.sender_account_id AND t.transfer_id=p.id
     WHERE p.sender_account_id=$1 AND p.idempotency_key=$2 LIMIT 1`, [senderId, idempotency]);
  const row = rows[0] as Row | undefined;
  return row && {
    transferId: row.id, transactionId: Number(row.transaction_id), status: row.status, amount: money(row.amount), timestamp: row.created_at,
    recipientName: row.customer_name, recipientAccount: row.account_number, maskedPixKey: `••••${String(row.pix_key).slice(-4)}`, idempotencyKey: row.idempotency_key,
  };
}

export async function handlePix(sql: Sql, request: Request, path: string, account: Row): Promise<Response | null> {
  const method = request.method.toUpperCase();
  const me = Number(account.id);

  if (method === "GET" && path === "pix/recipients/resolve") {
    const row = await pixRecipient(sql, new URL(request.url).searchParams.get("key"));
    if (!row || Number(row.id) === me) return error(row ? "Não é possível enviar Pix para a própria conta." : "Chave Pix não encontrada.", 422);
    return json({ accountId: Number(row.id), name: row.customer_name, accountNumber: row.account_number, keyType: row.key_type, maskedKey: row.display_key });
  }

  if (method === "POST" && (path === "pix/transfers" || path === "transactions")) {
    const data = await body(request); const amount = amountOf(data.amount);
    const idempotency = (request.headers.get("idempotency-key") || crypto.randomUUID()).slice(0, 64);
    if (!(await verifyTransactionPin(data, account))) return error(WRONG_PIN, 401);
    if (!amount) return error("Informe um valor positivo.", 422);
    let receipt = await receiptOf(sql, me, idempotency);
    if (!receipt) {
      if (amount > money(account.balance)) return error("Saldo insuficiente para realizar este Pix.", 422);
      const recipient = await pixRecipient(sql, data.pixKey);
      if (!recipient || Number(recipient.id) === me) return error(recipient ? "Não é possível enviar Pix para a própria conta." : "Chave Pix não encontrada.", 422);
      const key = normalizePixKey(data.pixKey);
      const steps = pixSteps({ id: crypto.randomUUID(), from: account, to: recipient, amount, key, idempotency });
      if (account.role === "CHILD") {
        const asked = await askGuardian(sql, account, { type: "PIX", amount, description: `Pix para ${recipient.customer_name}`, payload: { to: Number(recipient.id), key } });
        if (asked) return asked;
        steps.unshift([`SELECT rb_child_guard($1::bigint,$2::numeric)`, [me, amount]]);
      }
      try { await atomically(sql, steps); }
      // O mesmo envio chegou duas vezes ao mesmo tempo: vale só o primeiro, e os dois recebem o mesmo comprovante.
      catch (cause) { if (errorCode(cause) !== "23505") throw cause; }
      receipt = await receiptOf(sql, me, idempotency);
      if (!receipt) return error("Não foi possível registrar o Pix. Tente de novo.", 409);
    }
    return path === "transactions"
      ? json({ id: receipt.transactionId, title: "Pix enviado", detail: `${receipt.recipientName} · agora`, amount: -receipt.amount, type: "debit" }, 201)
      : json(receipt, 201);
  }

  if (method === "POST" && path === "banking/schedules") {
    const data = await body(request); const amount = amountOf(data.amount); const date = String(data.scheduledDate ?? "");
    if (!(await verifyTransactionPin(data, account))) return error(WRONG_PIN, 401);
    if (!amount) return error("Informe um valor positivo.", 422);
    if (amount > money(account.balance)) return error("O valor agendado ultrapassa o saldo atual.", 422);
    if (!isDate(date) || date < today()) return error("Escolha hoje ou uma data futura.", 422);
    const recipient = await pixRecipient(sql, data.pixKey);
    if (!recipient || Number(recipient.id) === me) return error(recipient ? "Não é possível agendar Pix para a própria conta." : "Chave Pix não encontrada.", 422);
    const steps: Step[] = [[
      `INSERT INTO scheduled_operation(account_id,kind,recipient,amount,scheduled_date,status,recipient_account_id) VALUES($1,'PIX',$2,$3::numeric,$4::date,'AGENDADO',$5) RETURNING id`,
      [me, recipient.customer_name, amount, date, Number(recipient.id)],
    ]];
    if (account.role === "CHILD") steps.unshift([`SELECT rb_child_guard($1::bigint,$2::numeric)`, [me, amount]]);
    try {
      const results = await atomically(sql, steps);
      return json({ id: Number(results[results.length - 1][0].id), kind: "PIX", recipient: recipient.customer_name, amount, scheduledDate: date, status: "AGENDADO" }, 201);
    } catch (cause) {
      if (cause instanceof RuleError && cause.needsApproval) return error("Para agendar este valor, peça ao responsável.", 422);
      throw cause;
    }
  }

  const schedule = /^banking\/schedules\/(\d{1,15})$/.exec(path);
  if (method === "DELETE" && schedule) {
    await atomically(sql, [gate(`UPDATE scheduled_operation SET status='CANCELADO' WHERE id=$1 AND account_id=$2 AND status='AGENDADO' RETURNING id`, [Number(schedule[1]), me], "Este agendamento não pode ser cancelado.")]);
    return json({ message: "Agendamento cancelado." });
  }

  return null;
}
