/*
 * Boletos que só existem dentro do RanBank.
 *
 * Rotas (todas em /api, com sessão do banco):
 *   GET   banking/bills                 boletos para pagar e boletos que a conta emitiu
 *   GET   banking/bills/code/000…       consulta um boleto pelo código
 *   POST  banking/bills                 paga (barcode, expectedAmount, transactionPin)
 *   POST  banking/bills/issue           emite (description, amount, dueDate, pixKey opcional)
 *   POST  banking/bills/example         cria uma conta de exemplo para a própria pessoa pagar
 *   PATCH banking/bills/{id}/accept     aceita um boleto recebido: só então ele pode virar dívida
 *   PATCH banking/bills/{id}/refuse     recusa um boleto recebido
 *   PATCH banking/bills/{id}/cancel     cancela um boleto que a própria conta emitiu
 *   DELETE banking/bills/{id}           apaga um boleto emitido que não foi pago (aberto é cancelado antes)
 *
 * O código começa com 000, que não é de nenhum banco: não dá para pagar fora daqui.
 */

import { SYSTEM, WRONG_PIN, amountOf, atomically, body, digits, error, gate, isAdult, isDate, json, money, noticeStep, reais, textOf, today, verifyTransactionPin, type Row, type Sql, type Step } from "./bank-core";
import { pixRecipient } from "./bank-pix";
import { askGuardian } from "./bank-family";

const CODE_LENGTH = 47;
// Quantos boletos sem resposta uma pessoa pode deixar na conta de outra.
const MAX_UNANSWERED = 3;

export function newBillCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH - 3));
  return `000${[...bytes].map((byte) => byte % 10).join("")}`;
}

/** Consulta usada em todas as listas de boleto. O valor já vem com multa e juros de hoje. */
const BILL = `SELECT b.id,b.code,b.description,b.amount,b.status,b.paid_amount,b.created_at,b.paid_at,b.payer_id,b.issuer_id,b.class_id,b.fine_pct,b.interest_pct,b.accepted,
  to_char(b.due_date,'YYYY-MM-DD') AS due, CASE WHEN b.accepted THEN GREATEST(0, rb_today()-b.due_date) ELSE 0 END AS late_days,
  CASE WHEN b.accepted THEN rb_bill_total(b.amount,b.fine_pct,b.interest_pct,b.due_date,rb_today()) ELSE b.amount END AS total,
  i.customer_name AS issuer_name, p.customer_name AS payer_name
  FROM bank_bills b JOIN bank_accounts i ON i.id=b.issuer_id LEFT JOIN bank_accounts p ON p.id=b.payer_id`;

export function billView(row: Row) {
  const open = row.status === "ABERTO";
  return {
    id: Number(row.id), code: row.code, description: row.description, issuer: row.issuer_name, payer: row.payer_name ?? null,
    amount: money(row.amount), total: open ? money(row.total) : money(row.paid_amount ?? row.amount),
    dueDate: row.due, lateDays: open ? Number(row.late_days) : 0, status: row.status, accepted: Boolean(row.accepted),
    finePct: money(row.fine_pct), interestPct: money(row.interest_pct),
    createdAt: row.created_at ?? null, paidAt: row.paid_at ?? null,
  };
}

/** Boletos abertos de uma turma, para o professor. */
export const classBillsStep = (classId: number): Step => [`${BILL} WHERE b.class_id=$1 AND b.status='ABERTO' ORDER BY b.due_date,b.id LIMIT 100`, [classId]];

/** Boletos abertos e pagos há pouco de uma conta. */
export const billsStep = (payerId: number): Step => [
  `${BILL} WHERE b.payer_id=$1 AND (b.status='ABERTO' OR b.paid_at > CURRENT_TIMESTAMP - INTERVAL '30 days') ORDER BY b.status, b.due_date, b.id LIMIT 60`, [payerId],
];

export async function billByCode(sql: Sql, code: string) {
  const rows = await sql.query(`${BILL} WHERE b.code=$1`, [code]);
  return rows[0] as Row | undefined;
}

export type NewBill = { issuer: number; payer: number | null; classId?: number; description: string; amount: number; dueDate: string; accepted?: boolean };

export const billStep = (bill: NewBill): Step => [
  `INSERT INTO bank_bills(code,issuer_id,payer_id,class_id,description,amount,due_date,accepted) VALUES($1,$2,$3,$4,$5,$6::numeric,$7::date,$8::boolean) RETURNING id`,
  [newBillCode(), bill.issuer, bill.payer, bill.classId ?? null, bill.description, bill.amount, bill.dueDate, bill.accepted ?? true],
];

/** Confere os campos de um boleto novo. Devolve a mensagem de erro, ou os dados prontos. */
export function readBill(data: Row): string | { description: string; amount: number; dueDate: string } {
  const description = textOf(data.description, 80); const amount = amountOf(data.amount); const dueDate = String(data.dueDate ?? "");
  if (description.length < 3) return "Conte do que é a cobrança.";
  if (!amount) return "Informe um valor positivo.";
  if (!isDate(dueDate) || dueDate < today()) return "Escolha um vencimento a partir de hoje.";
  return { description, amount, dueDate };
}

const EXAMPLES: Array<[description: string, min: number, max: number]> = [["Conta de luz", 60, 140], ["Internet", 80, 120], ["Conta de água", 40, 90], ["Plano de celular", 35, 70]];

export async function handleBills(sql: Sql, request: Request, path: string, account: Row): Promise<Response | null> {
  const method = request.method.toUpperCase();
  const me = Number(account.id);

  if (method === "GET" && path === "banking/bills") {
    const [toPay, issued, overdue] = await atomically(sql, [
      billsStep(me),
      [`${BILL} WHERE b.issuer_id=$1 AND b.class_id IS NULL AND NOT b.issuer_hidden ORDER BY b.created_at DESC LIMIT 40`, [me]],
      [`SELECT rb_overdue($1::bigint) AS total`, [me]],
    ]);
    return json({ toPay: toPay.map(billView), issued: issued.map(billView), overdue: money(overdue[0]?.total), canIssue: isAdult(account) });
  }

  if (method === "GET" && path.startsWith("banking/bills/code/")) {
    const row = await billByCode(sql, digits(path.slice("banking/bills/code/".length)));
    if (!row) return error("Este boleto não existe no RanBank. Só aceitamos boletos criados aqui dentro.", 404);
    return json(billView(row));
  }

  if (method === "POST" && path === "banking/bills") {
    const data = await body(request); const code = digits(data.barcode);
    const row = await billByCode(sql, code);
    if (!row) return error("Este boleto não existe no RanBank. Só aceitamos boletos criados aqui dentro.", 422);
    if (!(await verifyTransactionPin(data, account))) return error(WRONG_PIN, 401);
    const bill = billView(row);
    const expected = data.expectedAmount === undefined ? bill.total : amountOf(data.expectedAmount);
    const steps: Step[] = [[`SELECT rb_pay_bill($1::text,$2::bigint,$3::numeric) AS id`, [code, me, expected]]];
    if (account.role === "CHILD") {
      const asked = await askGuardian(sql, account, { type: "BOLETO", amount: bill.total, description: `Pagar "${bill.description}" de ${bill.issuer}`, payload: { code } });
      if (asked) return asked;
      steps.unshift([`SELECT rb_child_guard($1::bigint,$2::numeric)`, [me, bill.total]]);
    }
    const results = await atomically(sql, steps);
    const id = Number(results[results.length - 1][0].id);
    return json({ transactionId: id, operation: "Boleto", recipient: bill.issuer, amount: expected, detail: bill.description, timestamp: new Date().toISOString(), authentication: "Senha de 4 dígitos + sessão protegida" }, 201);
  }

  if (method === "POST" && path === "banking/bills/issue") {
    if (!isAdult(account)) return error("Só contas de pessoas adultas emitem boletos.", 403);
    const data = await body(request); const bill = readBill(data);
    if (typeof bill === "string") return error(bill, 422);
    const key = textOf(data.pixKey, 120);
    const payer = key ? await pixRecipient(sql, key) : null;
    if (key && !payer) return error("Não achamos uma conta com essa chave Pix.", 422);
    if (payer && Number(payer.id) === me) return error("Escolha outra conta para pagar.", 422);
    if (payer?.role === "CHILD") return error("Só quem cuida da conta pode mandar boleto para uma criança, pela área Família.", 422);
    const steps: Step[] = [];
    if (payer) steps.push(
      [`SELECT 1 FROM bank_accounts WHERE id=$1 FOR UPDATE`, [me]],
      [`SELECT rb_require((SELECT COUNT(*) FROM bank_bills WHERE issuer_id=$1 AND payer_id=$2 AND status='ABERTO' AND NOT accepted) < $3::int, 'Essa pessoa ainda não respondeu aos boletos que você mandou.')`, [me, Number(payer.id), MAX_UNANSWERED]],
      noticeStep(Number(payer.id), "BILL", "Boleto para você aceitar", `${account.customer_name} enviou "${bill.description}" de ${reais(bill.amount)}. Aceite só se reconhece a cobrança.`),
    );
    steps.push(billStep({ ...bill, issuer: me, payer: payer ? Number(payer.id) : null, accepted: !payer }));
    const results = await atomically(sql, steps);
    const rows = await sql.query(`${BILL} WHERE b.id=$1`, [Number(results[results.length - 1][0].id)]);
    return json(billView(rows[0] as Row), 201);
  }

  if (method === "POST" && path === "banking/bills/example") {
    if (!isAdult(account)) return error("Contas de exemplo são só para adultos.", 403);
    const open = await sql.query(`SELECT COUNT(*) AS n FROM bank_bills WHERE payer_id=$1 AND issuer_id=$2 AND status='ABERTO'`, [me, SYSTEM.companies]);
    if (Number(open[0].n) >= 3) return error("Você já tem 3 contas de exemplo abertas. Pague uma antes de criar outra.", 422);
    const [description, min, max] = EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)];
    const amount = Math.round((min + Math.random() * (max - min)) * 100) / 100;
    const due = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
    await atomically(sql, [billStep({ issuer: SYSTEM.companies, payer: me, description, amount, dueDate: due })]);
    return json({ message: "Conta de exemplo criada." }, 201);
  }

  const answer = /^banking\/bills\/(\d{1,15})\/(accept|refuse)$/.exec(path);
  if (method === "PATCH" && answer) {
    const id = Number(answer[1]); const accept = answer[2] === "accept";
    const rows = await sql.query(`${BILL} WHERE b.id=$1 AND b.payer_id=$2 AND b.class_id IS NULL`, [id, me]);
    const bill = rows[0] as Row | undefined;
    if (!bill) return error("Boleto não encontrado.", 404);
    if (accept && String(bill.due) < today()) return error("O vencimento já passou. Você pode pagar o valor original ou recusar.", 422);
    await atomically(sql, [
      accept
        ? gate(`UPDATE bank_bills SET accepted=TRUE WHERE id=$1 AND payer_id=$2 AND status='ABERTO' AND NOT accepted AND due_date >= rb_today() RETURNING id`, [id, me], "Este boleto já foi respondido.")
        : gate(`UPDATE bank_bills SET status='RECUSADO' WHERE id=$1 AND payer_id=$2 AND status='ABERTO' AND NOT accepted RETURNING id`, [id, me], "Este boleto já foi respondido."),
      noticeStep(Number(bill.issuer_id), "BILL", accept ? "Boleto aceito" : "Boleto recusado", `${account.customer_name} ${accept ? "aceitou" : "recusou"} "${bill.description}".`),
    ]);
    return json({ message: accept ? "Boleto aceito. Pague até o vencimento." : "Boleto recusado." });
  }

  const cancel = /^banking\/bills\/(\d{1,15})\/cancel$/.exec(path);
  if (method === "PATCH" && cancel) {
    await atomically(sql, [gate(`UPDATE bank_bills SET status='CANCELADO' WHERE id=$1 AND issuer_id=$2 AND status='ABERTO' AND class_id IS NULL RETURNING id`, [Number(cancel[1]), me], "Este boleto não pode ser cancelado.")]);
    return json({ message: "Boleto cancelado." });
  }

  const remove = /^banking\/bills\/(\d{1,15})$/.exec(path);
  if (method === "DELETE" && remove) {
    const rows = await sql.query(`SELECT status,payer_id,accepted,description FROM bank_bills WHERE id=$1 AND issuer_id=$2 AND class_id IS NULL AND NOT issuer_hidden`, [Number(remove[1]), me]);
    const bill = rows[0] as Row | undefined;
    if (!bill) return error("Boleto não encontrado.", 404);
    if (bill.status === "PAGO") return error("Boleto pago não pode ser apagado: ele fica no histórico.", 422);
    const steps: Step[] = [gate(`UPDATE bank_bills SET status=CASE WHEN status='ABERTO' THEN 'CANCELADO' ELSE status END,issuer_hidden=TRUE WHERE id=$1 AND issuer_id=$2 AND status<>'PAGO' AND NOT issuer_hidden RETURNING id`, [Number(remove[1]), me], "Este boleto já foi pago ou apagado.")];
    if (bill.status === "ABERTO" && bill.payer_id) steps.push(noticeStep(Number(bill.payer_id), "BILL", "Boleto cancelado", `${account.customer_name} apagou "${bill.description}". Não precisa pagar.`));
    await atomically(sql, steps);
    return json({ message: "Boleto apagado." });
  }

  return null;
}
