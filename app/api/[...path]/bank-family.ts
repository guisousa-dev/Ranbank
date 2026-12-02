/*
 * Conta de pais e filhos. O responsável abre a conta da criança e cuida dela.
 * Da criança só guardamos apelido, desenho e senhas: nada de CPF, e-mail, telefone ou foto.
 *
 * Rotas (todas em /api, com sessão do banco):
 *   GET    familia                          tudo o que a pessoa vê da família
 *   POST   familia/filhos                   abre a conta de uma criança
 *   PATCH  familia/filhos/{id}              limites, autonomia, pausa, divisão da mesada e bônus
 *   DELETE familia/filhos/{id}              fecha a conta e devolve o saldo ao responsável
 *   POST   familia/filhos/{id}/mesada       define ou cancela a mesada
 *   POST   familia/filhos/{id}/enviar       manda dinheiro
 *   POST   familia/filhos/{id}/cobrar       manda um boleto de combinado
 *   POST   familia/filhos/{id}/senhas       troca as senhas da criança
 *   POST   familia/filhos/{id}/tarefas      cria uma tarefa com recompensa
 *   PATCH  familia/tarefas/{id}             feita (criança), pagar, devolver ou cancelar (responsável)
 *   POST   familia/pedidos                  a criança pede uma compra ou um dinheiro extra
 *   PATCH  familia/pedidos/{id}             aprovar ou recusar (responsável), cancelar (criança)
 *   PUT    familia/meta                     a criança escolhe a meta do cofrinho
 *   POST   familia/doar                     doa do pote de doação
 */

import { hash } from "bcryptjs";
import { RuleError, WRONG_PIN, accountNumberOf, amountOf, atomically, body, error, freeAccountId, gate, isAdult, json, money, noticeStep, percentOf, reais, textOf, transferStep, verifyTransactionPin, type Row, type Sql, type Step } from "./bank-core";
import { billStep, billView, billsStep, readBill } from "./bank-bills";
import { pixSteps } from "./bank-pix";

const AVATARS = ["raposa", "coruja", "gato", "panda", "leao", "sapo"];
const MODES = ["PEDE", "LIMITE", "LIVRE"];
const MAX_CHILDREN = 6;
const DAYS_IN_MONTH = 30;

type Ask = { type: "PIX" | "BOLETO" | "COMPRA" | "EXTRA"; amount: number; description: string; payload?: Row };

/**
 * A criança quer gastar. Se a regra dela permite, devolve null e a operação segue.
 * Se precisa de aprovação, cria o pedido e devolve a resposta pronta.
 */
export async function askGuardian(sql: Sql, child: Row, ask: Ask): Promise<Response | null> {
  try {
    await atomically(sql, [[`SELECT rb_child_guard($1::bigint,$2::numeric)`, [Number(child.id), ask.amount]]]);
    return null;
  } catch (cause) {
    if (!(cause instanceof RuleError) || !cause.needsApproval) throw cause;
  }
  await createRequest(sql, child, ask);
  return json({ pendingApproval: true, message: "Pedido enviado para quem cuida da sua conta." }, 202);
}

async function createRequest(sql: Sql, child: Row, ask: Ask) {
  await atomically(sql, [
    [`SELECT 1 FROM bank_accounts WHERE id=$1 FOR UPDATE`, [Number(child.id)]],
    gate(
      `INSERT INTO bank_family_requests(child_id,type,amount,description,payload)
       SELECT f.child_id,$2,$3::numeric,$4,$5::jsonb FROM bank_family f
       WHERE f.child_id=$1 AND (SELECT COUNT(*) FROM bank_family_requests r WHERE r.child_id=$1 AND r.status='PENDENTE') < 10 RETURNING id`,
      [Number(child.id), ask.type, ask.amount, ask.description.slice(0, 120), JSON.stringify(ask.payload ?? {})],
      "Você já tem 10 pedidos esperando resposta."),
    [`INSERT INTO notifications(account_id,notification_type,title,message,created_at)
      SELECT guardian_id,'FAMILY_ASK','Pedido de '||nickname,$2::text,CURRENT_TIMESTAMP FROM bank_family WHERE child_id=$1`,
      [Number(child.id), `${ask.description}: ${reais(ask.amount)}.`]],
  ]);
}

/* O que cada pessoa vê ------------------------------------------------------ */

const transactionView = (row: Row) => ({ id: Number(row.id), title: row.title, detail: row.detail, amount: money(row.amount), type: row.type, occurredAt: row.occurred_at });
const taskView = (row: Row) => ({ id: Number(row.id), childId: Number(row.child_id), title: row.title, reward: money(row.reward), status: row.status });
const requestView = (row: Row) => ({ id: Number(row.id), childId: Number(row.child_id), type: row.type, amount: money(row.amount), description: row.description, status: row.status, reply: row.reply ?? null, createdAt: row.created_at });

/** Consultas de uma criança. Vão todas num pedido só ao banco de dados, junto com as dos irmãos. */
const childSteps = (childId: number): Step[] => [
    [`SELECT f.*, to_char(f.allowance_next,'YYYY-MM-DD') AS next_day, a.account_number, a.balance, a.savings_balance, a.savings_goal,
      COALESCE(s.monthly_rate,1.05) AS monthly_rate, COALESCE(s.bonus_rate,0) AS bonus_rate, COALESCE(s.accrued,0) AS accrued, COALESCE(s.total_yield,0) AS total_yield,
      to_char(s.next_payout,'YYYY-MM-DD') AS payout_day, rb_overdue(a.id) AS overdue,
      (SELECT COALESCE(SUM(-t.amount),0) FROM bank_transactions t WHERE t.account_id=a.id AND t.type='debit' AND t.counterparty_account_id IS NOT NULL AND t.occurred_at > CURRENT_TIMESTAMP - INTERVAL '7 days') AS spent_week,
      g.customer_name AS guardian_name
      FROM bank_family f JOIN bank_accounts a ON a.id=f.child_id JOIN bank_accounts g ON g.id=f.guardian_id
      LEFT JOIN bank_savings_state s ON s.account_id=a.id WHERE f.child_id=$1`, [childId]],
    [`SELECT * FROM bank_family_tasks WHERE child_id=$1 AND (status IN ('ABERTA','FEITA') OR created_at > CURRENT_TIMESTAMP - INTERVAL '30 days') AND status<>'CANCELADA' ORDER BY id DESC LIMIT 30`, [childId]],
    [`SELECT * FROM bank_family_requests WHERE child_id=$1 ORDER BY (status='PENDENTE') DESC, id DESC LIMIT 20`, [childId]],
    [`SELECT * FROM bank_transactions WHERE account_id=$1 ORDER BY occurred_at DESC NULLS LAST,id DESC LIMIT 12`, [childId]],
    billsStep(childId),
    [`SELECT display_key FROM pix_keys WHERE account_id=$1 ORDER BY id LIMIT 1`, [childId]],
];

function childView([rows, tasks, requests, transactions, bills, keys]: Row[][]) {
  const f = rows[0];
  return {
    id: Number(f.child_id), nickname: f.nickname, avatar: f.avatar, guardian: String(f.guardian_name).split(" ")[0],
    accountNumber: f.account_number, pixKey: keys[0]?.display_key ?? null,
    balance: money(f.balance), savings: money(f.savings_balance), donate: money(f.donate_balance),
    mode: f.mode, perOp: money(f.per_op), weekly: money(f.weekly), spentWeek: money(f.spent_week), paused: Boolean(f.paused),
    savePct: Number(f.save_pct), donatePct: Number(f.donate_pct),
    goal: f.goal_name ? { name: f.goal_name, target: money(f.savings_goal) } : null,
    allowance: f.allowance_amount ? { amount: money(f.allowance_amount), freq: f.allowance_freq, next: f.next_day } : null,
    interest: { rate: money(f.monthly_rate), bonus: money(f.bonus_rate), accrued: Math.floor(money(f.accrued) * 100) / 100, total: money(f.total_yield), next: f.payout_day ?? null },
    overdue: money(f.overdue),
    tasks: tasks.map(taskView), requests: requests.map(requestView), bills: bills.map(billView), transactions: transactions.map(transactionView),
  };
}

async function familyView(sql: Sql, account: Row) {
  if (account.role === "CHILD") return { role: "CHILD", me: childView(await atomically(sql, childSteps(Number(account.id)))) };
  const children = await sql.query(`SELECT child_id FROM bank_family WHERE guardian_id=$1 ORDER BY created_at`, [Number(account.id)]);
  const ids = children.map((row) => Number(row.child_id));
  // A conta de cada criança também é posta em dia quando o responsável abre a tela.
  if (ids.length) await atomically(sql, ids.map((id): Step => [`SELECT rb_settle($1::bigint)`, [id]]));
  const results = ids.length ? await atomically(sql, ids.flatMap(childSteps)) : [];
  const size = ids.length ? results.length / ids.length : 0;
  return { role: "GUARDIAN", maxChildren: MAX_CHILDREN, children: ids.map((_, index) => childView(results.slice(index * size, (index + 1) * size))) };
}

/* Ações -------------------------------------------------------------------- */

async function openChild(sql: Sql, account: Row, data: Row) {
  const nickname = textOf(data.nickname, 24); const avatar = String(data.avatar ?? "");
  const access = String(data.accessPin ?? ""); const pin = String(data.childPin ?? ""); const mode = String(data.mode ?? "PEDE");
  if (nickname.length < 2) return error("Escolha um apelido com pelo menos 2 letras.", 422);
  if (/\d{4,}|@/.test(nickname)) return error("Use só um apelido, sem número de documento ou contato.", 422);
  if (!AVATARS.includes(avatar) || !MODES.includes(mode)) return error("Escolha o desenho e a autonomia.", 422);
  if (!/^\d{4}$/.test(access) || !/^\d{4}$/.test(pin)) return error("As duas senhas da criança precisam ter 4 dígitos.", 422);
  if (access === pin) return error("Use senhas diferentes para entrar e para movimentar.", 422);
  if (data.consent !== true) return error("Confirme que você é responsável pela criança.", 422);
  if (!(await verifyTransactionPin(data, account))) return error(WRONG_PIN, 401);

  const guardian = Number(account.id);
  const id = await freeAccountId(sql); const number = accountNumberOf(id); const key = crypto.randomUUID();
  const [accessHash, pinHash] = await Promise.all([hash(access, 10), hash(pin, 10)]);
  await atomically(sql, [
    [`SELECT 1 FROM bank_accounts WHERE id=$1 FOR UPDATE`, [guardian]],
    [`SELECT rb_require((SELECT COUNT(*) FROM bank_family WHERE guardian_id=$1) < $2::int, $3::text)`, [guardian, MAX_CHILDREN, `Cada responsável pode cuidar de até ${MAX_CHILDREN} contas.`]],
    [`INSERT INTO bank_accounts(id,customer_name,account_number,account_number_normalized,balance,access_pin_hash,transaction_pin_hash,savings_balance,savings_goal,card_limit,card_spent,card_blocked,role,created_at,active,version)
      VALUES($1,$2,$3,$4,0,$5,$6,0,100,0,0,TRUE,'CHILD',CURRENT_TIMESTAMP,TRUE,0)`, [id, nickname, number, number.replace(/\D/g, ""), accessHash, pinHash]],
    [`INSERT INTO pix_keys(account_id,key_type,normalized_key,display_key,created_at) VALUES($1,'RANDOM',$2,$2,CURRENT_TIMESTAMP)`, [id, key]],
    [`INSERT INTO bank_family(child_id,guardian_id,nickname,avatar,mode,consent_at) VALUES($1,$2,$3,$4,$5,CURRENT_TIMESTAMP)`, [id, guardian, nickname, avatar, mode]],
    [`SELECT rb_accrue($1::bigint)`, [id]],
  ]);
  return json({ id, nickname, accountNumber: number }, 201);
}

async function updateChild(sql: Sql, child: Row, data: Row) {
  const id = Number(child.child_id);
  const mode = data.mode === undefined ? child.mode : String(data.mode);
  const perOp = data.perOp === undefined ? money(child.per_op) : amountOf(data.perOp);
  const weekly = data.weekly === undefined ? money(child.weekly) : amountOf(data.weekly);
  const save = data.savePct === undefined ? Number(child.save_pct) : percentOf(data.savePct, 100);
  const donate = data.donatePct === undefined ? Number(child.donate_pct) : percentOf(data.donatePct, 100);
  const bonus = data.bonusRate === undefined ? null : percentOf(data.bonusRate, 5);
  if (!MODES.includes(mode)) return error("Escolha uma autonomia.", 422);
  if (!perOp || !weekly || perOp > weekly) return error("O limite por compra precisa ser positivo e caber no limite da semana.", 422);
  if (save === null || donate === null || save + donate > 100) return error("Guardar e doar não podem passar de 100% da mesada.", 422);
  if (data.bonusRate !== undefined && bonus === null) return error("O bônus vai de 0% a 5%.", 422);
  const steps: Step[] = [[
    `UPDATE bank_family SET mode=$2,per_op=$3::numeric,weekly=$4::numeric,save_pct=$5::int,donate_pct=$6::int,paused=$7::boolean WHERE child_id=$1`,
    [id, mode, perOp, weekly, Math.round(save), Math.round(donate), data.paused === undefined ? Boolean(child.paused) : data.paused === true],
  ]];
  if (bonus !== null) {
    steps.push([`SELECT rb_accrue($1::bigint)`, [id]]);
    steps.push([`UPDATE bank_savings_state SET bonus_rate=$2::numeric,bonus_from=$3 WHERE account_id=$1`, [id, bonus, Number(child.guardian_id)]]);
  }
  await atomically(sql, steps);
  return json({ message: "Regras atualizadas." });
}

async function closeChild(sql: Sql, account: Row, child: Row) {
  const id = Number(child.child_id); const guardian = Number(account.id);
  const wallets = await sql.query(`SELECT m.id,m.wallet_id,c.treasury_id FROM bank_class_members m JOIN bank_classes c ON c.id=m.class_id WHERE m.member_id=$1 AND m.status<>'SAIU'`, [id]);
  const steps: Step[] = [
    [`SELECT rb_accrue($1::bigint)`, [id]],
    ...wallets.flatMap((row) => leaveClassSteps(row as Row)),
    // Tudo o que sobrou (saldo, cofrinho e pote de doação) volta para o responsável.
    [`UPDATE bank_accounts a SET balance=a.balance+a.savings_balance+f.donate_balance,savings_balance=0,version=a.version+1 FROM bank_family f WHERE a.id=$1 AND f.child_id=a.id`, [id]],
    [`SELECT CASE WHEN balance>0 THEN rb_transfer(id,$2::bigint,balance,'Conta encerrada','Saldo devolvido','Devolvido ao responsável',customer_name) END FROM bank_accounts WHERE id=$1`, [id, guardian]],
    [`UPDATE bank_bills SET status='CANCELADO' WHERE (payer_id=$1 OR issuer_id=$1) AND status='ABERTO'`, [id]],
    [`UPDATE scheduled_operation SET status='CANCELADO' WHERE (account_id=$1 OR recipient_account_id=$1) AND status='AGENDADO'`, [id]],
    [`DELETE FROM bank_sessions WHERE account_id=$1`, [id]],
    [`DELETE FROM pix_keys WHERE account_id=$1`, [id]],
    [`DELETE FROM bank_family WHERE child_id=$1`, [id]],
    // O apelido também sai do extrato das outras contas.
    [`UPDATE bank_transactions SET detail='Conta encerrada' WHERE counterparty_account_id=$1`, [id]],
    [`DELETE FROM notifications WHERE account_id=$1`, [id]],
    [`UPDATE bank_accounts SET active=FALSE,deleted_at=CURRENT_TIMESTAMP,customer_name='Conta encerrada',access_pin_hash=NULL,transaction_pin_hash=NULL,version=version+1 WHERE id=$1`, [id]],
  ];
  await atomically(sql, steps);
  return json({ message: "Conta encerrada. O saldo voltou para você." });
}

/** Tira uma pessoa da turma: o que sobrou na carteira volta para o caixa da turma. */
export function leaveClassSteps(member: Row): Step[] {
  const steps: Step[] = [[`UPDATE bank_class_members SET status='SAIU',nickname='Saiu da turma' WHERE id=$1`, [Number(member.id)]]];
  if (!member.wallet_id) return steps;
  const wallet = Number(member.wallet_id);
  // Carteira é a própria conta: o dinheiro fica com o aluno. Só os boletos abertos da turma deixam de valer.
  if (wallet === Number(member.member_id)) return [
    ...steps,
    [`UPDATE bank_bills SET status='CANCELADO' WHERE payer_id=$1 AND class_id=$2 AND status='ABERTO'`, [wallet, Number(member.class_id)]],
    [`SELECT rb_accrue($1::bigint)`, [wallet]],
    [`UPDATE bank_savings_state SET monthly_rate=1.05 WHERE account_id=$1`, [wallet]],
  ];
  return [
    ...steps,
    [`SELECT rb_accrue($1::bigint)`, [wallet]],
    [`UPDATE bank_accounts SET balance=balance+savings_balance,savings_balance=0,version=version+1 WHERE id=$1`, [wallet]],
    [`SELECT CASE WHEN balance>0 THEN rb_transfer(id,$2::bigint,balance,'Saída da turma','Carteira devolvida','Caixa da turma','Saiu da turma') END FROM bank_accounts WHERE id=$1`, [wallet, Number(member.treasury_id)]],
    [`UPDATE bank_bills SET status='CANCELADO' WHERE payer_id=$1 AND status='ABERTO'`, [wallet]],
    [`UPDATE bank_accounts SET active=FALSE,deleted_at=CURRENT_TIMESTAMP,customer_name='Carteira encerrada',version=version+1 WHERE id=$1`, [wallet]],
  ];
}

async function childAction(sql: Sql, account: Row, child: Row, action: string, data: Row): Promise<Response | null> {
  const id = Number(child.child_id); const guardian = Number(account.id);
  const guardianName = String(account.customer_name).split(" ")[0];
  const pinOk = () => verifyTransactionPin(data, account);

  if (action === "mesada") {
    if (data.amount === 0 || data.amount === null) {
      await sql.query(`UPDATE bank_family SET allowance_amount=NULL,allowance_freq=NULL,allowance_next=NULL WHERE child_id=$1`, [id]);
      return json({ message: "Mesada cancelada." });
    }
    const amount = amountOf(data.amount); const freq = String(data.freq ?? "");
    if (!amount || amount > 5000) return error("A mesada precisa ficar entre R$ 0,01 e R$ 5.000,00.", 422);
    if (freq !== "SEMANAL" && freq !== "MENSAL") return error("Escolha se a mesada é por semana ou por mês.", 422);
    if (!(await pinOk())) return error(WRONG_PIN, 401);
    const wait = freq === "SEMANAL" ? 7 : DAYS_IN_MONTH;
    await atomically(sql, [
      [`UPDATE bank_family SET allowance_amount=$2::numeric,allowance_freq=$3,allowance_next=rb_today()+$4::int WHERE child_id=$1`, [id, amount, freq, data.startNow === true ? 0 : wait]],
      [`SELECT rb_pay_allowance($1::bigint)`, [id]],
    ]);
    return json({ message: "Mesada definida." });
  }

  if (action === "enviar") {
    const amount = amountOf(data.amount);
    if (!amount) return error("Informe um valor positivo.", 422);
    if (!(await pinOk())) return error(WRONG_PIN, 401);
    await atomically(sql, [
      transferStep({ from: guardian, to: id, amount, outTitle: "Enviado para a família", inTitle: "Dinheiro recebido", outDetail: child.nickname, inDetail: textOf(data.message, 60) || guardianName }),
      noticeStep(id, "PIX_RECEIVED", "Você recebeu dinheiro", `${guardianName} enviou ${reais(amount)}.`),
    ]);
    return json({ message: "Dinheiro enviado." });
  }

  if (action === "cobrar") {
    const bill = readBill(data);
    if (typeof bill === "string") return error(bill, 422);
    await atomically(sql, [
      billStep({ ...bill, issuer: guardian, payer: id }),
      noticeStep(id, "BILL", "Novo boleto", `${guardianName} enviou "${bill.description}" de ${reais(bill.amount)}.`),
    ]);
    return json({ message: "Boleto enviado." }, 201);
  }

  if (action === "senhas") {
    const access = String(data.accessPin ?? ""); const pin = String(data.childPin ?? "");
    if (!/^\d{4}$/.test(access) || !/^\d{4}$/.test(pin) || access === pin) return error("Escolha duas senhas de 4 dígitos, diferentes uma da outra.", 422);
    if (!(await pinOk())) return error(WRONG_PIN, 401);
    const [accessHash, pinHash] = await Promise.all([hash(access, 10), hash(pin, 10)]);
    await atomically(sql, [
      [`UPDATE bank_accounts SET access_pin_hash=$2,transaction_pin_hash=$3,version=version+1 WHERE id=$1`, [id, accessHash, pinHash]],
      [`DELETE FROM bank_sessions WHERE account_id=$1`, [id]],
    ]);
    return json({ message: "Senhas trocadas. A criança precisa entrar de novo." });
  }

  if (action === "tarefas") {
    const title = textOf(data.title, 80); const reward = amountOf(data.reward);
    if (title.length < 3) return error("Conte qual é a tarefa.", 422);
    if (!reward) return error("Informe a recompensa.", 422);
    await atomically(sql, [
      gate(`INSERT INTO bank_family_tasks(child_id,title,reward) SELECT $1::bigint,$2,$3::numeric WHERE (SELECT COUNT(*) FROM bank_family_tasks WHERE child_id=$1 AND status IN ('ABERTA','FEITA')) < 20 RETURNING id`, [id, title, reward], "Já existem 20 tarefas abertas."),
      noticeStep(id, "FAMILY", "Nova tarefa", `"${title}" vale ${reais(reward)}.`),
    ]);
    return json({ message: "Tarefa criada." }, 201);
  }

  return null;
}

async function decideTask(sql: Sql, account: Row, task: Row, data: Row) {
  const id = Number(task.id); const child = Number(task.child_id); const action = String(data.action ?? "");
  if (account.role === "CHILD") {
    if (action !== "feita") return error("Ação não permitida.", 403);
    await atomically(sql, [
      gate(`UPDATE bank_family_tasks SET status='FEITA',done_at=CURRENT_TIMESTAMP WHERE id=$1 AND status='ABERTA' RETURNING id`, [id], "Esta tarefa já foi marcada."),
      noticeStep(Number(task.guardian_id), "FAMILY_ASK", `Tarefa de ${task.nickname}`, `"${task.title}" foi marcada como feita.`),
    ]);
    return json({ message: "Boa! Agora é só esperar a conferência." });
  }
  if (action === "pagar") {
    if (!(await verifyTransactionPin(data, account))) return error(WRONG_PIN, 401);
    await atomically(sql, [
      gate(`UPDATE bank_family_tasks SET status='PAGA' WHERE id=$1 AND status='FEITA' RETURNING id`, [id], "Esta tarefa não está esperando pagamento."),
      transferStep({ from: Number(account.id), to: child, amount: money(task.reward), outTitle: "Tarefa paga", inTitle: "Tarefa concluída", outDetail: `${task.nickname} · ${task.title}`, inDetail: task.title }),
      noticeStep(child, "PIX_RECEIVED", "Tarefa concluída", `Você ganhou ${reais(money(task.reward))} por "${task.title}".`),
    ]);
    return json({ message: "Recompensa enviada." });
  }
  if (action === "devolver") {
    await atomically(sql, [
      gate(`UPDATE bank_family_tasks SET status='ABERTA',done_at=NULL WHERE id=$1 AND status='FEITA' RETURNING id`, [id], "Esta tarefa não está esperando conferência."),
      noticeStep(child, "FAMILY", "Falta um pouquinho", `"${task.title}" voltou para a sua lista.`),
    ]);
    return json({ message: "Tarefa devolvida." });
  }
  if (action === "cancelar") {
    await atomically(sql, [gate(`UPDATE bank_family_tasks SET status='CANCELADA' WHERE id=$1 AND status IN ('ABERTA','FEITA') RETURNING id`, [id], "Esta tarefa já foi encerrada.")]);
    return json({ message: "Tarefa cancelada." });
  }
  return error("Ação desconhecida.", 422);
}

async function decideRequest(sql: Sql, account: Row, ask: Row, data: Row) {
  const id = Number(ask.id); const childId = Number(ask.child_id); const action = String(data.action ?? ""); const amount = money(ask.amount);
  const reply = textOf(data.reply, 160) || null;
  if (account.role === "CHILD") {
    if (action !== "cancelar") return error("Só o responsável decide este pedido.", 403);
    await atomically(sql, [gate(`UPDATE bank_family_requests SET status='CANCELADO',decided_at=CURRENT_TIMESTAMP WHERE id=$1 AND status='PENDENTE' RETURNING id`, [id], "Este pedido já foi respondido.")]);
    return json({ message: "Pedido cancelado." });
  }
  const closeStep = (status: string) => gate(`UPDATE bank_family_requests SET status=$2,reply=$3,decided_at=CURRENT_TIMESTAMP WHERE id=$1 AND status='PENDENTE' RETURNING id`, [id, status, reply], "Este pedido já foi respondido.");
  if (action === "recusar") {
    await atomically(sql, [closeStep("RECUSADO"), noticeStep(childId, "FAMILY", "Pedido recusado", reply ? `${ask.description}: "${reply}"` : `${ask.description}. Converse com quem cuida da sua conta.`)]);
    return json({ message: "Pedido recusado." });
  }
  if (action !== "aprovar") return error("Ação desconhecida.", 422);

  const steps: Step[] = [closeStep("APROVADO")];
  const child = { id: childId, customer_name: ask.nickname };
  const payload = (typeof ask.payload === "string" ? JSON.parse(ask.payload) : ask.payload ?? {}) as Row;
  if (ask.type === "EXTRA") {
    if (!(await verifyTransactionPin(data, account))) return error(WRONG_PIN, 401);
    steps.push(transferStep({ from: Number(account.id), to: childId, amount, outTitle: "Enviado para a família", inTitle: "Dinheiro recebido", outDetail: ask.nickname, inDetail: ask.description }));
  } else if (ask.type === "COMPRA") {
    // Quem compra na vida real é o responsável: a criança paga para ele.
    steps.push(transferStep({ from: childId, to: Number(account.id), amount, outTitle: "Compra aprovada", inTitle: "Compra da criança", outDetail: ask.description, inDetail: `${ask.nickname} · ${ask.description}` }));
  } else if (ask.type === "PIX") {
    const rows = await sql.query(`SELECT id,customer_name FROM bank_accounts WHERE id=$1 AND active=TRUE AND deleted_at IS NULL`, [Number(payload.to)]);
    if (!rows[0]) return error("A conta de quem receberia não está mais ativa.", 422);
    steps.push(...pixSteps({ id: crypto.randomUUID(), from: child, to: rows[0] as Row, amount, key: String(payload.key ?? ""), idempotency: `pedido-${id}` }));
  } else if (ask.type === "BOLETO") {
    steps.push([`SELECT rb_pay_bill($1::text,$2::bigint,NULL::numeric)`, [String(payload.code ?? ""), childId]]);
  }
  steps.push(noticeStep(childId, "FAMILY", "Pedido aprovado", reply ? `${ask.description}: "${reply}"` : `${ask.description}.`));
  await atomically(sql, steps);
  return json({ message: "Pedido aprovado." });
}

export async function handleFamily(sql: Sql, request: Request, path: string, account: Row): Promise<Response | null> {
  if (path !== "familia" && !path.startsWith("familia/")) return null;
  const method = request.method.toUpperCase();
  const me = Number(account.id);
  const isChild = account.role === "CHILD";

  if (method === "GET" && path === "familia") {
    return json(await familyView(sql, account));
  }

  const data = method === "GET" ? {} : await body(request);

  if (method === "POST" && path === "familia/filhos") {
    if (!isAdult(account)) return error("Só uma pessoa adulta pode abrir a conta de uma criança.", 403);
    return openChild(sql, account, data);
  }

  const childPath = /^familia\/filhos\/(\d{1,15})(?:\/([a-z]+))?$/.exec(path);
  if (childPath) {
    // Só o responsável daquela criança passa daqui.
    const rows = await sql.query(`SELECT * FROM bank_family WHERE child_id=$1 AND guardian_id=$2`, [Number(childPath[1]), me]);
    const child = rows[0] as Row | undefined;
    if (!child || isChild) return error("Conta não encontrada na sua família.", 404);
    const action = childPath[2];
    if (method === "PATCH" && !action) return updateChild(sql, child, data);
    if (method === "DELETE" && !action) {
      if (!(await verifyTransactionPin(data, account))) return error(WRONG_PIN, 401);
      return closeChild(sql, account, child);
    }
    if (method === "POST" && action) return (await childAction(sql, account, child, action, data)) ?? error("Ação desconhecida.", 404);
  }

  const item = /^familia\/(tarefas|pedidos)\/(\d{1,15})$/.exec(path);
  if (method === "PATCH" && item) {
    const table = item[1] === "tarefas" ? "bank_family_tasks" : "bank_family_requests";
    const rows = await sql.query(`SELECT t.*,f.guardian_id,f.nickname FROM ${table} t JOIN bank_family f ON f.child_id=t.child_id WHERE t.id=$1 AND (f.guardian_id=$2 OR f.child_id=$2)`, [Number(item[2]), me]);
    const row = rows[0] as Row | undefined;
    if (!row) return error("Não encontrado na sua família.", 404);
    return item[1] === "tarefas" ? decideTask(sql, account, row, data) : decideRequest(sql, account, row, data);
  }

  if (isChild) {
    if (method === "POST" && path === "familia/pedidos") {
      const amount = amountOf(data.amount); const description = textOf(data.description, 80); const type = String(data.type ?? "");
      if (type !== "COMPRA" && type !== "EXTRA") return error("Escolha o tipo do pedido.", 422);
      if (description.length < 3) return error("Conte para que é o pedido.", 422);
      if (!amount) return error("Informe um valor positivo.", 422);
      await createRequest(sql, account, { type, amount, description });
      return json({ message: "Pedido enviado para quem cuida da sua conta." }, 201);
    }
    if (method === "PUT" && path === "familia/meta") {
      const name = textOf(data.name, 40); const target = amountOf(data.target);
      if (name.length < 2 || !target) return error("Dê um nome e um valor para a meta.", 422);
      await atomically(sql, [
        [`UPDATE bank_family SET goal_name=$2 WHERE child_id=$1`, [me, name]],
        [`UPDATE bank_accounts SET savings_goal=$2::numeric,version=version+1 WHERE id=$1`, [me, target]],
      ]);
      return json({ message: "Meta salva." });
    }
    if (method === "POST" && path === "familia/doar") {
      const amount = amountOf(data.amount);
      if (!amount) return error("Informe um valor positivo.", 422);
      if (!(await verifyTransactionPin(data, account))) return error(WRONG_PIN, 401);
      await atomically(sql, [[`SELECT rb_donate($1::bigint,$2::numeric)`, [me, amount]]]);
      return json({ message: "Doação feita. Obrigado!" });
    }
  }

  return error("Esta função não está disponível para a sua conta.", 404);
}
