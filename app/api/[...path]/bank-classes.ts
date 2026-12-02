/*
 * Economia da turma. O professor cuida do caixa: premia, cobra e tem uma lojinha.
 * O caixa nasce com uma verba fixa (CLASS_START) e não cresce quando alguém entra: o dinheiro só circula.
 * A carteira do aluno é a própria conta dele: o saldo da conta é o saldo da turma, e o aluno fica numa turma por vez.
 * Ao sair ou quando a turma acaba, o dinheiro continua na conta do aluno. Um aluno nunca vê a carteira de outro.
 * Só cria turma quem tem o código de professor (CODIGO_PROFESSOR), quando ele está configurado.
 *
 * Rotas (todas em /api, com sessão do banco):
 *   GET    turmas                             turmas que a pessoa ensina, estuda ou precisa autorizar
 *   POST   turmas                             cria uma turma
 *   POST   turmas/entrar                      entra com o código (criança espera o responsável autorizar)
 *   POST   turmas/professor                   libera "Criar turma" com o código de professor
 *   PATCH  turmas/autorizar/{vinculo}         o responsável autoriza ou recusa
 *   GET    turmas/{id}                        painel do professor ou carteira do aluno
 *   DELETE turmas/{id}                        encerra a turma
 *   POST   turmas/{id}/premiar                paga alunos escolhidos
 *   POST   turmas/{id}/boletos                manda boleto para alunos escolhidos
 *   DELETE turmas/{id}/boletos/{boleto}       apaga um boleto da turma que ainda não foi pago
 *   POST   turmas/{id}/itens                  põe um item na lojinha
 *   PATCH  turmas/{id}/itens/{item}           muda preço ou esconde
 *   PATCH  turmas/{id}/compras/{compra}       entrega ou devolve o dinheiro
 *   POST   turmas/{id}/avancar                passa um mês para a turma toda
 *   DELETE turmas/{id}/alunos/{vinculo}       tira um aluno
 *   POST   turmas/{id}/comprar                o aluno compra um item
 *   POST   turmas/{id}/guardar                o aluno guarda ou resgata
 *   POST   turmas/{id}/pagar                  o aluno paga um boleto da turma
 *   POST   turmas/{id}/sair                   o aluno sai da turma
 */

import { SYSTEM, amountOf, atomically, body, digits, error, freeAccountId, gate, isAdult, json, money, noticeStep, reais, textOf, transferStep, walletStep, type Row, type Sql, type Step } from "./bank-core";

/** Pode criar turma: adulto e, se o site tiver código de professor, quem já digitou o código. */
export const canTeach = (account: Row, teacherCode: string | null) => isAdult(account) && (!teacherCode || Boolean(account.can_teach));
import { billStep, billView, billsStep, classBillsStep, readBill } from "./bank-bills";
import { leaveClassSteps } from "./bank-family";

const MAX_CLASSES = 10;
const MAX_STUDENTS = 60;
// Verba que o caixa recebe uma vez, quando a turma é criada. Ninguém digita esse valor.
export const CLASS_START = 2000;
// GERAL é um privilégio; os outros são dica de questão, no máximo uma por aluno em cada prova.
const LEVELS = ["GERAL", "FACIL", "MEDIA", "DIFICIL"];
const DAYS_IN_MONTH = 30;
// Sem letras e números que se confundem (0/O, 1/I/L).
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Compara o código de professor sem diferenciar maiúsculas e espaços. */
export const sameCode = (typed: unknown, expected: string) => String(typed ?? "").trim().toUpperCase() === expected.trim().toUpperCase();
const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((byte) => CODE_CHARS[byte % CODE_CHARS.length]).join("");
/** "Davi Alves Lima" aparece na turma como "Davi L.". */
const shortName = (account: Row) => {
  const parts = String(account.customer_name).trim().split(/\s+/);
  return (parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0]).slice(0, 40);
};
const transactionView = (row: Row) => ({ id: Number(row.id), title: row.title, detail: row.detail, amount: money(row.amount), type: row.type, occurredAt: row.occurred_at });
const itemView = (row: Row) => ({ id: Number(row.id), title: row.title, level: row.level, exam: row.exam ?? null, price: money(row.price), perStudent: row.per_student === null ? null : Number(row.per_student), active: Boolean(row.active), bought: Number(row.bought ?? 0) });
const orderView = (row: Row) => ({ id: Number(row.id), title: row.title, price: money(row.price), status: row.status, student: row.nickname ?? null, createdAt: row.created_at });

/* Telas -------------------------------------------------------------------- */

async function listView(sql: Sql, account: Row, teacherCode: string | null) {
  const me = Number(account.id);
  const [teaching, attending, consent] = await atomically(sql, [
    [`SELECT c.*,a.balance,(SELECT COUNT(*) FROM bank_class_members m WHERE m.class_id=c.id AND m.status='ATIVO') AS students,
      (SELECT COUNT(*) FROM bank_class_orders o WHERE o.class_id=c.id AND o.status='PAGO') AS pending
      FROM bank_classes c JOIN bank_accounts a ON a.id=c.treasury_id WHERE c.teacher_id=$1 AND c.archived_at IS NULL ORDER BY c.id`, [me]],
    [`SELECT c.id,c.name,m.status,a.balance,t.customer_name AS teacher FROM bank_class_members m JOIN bank_classes c ON c.id=m.class_id
      JOIN bank_accounts t ON t.id=c.teacher_id LEFT JOIN bank_accounts a ON a.id=m.wallet_id
      WHERE m.member_id=$1 AND m.status IN ('ATIVO','AGUARDANDO') AND c.archived_at IS NULL ORDER BY c.id`, [me]],
    [`SELECT m.id,m.status,c.name,t.customer_name AS teacher,f.nickname,a.balance,a.savings_balance FROM bank_class_members m JOIN bank_classes c ON c.id=m.class_id
      JOIN bank_accounts t ON t.id=c.teacher_id JOIN bank_family f ON f.child_id=m.member_id LEFT JOIN bank_accounts a ON a.id=m.wallet_id
      WHERE f.guardian_id=$1 AND m.status IN ('ATIVO','AGUARDANDO') AND c.archived_at IS NULL ORDER BY m.status DESC,m.id`, [me]],
  ]);
  return {
    canTeach: canTeach(account, teacherCode),
    needsTeacherCode: isAdult(account) && !canTeach(account, teacherCode),
    teaching: teaching.map((row) => ({ id: Number(row.id), name: row.name, code: row.code, treasury: money(row.balance), students: Number(row.students), pending: Number(row.pending) })),
    attending: attending.map((row) => ({ id: Number(row.id), name: row.name, teacher: String(row.teacher).split(" ")[0], status: row.status, balance: money(row.balance) })),
    children: consent.map((row) => ({ memberId: Number(row.id), child: row.nickname, name: row.name, teacher: row.teacher, status: row.status, balance: money(row.balance), savings: money(row.savings_balance) })),
  };
}

async function teacherView(sql: Sql, room: Row) {
  const id = Number(room.id);
  const wallets = await sql.query(`SELECT wallet_id FROM bank_class_members WHERE class_id=$1 AND status='ATIVO'`, [id]);
  if (wallets.length) await atomically(sql, wallets.map((row): Step => [`SELECT rb_settle($1::bigint)`, [Number(row.wallet_id)]]));
  const [treasury, members, items, orders, bills, transactions, openBills] = await atomically(sql, [
    [`SELECT balance FROM bank_accounts WHERE id=$1`, [Number(room.treasury_id)]],
    // Ordem alfabética de propósito: o painel não é um ranking.
    [`SELECT m.id,m.wallet_id,m.nickname,m.status,a.balance,a.savings_balance,COALESCE(rb_overdue(m.wallet_id),0) AS overdue,
      (SELECT COUNT(*) FROM bank_bills b WHERE b.payer_id=m.wallet_id AND b.status='ABERTO') AS bills
      FROM bank_class_members m LEFT JOIN bank_accounts a ON a.id=m.wallet_id WHERE m.class_id=$1 AND m.status IN ('ATIVO','AGUARDANDO') ORDER BY lower(m.nickname),m.id`, [id]],
    [`SELECT i.*,(SELECT COUNT(*) FROM bank_class_orders o WHERE o.item_id=i.id AND o.status<>'ESTORNADO') AS bought FROM bank_class_items i WHERE i.class_id=$1 ORDER BY i.active DESC,i.id`, [id]],
    [`SELECT o.*,m.nickname FROM bank_class_orders o JOIN bank_class_members m ON m.id=o.member_id WHERE o.class_id=$1 ORDER BY (o.status='PAGO') DESC,o.id DESC LIMIT 40`, [id]],
    [`SELECT COUNT(*) AS open,COALESCE(SUM(amount),0) AS total FROM bank_bills WHERE class_id=$1 AND status='ABERTO'`, [id]],
    [`SELECT * FROM bank_transactions WHERE account_id=$1 ORDER BY occurred_at DESC NULLS LAST,id DESC LIMIT 20`, [Number(room.treasury_id)]],
    classBillsStep(id),
  ]);
  const inHands = members.reduce((sum, row) => sum + money(row.balance) + money(row.savings_balance), 0);
  return {
    role: "TEACHER", id, name: room.name, code: room.code, treasury: money(treasury[0]?.balance), issued: money(room.issued),
    rate: money(room.rate), months: Number(room.months), inHands: Math.round(inHands * 100) / 100,
    members: members.map((row) => ({ id: Number(row.id), nickname: row.nickname, status: row.status, balance: money(row.balance), savings: money(row.savings_balance), overdue: money(row.overdue), bills: Number(row.bills) })),
    items: items.map(itemView), orders: orders.map(orderView), openBills: { count: Number(bills[0]?.open ?? 0), total: money(bills[0]?.total) },
    transactions: transactions.map(transactionView),
    // Na turma aparece o apelido, nunca o nome da conta.
    bills: openBills.map((row) => ({ ...billView(row), payer: members.find((member) => Number(member.wallet_id) === Number(row.payer_id))?.nickname ?? "Aluno" })),
  };
}

async function studentView(sql: Sql, room: Row, member: Row) {
  const id = Number(room.id); const wallet = Number(member.wallet_id);
  if (member.status !== "ATIVO") return { role: "WAITING", id, name: room.name };
  const [, rows, items, orders, bills, transactions] = await atomically(sql, [
    [`SELECT rb_settle($1::bigint)`, [wallet]],
    [`SELECT a.balance,a.savings_balance,s.accrued,s.total_yield,to_char(s.next_payout,'YYYY-MM-DD') AS payout,rb_overdue(a.id) AS overdue FROM bank_accounts a LEFT JOIN bank_savings_state s ON s.account_id=a.id WHERE a.id=$1`, [wallet]],
    [`SELECT i.*,(SELECT COUNT(*) FROM bank_class_orders o WHERE o.item_id=i.id AND o.member_id=$2 AND o.status<>'ESTORNADO') AS bought FROM bank_class_items i WHERE i.class_id=$1 AND i.active ORDER BY i.price,i.id`, [id, Number(member.id)]],
    [`SELECT * FROM bank_class_orders WHERE member_id=$1 ORDER BY id DESC LIMIT 20`, [Number(member.id)]],
    billsStep(wallet),
    [`SELECT * FROM bank_transactions WHERE account_id=$1 ORDER BY occurred_at DESC NULLS LAST,id DESC LIMIT 20`, [wallet]],
  ]);
  const a = rows[0];
  return {
    role: "STUDENT", id, name: room.name, nickname: member.nickname, rate: money(room.rate), months: Number(room.months),
    balance: money(a.balance), savings: money(a.savings_balance), accrued: Math.floor(money(a.accrued) * 100) / 100, totalYield: money(a.total_yield), nextPayout: a.payout, overdue: money(a.overdue),
    items: items.map(itemView), orders: orders.map(orderView), bills: bills.filter((row) => Number(row.class_id) === id).map(billView), transactions: transactions.map(transactionView),
  };
}

/* Entrar na turma ----------------------------------------------------------- */

const ONE_CLASS = "Você já está em uma turma. Saia dela para entrar em outra.";

/** Põe o aluno na turma. A carteira é a própria conta dele: nada de dinheiro novo, nada de conta separada. */
async function activate(sql: Sql, memberId: number) {
  const rows = await sql.query(`SELECT m.*,c.name,c.rate,c.teacher_id FROM bank_class_members m JOIN bank_classes c ON c.id=m.class_id WHERE m.id=$1`, [memberId]);
  const member = rows[0] as Row;
  const account = Number(member.member_id);
  await atomically(sql, [
    [`SELECT 1 FROM bank_accounts WHERE id=$1 FOR UPDATE`, [account]],
    [`SELECT 1 FROM bank_classes WHERE id=$1 FOR UPDATE`, [Number(member.class_id)]],
    [`SELECT rb_require((SELECT COUNT(*) FROM bank_class_members WHERE class_id=$1 AND status='ATIVO') < $2::int, 'Esta turma está cheia.')`, [Number(member.class_id), MAX_STUDENTS]],
    [`SELECT rb_require(NOT EXISTS (SELECT 1 FROM bank_class_members m JOIN bank_classes c ON c.id=m.class_id WHERE m.member_id=$1 AND m.id<>$2 AND m.status='ATIVO' AND c.archived_at IS NULL), $3::text)`, [account, memberId, ONE_CLASS]],
    gate(`UPDATE bank_class_members SET status='ATIVO',wallet_id=member_id,funded=TRUE WHERE id=$1 AND status='AGUARDANDO' RETURNING id`, [memberId], "Este pedido já foi respondido."),
    [`SELECT rb_accrue($1::bigint)`, [account]],
    [`UPDATE bank_savings_state SET monthly_rate=$2::numeric WHERE account_id=$1`, [account, money(member.rate)]],
    noticeStep(Number(member.teacher_id), "CLASS", "Entrou na turma", `${member.nickname} entrou em ${member.name}.`),
  ]);
}

async function joinClass(sql: Sql, account: Row, data: Row) {
  const code = textOf(data.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, ""); const me = Number(account.id);
  const rows = await sql.query(`SELECT * FROM bank_classes WHERE code=$1 AND archived_at IS NULL`, [code]);
  const room = rows[0] as Row | undefined;
  if (!room) return error("Não achamos uma turma com esse código.", 404);
  if (Number(room.teacher_id) === me) return error("Você é quem ensina nesta turma.", 422);
  const busy = await sql.query(`SELECT m.class_id FROM bank_class_members m JOIN bank_classes c ON c.id=m.class_id WHERE m.member_id=$1 AND m.status IN ('ATIVO','AGUARDANDO') AND c.archived_at IS NULL`, [me]);
  if (busy.some((row) => Number(row.class_id) === Number(room.id))) return error("Você já entrou nesta turma.", 422);
  if (busy.length) return error(ONE_CLASS, 422);
  const child = account.role === "CHILD";
  const family = child ? (await sql.query(`SELECT guardian_id,nickname FROM bank_family WHERE child_id=$1`, [me]))[0] as Row : null;
  // Dois nomes iguais na mesma turma ganham um número, para o professor não confundir.
  const base = family ? String(family.nickname) : shortName(account);
  const taken = new Set((await sql.query(`SELECT lower(nickname) AS name FROM bank_class_members WHERE class_id=$1 AND member_id<>$2 AND status<>'SAIU'`, [Number(room.id), me])).map((row) => String(row.name)));
  let nickname = base;
  for (let number = 2; taken.has(nickname.toLowerCase()); number++) nickname = `${base.slice(0, 36)} ${number}`;
  const saved = await sql.query(
    `INSERT INTO bank_class_members(class_id,member_id,nickname,status) VALUES($1,$2,$3,'AGUARDANDO')
     ON CONFLICT (class_id,member_id) DO UPDATE SET status='AGUARDANDO',nickname=EXCLUDED.nickname,wallet_id=NULL WHERE bank_class_members.status='SAIU' RETURNING id`, [Number(room.id), me, nickname]);
  if (!saved[0]) return error("Você já entrou nesta turma.", 422);
  if (family) {
    await atomically(sql, [noticeStep(Number(family.guardian_id), "FAMILY_ASK", `Turma de ${nickname}`, `${nickname} quer entrar em ${room.name}. Autorize em Turmas.`)]);
    return json({ waiting: true, message: "Pedido enviado. Você entra assim que o responsável autorizar." }, 202);
  }
  await activate(sql, Number(saved[0].id));
  return json({ id: Number(room.id), message: `Você entrou em ${room.name}.` }, 201);
}

/* Professor ----------------------------------------------------------------- */

async function createClass(sql: Sql, account: Row, data: Row) {
  const name = textOf(data.name, 60); const me = Number(account.id);
  if (name.length < 3) return error("Dê um nome para a turma.", 422);
  const treasury = await freeAccountId(sql);
  const results = await atomically(sql, [
    [`SELECT 1 FROM bank_accounts WHERE id=$1 FOR UPDATE`, [me]],
    [`SELECT rb_require((SELECT COUNT(*) FROM bank_classes WHERE teacher_id=$1 AND archived_at IS NULL) < $2::int, $3::text)`, [me, MAX_CLASSES, `Você pode ter até ${MAX_CLASSES} turmas abertas.`]],
    walletStep(treasury, `Caixa · ${name}`),
    [`INSERT INTO bank_classes(teacher_id,treasury_id,name,code,issued) VALUES($1,$2,$3,$4,$5::numeric) RETURNING id`, [me, treasury, name, newCode(), CLASS_START]],
    transferStep({ from: SYSTEM.treasury, to: treasury, amount: CLASS_START, outTitle: "Verba da turma", inTitle: "Verba da turma", outDetail: name, inDetail: "RanBank" }),
  ]);
  return json({ id: Number(results[3][0].id) }, 201);
}

async function chosenMembers(sql: Sql, classId: number, ids: unknown) {
  const list = Array.isArray(ids) ? [...new Set(ids.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, MAX_STUDENTS) : [];
  if (!list.length) return [];
  return await sql.query(`SELECT * FROM bank_class_members WHERE class_id=$1 AND status='ATIVO' AND id=ANY($2::bigint[]) ORDER BY id`, [classId, list]) as Row[];
}

async function teacherAction(sql: Sql, room: Row, action: string, data: Row): Promise<Response | null> {
  const id = Number(room.id); const treasury = Number(room.treasury_id);

  if (action === "premiar" || action === "boletos") {
    const members = await chosenMembers(sql, id, data.memberIds);
    if (!members.length) return error("Escolha pelo menos um aluno.", 422);
    if (action === "boletos") {
      const bill = readBill(data);
      if (typeof bill === "string") return error(bill, 422);
      await atomically(sql, members.flatMap((member): Step[] => [
        billStep({ ...bill, issuer: treasury, payer: Number(member.wallet_id), classId: id }),
        noticeStep(Number(member.member_id), "CLASS", `Boleto em ${room.name}`, `"${bill.description}" de ${reais(bill.amount)}.`),
      ]));
      return json({ message: `${members.length === 1 ? "Boleto enviado" : `${members.length} boletos enviados`}.` });
    }
    const amount = amountOf(data.amount); const reason = textOf(data.reason, 80);
    if (!amount) return error("Informe um valor positivo.", 422);
    if (reason.length < 3) return error("Conte o motivo. O aluno vai ver.", 422);
    await atomically(sql, members.flatMap((member): Step[] => [
      transferStep({ from: treasury, to: Number(member.wallet_id), amount, outTitle: "Prêmio", inTitle: "Prêmio", outDetail: `${member.nickname} · ${reason}`, inDetail: reason }),
      noticeStep(Number(member.member_id), "CLASS", `Prêmio em ${room.name}`, `Você ganhou ${reais(amount)}: ${reason}.`),
    ]));
    return json({ message: members.length === 1 ? "Prêmio enviado." : `Prêmio enviado para ${members.length} alunos.` });
  }

  if (action === "itens") {
    const price = amountOf(data.price); const level = String(data.level ?? "GERAL"); const hint = level !== "GERAL";
    const exam = hint ? textOf(data.exam, 60) : null;
    // O nome da dica é montado aqui: a lojinha não vende resposta.
    const title = hint ? `Uma dica: ${exam}` : textOf(data.title, 80);
    const per = hint ? 1 : data.perStudent ? Math.floor(Number(data.perStudent)) : null;
    if (hint && String(exam).length < 3) return error("Conte de qual prova é a dica.", 422);
    if (title.length < 3 || !price) return error("Dê um nome e um preço para o item.", 422);
    if (!LEVELS.includes(level)) return error("Escolha a dificuldade.", 422);
    if (per !== null && !(per >= 1 && per <= 99)) return error("O limite por aluno vai de 1 a 99.", 422);
    await atomically(sql, [gate(`INSERT INTO bank_class_items(class_id,title,level,price,per_student,exam) SELECT $1::bigint,$2,$3,$4::numeric,$5::int,$6 WHERE (SELECT COUNT(*) FROM bank_class_items WHERE class_id=$1) < 60 RETURNING id`, [id, title, level, price, per, exam], "A lojinha já tem 60 itens.")]);
    return json({ message: "Item na lojinha." }, 201);
  }

  if (action === "avancar") {
    const wallets = await sql.query(`SELECT wallet_id FROM bank_class_members WHERE class_id=$1 AND status='ATIVO' ORDER BY wallet_id`, [id]);
    await atomically(sql, [
      [`UPDATE bank_classes SET months=months+1 WHERE id=$1`, [id]],
      ...wallets.map((row): Step => [`SELECT rb_advance($1::bigint,$2::int)`, [Number(row.wallet_id), DAYS_IN_MONTH]]),
    ]);
    return json({ message: "Passou um mês na turma." });
  }

  return null;
}

async function decideOrder(sql: Sql, room: Row, orderId: number, action: string) {
  const rows = await sql.query(`SELECT o.*,m.wallet_id,m.member_id AS account_id,m.nickname FROM bank_class_orders o JOIN bank_class_members m ON m.id=o.member_id WHERE o.id=$1 AND o.class_id=$2`, [orderId, Number(room.id)]);
  const order = rows[0] as Row | undefined;
  if (!order) return error("Compra não encontrada.", 404);
  const change = (status: string) => gate(`UPDATE bank_class_orders SET status=$2 WHERE id=$1 AND status='PAGO' RETURNING id`, [orderId, status], "Esta compra já foi resolvida.");
  if (action === "entregar") {
    await atomically(sql, [change("ENTREGUE"), noticeStep(Number(order.account_id), "CLASS", "Compra entregue", `${order.title} em ${room.name}.`)]);
    return json({ message: "Compra entregue." });
  }
  if (action === "estornar") {
    await atomically(sql, [
      change("ESTORNADO"),
      transferStep({ from: Number(room.treasury_id), to: Number(order.wallet_id), amount: money(order.price), outTitle: "Dinheiro devolvido", inTitle: "Dinheiro devolvido", outDetail: `${order.nickname} · ${order.title}`, inDetail: order.title }),
      noticeStep(Number(order.account_id), "CLASS", "Dinheiro devolvido", `${reais(money(order.price))} de "${order.title}" voltaram para a carteira.`),
    ]);
    return json({ message: "Dinheiro devolvido." });
  }
  return error("Ação desconhecida.", 422);
}

/* Aluno --------------------------------------------------------------------- */

async function studentAction(sql: Sql, room: Row, member: Row, action: string, data: Row): Promise<Response | null> {
  const wallet = Number(member.wallet_id); const treasury = Number(room.treasury_id);

  if (action === "comprar") {
    const rows = await sql.query(`SELECT * FROM bank_class_items WHERE id=$1 AND class_id=$2 AND active`, [Number(data.itemId) || 0, Number(room.id)]);
    const item = rows[0] as Row | undefined;
    if (!item) return error("Este item saiu da lojinha.", 404);
    const price = money(item.price);
    if (data.expectedPrice !== undefined && amountOf(data.expectedPrice) !== price) return error("O preço mudou. Confira de novo antes de comprar.", 422);
    await atomically(sql, [
      [`SELECT 1 FROM bank_accounts WHERE id=$1 FOR UPDATE`, [wallet]],
      [`SELECT rb_require(rb_overdue($1::bigint)=0, 'Pague os boletos vencidos para voltar a comprar.')`, [wallet]],
      [`SELECT rb_require($3::int IS NULL OR (SELECT COUNT(*) FROM bank_class_orders WHERE item_id=$1 AND member_id=$2 AND status<>'ESTORNADO') < $3::int, 'Você já comprou o máximo deste item.')`, [Number(item.id), Number(member.id), item.per_student === null ? null : Number(item.per_student)]],
      [`SELECT rb_require($3::text IS NULL OR NOT EXISTS (SELECT 1 FROM bank_class_orders o JOIN bank_class_items i ON i.id=o.item_id WHERE i.class_id=$1 AND o.member_id=$2 AND o.status<>'ESTORNADO' AND lower(i.exam)=lower($3::text)), 'Você já comprou a sua dica desta prova.')`, [Number(room.id), Number(member.id), item.exam ?? null]],
      transferStep({ from: wallet, to: treasury, amount: price, outTitle: "Compra na lojinha", inTitle: "Venda na lojinha", outDetail: item.title, inDetail: `${member.nickname} · ${item.title}` }),
      [`INSERT INTO bank_class_orders(class_id,item_id,member_id,title,price) VALUES($1,$2,$3,$4,$5::numeric)`, [Number(room.id), Number(item.id), Number(member.id), item.title, price]],
      noticeStep(Number(room.teacher_id), "CLASS", `Compra em ${room.name}`, `${member.nickname} comprou "${item.title}".`),
    ]);
    return json({ message: "Comprado! Agora é só pedir a entrega." }, 201);
  }

  if (action === "guardar") {
    const amount = amountOf(data.amount); const withdraw = data.direction === "resgatar";
    if (!amount) return error("Informe um valor positivo.", 422);
    await atomically(sql, [[`SELECT rb_savings_move($1::bigint,$2::numeric,$3::text,$4::text)`, [wallet, withdraw ? -amount : amount, withdraw ? "Resgate do cofrinho" : "Guardado no cofrinho", room.name]]]);
    return json({ message: withdraw ? "Valor resgatado." : "Valor guardado." });
  }

  if (action === "pagar") {
    await atomically(sql, [[`SELECT rb_pay_bill($1::text,$2::bigint,$3::numeric)`, [digits(data.code), wallet, amountOf(data.expectedAmount)]]]);
    return json({ message: "Boleto pago." });
  }

  return null;
}

/* Rotas --------------------------------------------------------------------- */

export async function handleClasses(sql: Sql, request: Request, path: string, account: Row, teacherCode: string | null = null): Promise<Response | null> {
  if (path !== "turmas" && !path.startsWith("turmas/")) return null;
  const method = request.method.toUpperCase();
  const me = Number(account.id);

  if (method === "GET" && path === "turmas") return json(await listView(sql, account, teacherCode));
  const data = method === "GET" ? {} : await body(request);

  if (method === "POST" && path === "turmas") {
    if (!isAdult(account)) return error("Só uma pessoa adulta pode criar uma turma.", 403);
    if (!canTeach(account, teacherCode)) return error("Para criar turma, digite o código de professor.", 403);
    return createClass(sql, account, data);
  }
  if (method === "POST" && path === "turmas/professor") {
    if (!isAdult(account)) return error("Só uma pessoa adulta pode criar uma turma.", 403);
    if (!teacherCode) return json({ message: "Você já pode criar turmas." });
    if (!sameCode(data.code, teacherCode)) return error("Código de professor inválido.", 422);
    await sql.query(`UPDATE bank_accounts SET can_teach=TRUE WHERE id=$1`, [me]);
    return json({ message: "Pronto! Agora você pode criar turmas." });
  }
  if (method === "POST" && path === "turmas/entrar") return joinClass(sql, account, data);

  const consent = /^turmas\/autorizar\/(\d{1,15})$/.exec(path);
  if (method === "PATCH" && consent) {
    const rows = await sql.query(`SELECT m.*,c.name,c.treasury_id FROM bank_class_members m JOIN bank_family f ON f.child_id=m.member_id JOIN bank_classes c ON c.id=m.class_id WHERE m.id=$1 AND f.guardian_id=$2 AND c.archived_at IS NULL`, [Number(consent[1]), me]);
    const member = rows[0] as Row | undefined;
    if (!member) return error("Pedido não encontrado na sua família.", 404);
    if (data.allow === true) {
      if (member.status !== "AGUARDANDO") return error("Este pedido já foi respondido.", 422);
      await activate(sql, Number(member.id));
      await atomically(sql, [noticeStep(Number(member.member_id), "CLASS", "Turma autorizada", `Você entrou em ${member.name}.`)]);
      return json({ message: `${member.nickname} entrou em ${member.name}.` });
    }
    if (member.status === "SAIU") return error("Este pedido já foi respondido.", 422);
    await atomically(sql, [...leaveClassSteps(member), noticeStep(Number(member.member_id), "CLASS", "Turma não autorizada", `Quem cuida da sua conta não autorizou ${member.name}.`)]);
    return json({ message: "Participação encerrada." });
  }

  const match = /^turmas\/(\d{1,15})(?:\/([a-z]+))?(?:\/(\d{1,15}))?$/.exec(path);
  if (!match) return error("Turma não encontrada.", 404);
  const [, classId, action, target] = match;
  const rooms = await sql.query(`SELECT * FROM bank_classes WHERE id=$1 AND archived_at IS NULL`, [Number(classId)]);
  const room = rooms[0] as Row | undefined;
  if (!room) return error("Turma não encontrada.", 404);

  if (Number(room.teacher_id) === me) {
    if (method === "GET" && !action) return json(await teacherView(sql, room));
    if (method === "DELETE" && !action) {
      const members = await sql.query(`SELECT m.*,$2::bigint AS treasury_id FROM bank_class_members m WHERE m.class_id=$1 AND m.status<>'SAIU' ORDER BY m.wallet_id`, [Number(room.id), Number(room.treasury_id)]);
      await atomically(sql, [
        gate(`UPDATE bank_classes SET archived_at=CURRENT_TIMESTAMP WHERE id=$1 AND archived_at IS NULL RETURNING id`, [Number(room.id)], "Esta turma já foi encerrada."),
        ...members.flatMap((member) => leaveClassSteps(member as Row)),
        [`SELECT CASE WHEN balance>0 THEN rb_transfer(id,${SYSTEM.treasury}::bigint,balance,'Turma encerrada','Dinheiro recolhido','Dinheiro recolhido',customer_name) END FROM bank_accounts WHERE id=$1`, [Number(room.treasury_id)]],
        [`UPDATE bank_accounts SET active=FALSE,deleted_at=CURRENT_TIMESTAMP,version=version+1 WHERE id=$1`, [Number(room.treasury_id)]],
      ]);
      return json({ message: "Turma encerrada." });
    }
    if (method === "POST" && action && !target) { const done = await teacherAction(sql, room, action, data); if (done) return done; }
    if (method === "PATCH" && action === "itens" && target) {
      const price = data.price === undefined ? null : amountOf(data.price);
      if (price === 0) return error("Informe um preço positivo.", 422);
      await atomically(sql, [gate(`UPDATE bank_class_items SET price=COALESCE($3::numeric,price),active=COALESCE($4::boolean,active) WHERE id=$1 AND class_id=$2 RETURNING id`, [Number(target), Number(room.id), price, typeof data.active === "boolean" ? data.active : null], "Item não encontrado.")]);
      return json({ message: "Item atualizado." });
    }
    if (method === "PATCH" && action === "compras" && target) return decideOrder(sql, room, Number(target), String(data.action ?? ""));
    if (method === "DELETE" && action === "boletos" && target) {
      await atomically(sql, [gate(`UPDATE bank_bills SET status='CANCELADO' WHERE id=$1 AND class_id=$2 AND status='ABERTO' RETURNING id`, [Number(target), Number(room.id)], "Este boleto já foi pago ou apagado.")]);
      return json({ message: "Boleto apagado." });
    }
    if (method === "DELETE" && action === "alunos" && target) {
      const rows = await sql.query(`SELECT * FROM bank_class_members WHERE id=$1 AND class_id=$2 AND status<>'SAIU'`, [Number(target), Number(room.id)]);
      if (!rows[0]) return error("Aluno não encontrado.", 404);
      await atomically(sql, [...leaveClassSteps({ ...rows[0], treasury_id: room.treasury_id }), noticeStep(Number(rows[0].member_id), "CLASS", "Saída da turma", `Você saiu de ${room.name}.`)]);
      return json({ message: "Aluno retirado da turma." });
    }
    return error("Ação desconhecida.", 404);
  }

  const members = await sql.query(`SELECT * FROM bank_class_members WHERE class_id=$1 AND member_id=$2 AND status IN ('ATIVO','AGUARDANDO')`, [Number(room.id), me]);
  const member = members[0] as Row | undefined;
  if (!member) return error("Turma não encontrada.", 404);
  if (method === "GET" && !action) return json(await studentView(sql, room, member));
  if (method === "POST" && action === "sair") {
    await atomically(sql, leaveClassSteps({ ...member, treasury_id: room.treasury_id }));
    return json({ message: "Você saiu da turma." });
  }
  if (method === "POST" && action && !target && member.status === "ATIVO") { const done = await studentAction(sql, room, member, action, data); if (done) return done; }
  return error("Ação desconhecida.", 404);
}
