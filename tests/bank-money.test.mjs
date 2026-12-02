import assert from "node:assert/strict";
import test, { before } from "node:test";
import { createLocalDb } from "../scripts/local-db.mjs";

let local;
before(async () => { local = await createLocalDb(); });

/** Uma pessoa usando o banco: guarda o cookie e chama a API como o site faz. */
class Person {
  cookie = "";
  async call(method, path, body, headers = {}) {
    const request = new Request(`https://ranbank.test/api/${path}`, { method, headers: { "content-type": "application/json", cookie: this.cookie, ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const response = await local.handle(request, path.split("?")[0]);
    const cookie = response.headers.get("set-cookie");
    if (cookie) this.cookie = cookie.split(";")[0];
    return { status: response.status, data: await response.json().catch(() => null) };
  }
  async ok(method, path, body, headers) {
    const result = await this.call(method, path, body, headers);
    assert.ok(result.status < 300, `${method} ${path}: ${result.status} ${JSON.stringify(result.data)}`);
    return result.data;
  }
  async refused(method, path, body, pattern, status = 422) {
    const result = await this.call(method, path, body);
    assert.equal(result.status, status, `${method} ${path}: ${JSON.stringify(result.data)}`);
    assert.match(result.data.message, pattern);
  }
  balance = async () => (await this.ok("GET", "dashboard")).balance;
}

let count = 0;
const PIN = "2222";
async function adult(name) {
  const n = String(++count).padStart(9, "0");
  const person = new Person();
  person.email = `pessoa${n}@exemplo.test`;
  const made = await person.ok("POST", "demo-accounts", { customerName: name, documentId: `10${n}`, email: person.email, phoneNumber: `61${n}`, accessPin: "1111", transactionPin: PIN });
  person.id = made.accountId;
  return person;
}
async function child(guardian, options = {}) {
  const made = await guardian.ok("POST", "familia/filhos", { nickname: "Lua", avatar: "coruja", accessPin: "3333", childPin: "4444", mode: "PEDE", consent: true, transactionPin: PIN, ...options });
  const person = new Person();
  await person.ok("POST", "auth/login", { identification: made.accountNumber, pin: "3333" });
  person.id = made.id;
  return person;
}
/** Todo o dinheiro do banco somado: saldos, cofrinhos e potes de doação. Nunca pode mudar depois de aberto. */
async function total() {
  const rows = await local.sql.query(`SELECT (SELECT SUM(balance+savings_balance) FROM bank_accounts)+(SELECT COALESCE(SUM(donate_balance),0) FROM bank_family) AS total`);
  return Number(rows[0].total).toFixed(2);
}
const inDays = (days) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(Date.now() + days * 86_400_000);

test("Pix acontece inteiro ou não acontece, e um envio repetido vale uma vez", async () => {
  const ana = await adult("Ana Silva"); const beto = await adult("Beto Souza");
  const before = await total();
  const key = { "idempotency-key": "mesmo-envio" };
  const first = await ana.ok("POST", "pix/transfers", { pixKey: beto.email, amount: 50, transactionPin: PIN }, key);
  const again = await ana.ok("POST", "pix/transfers", { pixKey: beto.email, amount: 50, transactionPin: PIN }, key);
  assert.equal(first.transferId, again.transferId);
  assert.equal(await ana.balance(), 150);
  assert.equal(await beto.balance(), 250);
  await ana.refused("POST", "pix/transfers", { pixKey: beto.email, amount: 150.01, transactionPin: PIN }, /Saldo insuficiente/);
  for (const amount of ["abc", "NaN", -5, 0, 0.001, 1e12, null, "1e400"]) await ana.refused("POST", "pix/transfers", { pixKey: beto.email, amount, transactionPin: PIN }, /valor positivo/);
  await ana.refused("POST", "pix/transfers", { pixKey: beto.email, amount: 1, transactionPin: "0000" }, /Senha/, 401);
  assert.equal(await ana.balance(), 150);
  assert.equal(await total(), before);
});

test("vários envios ao mesmo tempo nunca deixam a conta negativa", async () => {
  const ana = await adult("Ana Lima"); const beto = await adult("Beto Reis");
  const results = await Promise.all(Array.from({ length: 6 }, () => ana.call("POST", "pix/transfers", { pixKey: beto.email, amount: 80, transactionPin: PIN })));
  assert.equal(results.filter((result) => result.status === 201).length, 2);
  assert.equal(await ana.balance(), 40);
  assert.equal(await beto.balance(), 360);
  await assert.rejects(async () => { await local.sql.query(`UPDATE bank_accounts SET balance=balance-1000 WHERE id=$1`, [ana.id]); }, /Saldo insuficiente/);
});

test("se um passo falha, os anteriores são desfeitos", async () => {
  const { atomically, transferStep } = await import("../app/api/[...path]/bank-core.ts");
  const ana = await adult("Ana Dias"); const beto = await adult("Beto Dias");
  await assert.rejects(atomically(local.sql, [
    transferStep({ from: ana.id, to: beto.id, amount: 30, outTitle: "a", inTitle: "b", outDetail: "", inDetail: "" }),
    [`SELECT rb_require(FALSE,'parou aqui')`],
  ]), /parou aqui/);
  assert.equal(await ana.balance(), 200);
  assert.equal(await beto.balance(), 200);
});

test("o boleto pago cai na conta de quem emitiu, com multa e juros no atraso", async () => {
  const ana = await adult("Ana Costa"); const beto = await adult("Beto Costa");
  const bill = await beto.ok("POST", "banking/bills/issue", { description: "Aula de violão", amount: 60, dueDate: inDays(3), pixKey: ana.email });
  assert.match(bill.code, /^000\d{44}$/);
  assert.equal((await ana.ok("GET", "banking/bills")).toPay[0].total, 60);
  await ana.refused("POST", "banking/bills", { barcode: "1".repeat(47), transactionPin: PIN }, /não existe/);
  await ana.ok("POST", "banking/bills", { barcode: bill.code, expectedAmount: 60, transactionPin: PIN });
  assert.equal(await ana.balance(), 140);
  assert.equal(await beto.balance(), 260);
  await ana.refused("POST", "banking/bills", { barcode: bill.code, transactionPin: PIN }, /já foi pago/);

  const late = await beto.ok("POST", "banking/bills/issue", { description: "Mensalidade", amount: 100, dueDate: inDays(1), pixKey: ana.email });
  await ana.ok("PATCH", `banking/bills/${late.id}/accept`, {});
  await local.sql.query(`UPDATE bank_bills SET due_date=rb_today()-30 WHERE code=$1`, [late.code]);
  const seen = await ana.ok("GET", "banking/bills");
  assert.equal(seen.toPay.find((item) => item.code === late.code).total, 103); // 2% de multa + 1% do mês
  assert.equal(seen.overdue, 103);
  assert.ok((await ana.ok("GET", "notifications")).some((item) => item.title === "Boleto vencido"));
  // Dívida atrasada limita o crédito.
  await ana.refused("PUT", "banking/card/limit", { limit: 900, transactionPin: PIN }, /boletos vencidos/);
  await ana.ok("PUT", "banking/card/limit", { limit: 300, transactionPin: PIN });
  await ana.refused("POST", "banking/bills", { barcode: late.code, expectedAmount: 100, transactionPin: PIN }, /mudou/);
  await ana.ok("POST", "banking/bills", { barcode: late.code, expectedAmount: 103, transactionPin: PIN });
  await ana.ok("PUT", "banking/card/limit", { limit: 900, transactionPin: PIN });
  assert.equal(await beto.balance(), 363);
});

test("boleto de outra pessoa só vira dívida se quem recebeu aceitar", async () => {
  const ana = await adult("Ana Cobrada"); const beto = await adult("Beto Estranho"); const mae = await adult("Mãe Boleto"); const lua = await child(mae);
  const send = (extra = {}) => ({ description: "Cobrança estranha", amount: 90, dueDate: inDays(2), pixKey: ana.email, ...extra });
  const bill = await beto.ok("POST", "banking/bills/issue", send());
  await local.sql.query(`UPDATE bank_bills SET due_date=rb_today()-30 WHERE id=$1`, [bill.id]);
  const seen = await ana.ok("GET", "banking/bills");
  assert.deepEqual([seen.overdue, seen.toPay[0].total, seen.toPay[0].accepted, seen.toPay[0].lateDays], [0, 90, false, 0]);
  await ana.ok("PUT", "banking/card/limit", { limit: 900, transactionPin: PIN });
  await ana.refused("PATCH", `banking/bills/${bill.id}/accept`, {}, /já passou/);
  await beto.refused("PATCH", `banking/bills/${bill.id}/refuse`, {}, /não encontrado/, 404);
  await ana.ok("PATCH", `banking/bills/${bill.id}/refuse`, {});
  await ana.refused("PATCH", `banking/bills/${bill.id}/refuse`, {}, /já foi respondido/);
  await ana.refused("POST", "banking/bills", { barcode: bill.code, transactionPin: PIN }, /cancelado/);
  assert.equal((await beto.ok("GET", "banking/bills")).issued[0].status, "RECUSADO");
  for (let i = 0; i < 3; i++) await beto.ok("POST", "banking/bills/issue", send());
  await beto.refused("POST", "banking/bills/issue", send(), /ainda não respondeu/);
  const key = (await lua.ok("GET", "familia")).me.pixKey;
  await beto.refused("POST", "banking/bills/issue", send({ pixKey: key }), /quem cuida/);
});

test("só quem emitiu cancela o boleto", async () => {
  const ana = await adult("Ana Melo"); const beto = await adult("Beto Melo");
  const bill = await beto.ok("POST", "banking/bills/issue", { description: "Teste", amount: 10, dueDate: inDays(2) });
  await ana.refused("PATCH", `banking/bills/${bill.id}/cancel`, {}, /não pode ser cancelado/);
  await beto.ok("PATCH", `banking/bills/${bill.id}/cancel`, {});
  await ana.refused("POST", "banking/bills", { barcode: bill.code, transactionPin: PIN }, /cancelado/);
});

test("o Pix agendado acontece no dia, e sem saldo avisa em vez de negativar", async () => {
  const ana = await adult("Ana Prado"); const beto = await adult("Beto Prado");
  const made = await ana.ok("POST", "banking/schedules", { pixKey: beto.email, amount: 40, scheduledDate: inDays(5), transactionPin: PIN });
  const big = await ana.ok("POST", "banking/schedules", { pixKey: beto.email, amount: 190, scheduledDate: inDays(6), transactionPin: PIN });
  const gone = await ana.ok("POST", "banking/schedules", { pixKey: beto.email, amount: 5, scheduledDate: inDays(6), transactionPin: PIN });
  await ana.ok("DELETE", `banking/schedules/${gone.id}`);
  assert.equal(await ana.balance(), 200);
  await local.sql.query(`UPDATE scheduled_operation SET scheduled_date=rb_today() WHERE account_id=$1`, [ana.id]);
  const overview = await ana.ok("GET", "banking/overview");
  const status = Object.fromEntries(overview.schedules.map((item) => [item.id, item.status]));
  assert.deepEqual([status[made.id], status[big.id], status[gone.id]], ["CONCLUIDO", "FALHOU", "CANCELADO"]);
  assert.match(overview.schedules[0].scheduledDate, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(await ana.balance(), 160);
  assert.equal(await beto.balance(), 240);
});

test("o cofrinho rende com o tempo e o total do banco continua o mesmo", async () => {
  const ana = await adult("Ana Rocha");
  await ana.ok("POST", "banking/savings/deposit", { amount: 100, transactionPin: PIN });
  const before = await total();
  await local.sql.query(`SELECT rb_advance($1::bigint,30)`, [ana.id]);
  let overview = await ana.ok("GET", "banking/overview");
  assert.equal(overview.savingsBalance, 101.05);
  assert.equal(overview.savings.total, 1.05);
  await local.sql.query(`SELECT rb_advance($1::bigint,15)`, [ana.id]);
  overview = await ana.ok("GET", "banking/overview");
  assert.equal(overview.savingsBalance, 101.05);
  assert.equal(overview.savings.accrued, 0.52);
  assert.equal(await total(), before);
  await ana.refused("POST", "banking/savings/withdraw", { amount: 500, transactionPin: PIN }, /cofrinho/);
  await ana.refused("POST", "banking/savings/deposit", { amount: 500, transactionPin: PIN }, /Saldo insuficiente/);
});

test("conta da criança: sem dados pessoais, com consentimento e só para o próprio responsável", async () => {
  const mae = await adult("Maria Alves"); const outro = await adult("Outro Adulto");
  const base = { nickname: "Lua", avatar: "coruja", accessPin: "3333", childPin: "4444", mode: "PEDE", consent: true, transactionPin: PIN };
  await mae.refused("POST", "familia/filhos", { ...base, consent: false }, /responsável/);
  await mae.refused("POST", "familia/filhos", { ...base, nickname: "12345678901" }, /apelido/);
  await mae.refused("POST", "familia/filhos", { ...base, transactionPin: "9999" }, /Senha/, 401);
  const lua = await child(mae);
  const [row] = await local.sql.query(`SELECT document_id,email,phone_number,card_limit FROM bank_accounts WHERE id=$1`, [lua.id]);
  assert.deepEqual([row.document_id, row.email, row.phone_number, Number(row.card_limit)], [null, null, null, 0]);
  await outro.refused("PATCH", `familia/filhos/${lua.id}`, { paused: true }, /não encontrada/, 404);
  await lua.refused("PATCH", `familia/filhos/${lua.id}`, { mode: "LIVRE" }, /não encontrada/, 404);
  await lua.refused("POST", "familia/filhos", base, /adulta/, 403);
  await lua.refused("POST", "banking/bills/issue", { description: "x" }, /adultas/, 403);
  await lua.refused("PUT", "banking/card/limit", { limit: 100, transactionPin: "4444" }, /cartão/, 403);
  await lua.refused("POST", "pix/keys", { type: "EMAIL", value: "a@b.co" }, /chave aleatória/);
  // Sem e-mail cadastrado, ninguém recupera a senha da criança mandando "null".
  await new Person().refused("POST", "auth/recover-pin", { identification: String(lua.id), email: "null", transactionPin: "4444", newAccessPin: "5555" }, /validar/, 401);
  assert.equal((await outro.ok("GET", "familia")).children.length, 0);
  const admin = await local.sql.query(`SELECT 1 FROM bank_accounts WHERE id=$1 AND role IN ('CUSTOMER','ADMIN')`, [lua.id]);
  assert.equal(admin.length, 0);
});

test("a criança pede, o responsável decide, e o dinheiro só sai uma vez", async () => {
  const pai = await adult("Pedro Nunes"); const amigo = await adult("Amigo Nunes"); const lua = await child(pai);
  await pai.ok("POST", `familia/filhos/${lua.id}/enviar`, { amount: 50, transactionPin: PIN });
  const asked = await lua.call("POST", "pix/transfers", { pixKey: amigo.email, amount: 10, transactionPin: "4444" });
  assert.equal(asked.status, 202);
  assert.equal(await lua.balance(), 50);
  const request = (await pai.ok("GET", "familia")).children[0].requests[0];
  await lua.refused("PATCH", `familia/pedidos/${request.id}`, { action: "aprovar" }, /Só o responsável/, 403);
  await amigo.refused("PATCH", `familia/pedidos/${request.id}`, { action: "aprovar" }, /Não encontrado/, 404);
  await pai.ok("PATCH", `familia/pedidos/${request.id}`, { action: "aprovar" });
  await pai.refused("PATCH", `familia/pedidos/${request.id}`, { action: "aprovar" }, /já foi respondido/);
  assert.equal(await lua.balance(), 40);
  assert.equal(await amigo.balance(), 210);

  await lua.ok("POST", "familia/pedidos", { type: "COMPRA", amount: 500, description: "Videogame" });
  const buy = (await pai.ok("GET", "familia")).children[0].requests.find((item) => item.type === "COMPRA");
  await pai.refused("PATCH", `familia/pedidos/${buy.id}`, { action: "aprovar" }, /Saldo insuficiente/);
  assert.equal((await pai.ok("GET", "familia")).children[0].requests.find((item) => item.id === buy.id).status, "PENDENTE");
  await pai.ok("PATCH", `familia/pedidos/${buy.id}`, { action: "recusar", reply: "Vamos juntar mais" });
  assert.equal((await lua.ok("GET", "familia")).me.requests.find((item) => item.id === buy.id).reply, "Vamos juntar mais");

  await lua.ok("POST", "familia/pedidos", { type: "EXTRA", amount: 15, description: "Lanche do passeio" });
  const extra = (await pai.ok("GET", "familia")).children[0].requests.find((item) => item.type === "EXTRA");
  await pai.refused("PATCH", `familia/pedidos/${extra.id}`, { action: "aprovar", transactionPin: "0000" }, /Senha/, 401);
  await pai.ok("PATCH", `familia/pedidos/${extra.id}`, { action: "aprovar", transactionPin: PIN });
  assert.equal(await lua.balance(), 55);
  assert.equal(await pai.balance(), 135);
});

test("limite por compra, limite da semana, pausa e autonomia", async () => {
  const mae = await adult("Marta Luz"); const amigo = await adult("Amigo Luz"); const sol = await child(mae, { nickname: "Sol", mode: "LIMITE" });
  await mae.ok("POST", `familia/filhos/${sol.id}/enviar`, { amount: 100, transactionPin: PIN });
  await mae.refused("PATCH", `familia/filhos/${sol.id}`, { perOp: 40, weekly: 30 }, /caber no limite/);
  await mae.ok("PATCH", `familia/filhos/${sol.id}`, { perOp: 20, weekly: 30 });
  const pay = (amount) => sol.call("POST", "pix/transfers", { pixKey: amigo.email, amount, transactionPin: "4444" });
  assert.equal((await pay(20)).status, 201);
  assert.equal((await pay(10.01)).status, 202); // passa da semana
  assert.equal((await pay(10)).status, 201);
  assert.equal((await sol.ok("GET", "familia")).me.spentWeek, 30);
  await mae.ok("PATCH", `familia/filhos/${sol.id}`, { mode: "LIVRE" });
  assert.equal((await pay(50)).status, 201);
  await mae.ok("PATCH", `familia/filhos/${sol.id}`, { paused: true });
  const paused = await pay(1);
  assert.equal(paused.status, 422);
  assert.match(paused.data.message, /pausada/);
  assert.equal(await sol.balance(), 20);
});

test("mesada se divide em gastar, guardar e doar, e avisa quando falta saldo", async () => {
  const mae = await adult("Marta Reis"); const lua = await child(mae);
  const before = await total();
  await mae.refused("PATCH", `familia/filhos/${lua.id}`, { savePct: 70, donatePct: 40 }, /100%/);
  await mae.ok("PATCH", `familia/filhos/${lua.id}`, { savePct: 30, donatePct: 10 });
  await mae.ok("POST", `familia/filhos/${lua.id}/mesada`, { amount: 50, freq: "SEMANAL", startNow: true, transactionPin: PIN });
  let me = (await lua.ok("GET", "familia")).me;
  assert.deepEqual([me.balance, me.savings, me.donate], [30, 15, 5]);
  await lua.refused("POST", "familia/doar", { amount: 6, transactionPin: "4444" }, /pote/);
  await lua.ok("POST", "familia/doar", { amount: 5, transactionPin: "4444" });
  assert.equal(await total(), before);
  // Passando um mês: quatro semanas de mesada, mas só três cabem no saldo de quem paga.
  await mae.refused("POST", `familia/filhos/${lua.id}/avancar`, {}, /./, 404);
  await local.sql.query(`SELECT rb_advance($1::bigint,30)`, [lua.id]);
  me = (await lua.ok("GET", "familia")).me;
  assert.equal(await mae.balance(), 0);
  assert.equal(me.balance, 120);
  assert.ok((await mae.ok("GET", "notifications")).some((item) => item.title === "Mesada não enviada"));
  assert.equal(await total(), before);
  await mae.ok("POST", `familia/filhos/${lua.id}/mesada`, { amount: 0 });
  assert.equal((await lua.ok("GET", "familia")).me.allowance, null);
});

test("tarefa paga uma vez só, meta e bônus da família", async () => {
  const pai = await adult("Paulo Cruz"); const lua = await child(pai);
  await pai.ok("POST", `familia/filhos/${lua.id}/tarefas`, { title: "Arrumar o quarto", reward: 12.5 });
  const task = (await lua.ok("GET", "familia")).me.tasks[0];
  await pai.refused("PATCH", `familia/tarefas/${task.id}`, { action: "pagar", transactionPin: PIN }, /não está esperando/);
  await lua.ok("PATCH", `familia/tarefas/${task.id}`, { action: "feita" });
  await lua.refused("PATCH", `familia/tarefas/${task.id}`, { action: "pagar" }, /não permitida/, 403);
  await pai.ok("PATCH", `familia/tarefas/${task.id}`, { action: "pagar", transactionPin: PIN });
  await pai.refused("PATCH", `familia/tarefas/${task.id}`, { action: "pagar", transactionPin: PIN }, /não está esperando/);
  assert.equal(await lua.balance(), 12.5);
  await lua.ok("PUT", "familia/meta", { name: "Bicicleta", target: 400 });
  await lua.ok("POST", "banking/savings/deposit", { amount: 10, transactionPin: "4444" });
  await pai.ok("PATCH", `familia/filhos/${lua.id}`, { bonusRate: 5 });
  const before = await total();
  await local.sql.query(`SELECT rb_advance($1::bigint,30)`, [lua.id]);
  const me = (await lua.ok("GET", "familia")).me;
  assert.equal(me.savings, 10.6); // R$ 10 + 1,05% do banco + 5% da família
  assert.deepEqual(me.goal, { name: "Bicicleta", target: 400 });
  assert.equal(await pai.balance(), 187);
  assert.equal(await total(), before);
});

test("encerrar a conta da criança devolve o saldo e apaga o apelido", async () => {
  const mae = await adult("Marta Vaz"); const lua = await child(mae, { nickname: "Estrela" });
  await mae.ok("POST", `familia/filhos/${lua.id}/enviar`, { amount: 80, transactionPin: PIN });
  await lua.ok("POST", "banking/savings/deposit", { amount: 30, transactionPin: "4444" });
  const before = await total();
  await mae.ok("DELETE", `familia/filhos/${lua.id}`, { transactionPin: PIN });
  assert.equal(await mae.balance(), 200);
  assert.equal(await total(), before);
  assert.equal((await lua.call("GET", "dashboard")).status, 401);
  const left = await local.sql.query(`SELECT 1 FROM bank_transactions WHERE detail LIKE '%Estrela%' UNION ALL SELECT 1 FROM bank_accounts WHERE customer_name LIKE '%Estrela%' UNION ALL SELECT 1 FROM notifications WHERE message LIKE '%Estrela%' OR title LIKE '%Estrela%'`);
  assert.equal(left.length, 0);
});

test("turma: caixa começa com R$ 2.000, a carteira é a conta do aluno e ele fica numa turma só", async () => {
  const prof = await adult("Paula Prof"); const mae = await adult("Mãe Turma"); const lua = await child(mae); const ana = await adult("Ana Aluna"); const outra = await adult("Ana Alves"); const fora = await adult("De Fora");
  const before = await total();
  const { id } = await prof.ok("POST", "turmas", { name: "8º ano B", initial: 10000, welcome: 9000 });
  const code = (await prof.ok("GET", `turmas/${id}`)).code;
  await lua.refused("POST", "turmas", { name: "Minha turma" }, /adulta/, 403);
  await lua.refused("POST", "turmas/entrar", { code: "ZZZZZZ" }, /Não achamos/, 404);
  assert.equal((await lua.call("POST", "turmas/entrar", { code })).status, 202);
  assert.equal((await lua.ok("GET", `turmas/${id}`)).role, "WAITING");
  await lua.refused("POST", `turmas/${id}/guardar`, { amount: 1 }, /desconhecida/, 404);
  const wait = (await mae.ok("GET", "turmas")).children[0];
  await fora.refused("PATCH", `turmas/autorizar/${wait.memberId}`, { allow: true }, /não encontrado/, 404);
  await prof.refused("PATCH", `turmas/autorizar/${wait.memberId}`, { allow: true }, /não encontrado/, 404);
  await mae.ok("PATCH", `turmas/autorizar/${wait.memberId}`, { allow: true });
  await ana.ok("POST", "turmas/entrar", { code });
  await ana.refused("POST", "turmas/entrar", { code }, /já entrou/);
  await outra.ok("POST", "turmas/entrar", { code });
  await fora.refused("GET", `turmas/${id}`, undefined, /não encontrada/, 404);
  const room = await prof.ok("GET", `turmas/${id}`);
  // O saldo da carteira é o saldo da conta (R$ 200 de boas-vindas; a Lua começa sem nada).
  assert.deepEqual(room.members.map((member) => [member.nickname, member.balance]), [["Ana A.", 200], ["Ana A. 2", 200], ["Lua", 0]]);
  assert.deepEqual([room.treasury, room.issued], [2000, 2000]); // o que o professor digitar é ignorado, e entrar aluno não cria dinheiro
  await prof.refused("POST", `turmas/${id}/emitir`, { amount: 10000 }, /desconhecida/, 404);
  // Uma turma por vez.
  const { id: other } = await prof.ok("POST", "turmas", { name: "9º ano A" });
  await ana.refused("POST", "turmas/entrar", { code: (await prof.ok("GET", `turmas/${other}`)).code }, /já está em uma turma/);
  // Sair não leva o dinheiro: ele continua na conta.
  await outra.ok("POST", `turmas/${id}/sair`, {});
  assert.equal(await outra.balance(), 200);
  await outra.ok("POST", "turmas/entrar", { code });
  assert.equal((await outra.ok("GET", `turmas/${id}`)).balance, 200);
  const again = await prof.ok("GET", `turmas/${id}`);
  assert.deepEqual([again.treasury, again.issued], [2000, 2000]);
  assert.ok(!JSON.stringify(room).includes("accountNumber"));
  const student = await lua.ok("GET", `turmas/${id}`);
  assert.equal(student.balance, 0);
  assert.ok(!JSON.stringify(student).includes("Ana"), "um aluno não vê o outro");
  await lua.refused("POST", `turmas/${id}/emitir`, { amount: 10 }, /desconhecida/, 404);
  assert.equal(await total(), before);
});

test("turma: prêmio, cobrança sem negativo, lojinha, boleto, juros e encerramento", async () => {
  const prof = await adult("Paulo Prof"); const ana = await adult("Ana Turma"); const bia = await adult("Bia Turma");
  const before = await total();
  const { id } = await prof.ok("POST", "turmas", { name: "Turma Z" });
  const { code } = await prof.ok("GET", `turmas/${id}`);
  await ana.ok("POST", "turmas/entrar", { code }); await bia.ok("POST", "turmas/entrar", { code });
  let room = await prof.ok("GET", `turmas/${id}`);
  const ids = Object.fromEntries(room.members.map((member) => [member.nickname.slice(0, 3).toLowerCase(), member.id]));
  await prof.ok("POST", `turmas/${id}/premiar`, { memberIds: [ids.ana], amount: 30, reason: "Boa apresentação" });
  await prof.refused("POST", `turmas/${id}/premiar`, { memberIds: [ids.ana, ids.bia], amount: 1000, reason: "Demais" }, /Saldo insuficiente/);
  assert.equal((await prof.ok("GET", `turmas/${id}`)).treasury, 1970);
  assert.equal(await ana.balance(), 230, "o prêmio cai na conta");
  await prof.refused("POST", `turmas/${id}/premiar`, { memberIds: [], amount: 1, reason: "nada" }, /pelo menos um/);
  await prof.ok("POST", `turmas/${id}/boletos`, { memberIds: [ids.bia], description: "Aluguel da mesa", amount: 260, dueDate: inDays(7) });
  for (const gone of ["cobrar", "reajustar", "emitir"]) await prof.refused("POST", `turmas/${id}/${gone}`, { memberIds: [ids.ana], amount: 5, reason: "teste", percent: 10 }, /desconhecida/, 404);
  let a = await ana.ok("GET", `turmas/${id}`); let b = await bia.ok("GET", `turmas/${id}`);
  assert.deepEqual([a.balance, b.balance, b.bills[0].total], [230, 200, 260]);
  // O professor apaga um boleto que ainda não foi pago.
  await prof.ok("POST", `turmas/${id}/boletos`, { memberIds: [ids.ana], description: "Engano", amount: 5, dueDate: inDays(7) });
  const wrong = (await prof.ok("GET", `turmas/${id}`)).bills.find((bill) => bill.description === "Engano");
  await bia.refused("DELETE", `turmas/${id}/boletos/${wrong.id}`, {}, /desconhecida/, 404);
  await prof.ok("DELETE", `turmas/${id}/boletos/${wrong.id}`, {});
  await prof.refused("DELETE", `turmas/${id}/boletos/${wrong.id}`, {}, /já foi pago ou apagado/);
  assert.equal((await ana.ok("GET", `turmas/${id}`)).bills.filter((bill) => bill.status === "ABERTO").length, 0);

  await prof.ok("POST", `turmas/${id}/itens`, { title: "A resposta da 3", price: 8, level: "FACIL", perStudent: 9, exam: "Prova de frações" });
  const item = (await bia.ok("GET", `turmas/${id}`)).items[0];
  assert.deepEqual([item.title, item.perStudent], ["Uma dica: Prova de frações", 1]);
  await bia.refused("POST", `turmas/${id}/comprar`, { itemId: item.id, expectedPrice: 5 }, /preço mudou/);
  await bia.ok("POST", `turmas/${id}/comprar`, { itemId: item.id, expectedPrice: 8 });
  await bia.refused("POST", `turmas/${id}/comprar`, { itemId: item.id, expectedPrice: 8 }, /máximo/);
  // Dica de outra dificuldade, mas da mesma prova: continua sendo uma só.
  await prof.ok("POST", `turmas/${id}/itens`, { price: 9, level: "DIFICIL", exam: "prova de FRAÇÕES" });
  const other = (await bia.ok("GET", `turmas/${id}`)).items.find((entry) => entry.level === "DIFICIL");
  await bia.refused("POST", `turmas/${id}/comprar`, { itemId: other.id, expectedPrice: 9 }, /dica desta prova/);
  await prof.refused("POST", `turmas/${id}/itens`, { title: "Dica", price: 9, level: "MEDIA" }, /qual prova/);
  const order = (await prof.ok("GET", `turmas/${id}`)).orders[0];
  await prof.ok("PATCH", `turmas/${id}/compras/${order.id}`, { action: "estornar" });
  await prof.refused("PATCH", `turmas/${id}/compras/${order.id}`, { action: "entregar" }, /já foi resolvida/);
  assert.equal((await bia.ok("GET", `turmas/${id}`)).balance, 200);
  await prof.ok("PATCH", `turmas/${id}/itens/${item.id}`, { price: 12 });

  await ana.ok("POST", `turmas/${id}/guardar`, { amount: 20 });
  await prof.refused("PATCH", `turmas/${id}/taxa`, { rate: 2 }, /desconhecida/, 404);
  await prof.ok("POST", `turmas/${id}/avancar`, {});
  a = await ana.ok("GET", `turmas/${id}`); b = await bia.ok("GET", `turmas/${id}`);
  assert.equal(a.savings, 20.21);
  const late = b.bills.find((bill) => bill.status === "ABERTO");
  assert.equal(late.lateDays, 23);
  assert.ok((await bia.ok("GET", "notifications")).some((notice) => notice.title === "Boleto vencido"));
  await bia.refused("POST", `turmas/${id}/comprar`, { itemId: item.id, expectedPrice: 12 }, /boletos vencidos/);
  await ana.refused("POST", `turmas/${id}/pagar`, { code: late.code, expectedAmount: late.total }, /outra|carteira/);
  // Sem saldo para pagar com multa: o banco não deixa negativar.
  await bia.refused("POST", `turmas/${id}/pagar`, { code: late.code, expectedAmount: late.total }, /Saldo insuficiente/);
  await prof.ok("POST", `turmas/${id}/premiar`, { memberIds: [ids.bia], amount: 200, reason: "Recuperou" });
  await bia.ok("POST", `turmas/${id}/pagar`, { code: late.code, expectedAmount: late.total });
  await bia.ok("POST", `turmas/${id}/sair`, {});
  assert.equal(await total(), before);
  const kept = await ana.balance();
  const treasury = (await prof.ok("GET", `turmas/${id}`)).treasury;
  assert.ok(treasury > 0);
  await prof.ok("DELETE", `turmas/${id}`);
  assert.equal(await ana.balance(), kept, "ao encerrar, o dinheiro fica com o aluno");
  assert.equal(await total(), before);
  await ana.refused("GET", `turmas/${id}`, undefined, /não encontrada/, 404);
});

test("só quem tem o código de professor cria turma (no cadastro ou depois)", async () => {
  const strict = await createLocalDb({ teacherCode: "PROF2026" });
  const call = async (cookie, method, path, body) => {
    const response = await strict.handle(new Request(`https://ranbank.test/api/${path}`, { method, headers: { "content-type": "application/json", cookie }, body: body === undefined ? undefined : JSON.stringify(body) }), path);
    return { status: response.status, cookie: (response.headers.get("set-cookie") ?? "").split(";")[0] || cookie, data: await response.json().catch(() => null) };
  };
  const account = (n, extra = {}) => ({ customerName: `Prof ${n}`, documentId: `2000000000${n}`, email: `prof${n}@escola.test`, phoneNumber: `6190000000${n}`, accessPin: "1111", transactionPin: PIN, ...extra });
  assert.equal((await call("", "POST", "demo-accounts", account(1, { teacherCode: "errado" }))).status, 422);
  const teacher = await call("", "POST", "demo-accounts", account(1, { teacherCode: " prof2026 " }));
  assert.equal(teacher.status, 201);
  assert.equal((await call(teacher.cookie, "GET", "turmas")).data.canTeach, true);
  assert.equal((await call(teacher.cookie, "POST", "turmas", { name: "Turma A" })).status, 201);

  const later = await call("", "POST", "demo-accounts", account(2));
  const list = (await call(later.cookie, "GET", "turmas")).data;
  assert.deepEqual([list.canTeach, list.needsTeacherCode], [false, true]);
  assert.equal((await call(later.cookie, "POST", "turmas", { name: "Turma B" })).status, 403);
  assert.equal((await call(later.cookie, "POST", "turmas/professor", { code: "nope" })).status, 422);
  assert.equal((await call(later.cookie, "POST", "turmas/professor", { code: "PROF2026" })).status, 200);
  assert.equal((await call(later.cookie, "POST", "turmas", { name: "Turma B" })).status, 201);
});

test("apagar boleto: aberto é cancelado e some da lista; pago fica no histórico", async () => {
  const ana = await adult("Ana Boleto"); const beto = await adult("Beto Boleto");
  const open = await ana.ok("POST", "banking/bills/issue", { description: "Rifa", amount: 10, dueDate: inDays(5), pixKey: beto.email });
  await beto.refused("DELETE", `banking/bills/${open.id}`, {}, /não encontrado/, 404);
  await ana.ok("DELETE", `banking/bills/${open.id}`, {});
  assert.equal((await ana.ok("GET", "banking/bills")).issued.length, 0);
  assert.ok(!(await beto.ok("GET", "banking/bills")).toPay.some((bill) => bill.id === open.id && bill.status === "ABERTO"), "quem ia pagar não vê mais o boleto em aberto");
  assert.ok((await beto.ok("GET", "notifications")).some((notice) => notice.title === "Boleto cancelado"));
  const paid = await ana.ok("POST", "banking/bills/issue", { description: "Bolo", amount: 15, dueDate: inDays(5) });
  await beto.ok("POST", "banking/bills", { barcode: paid.code, expectedAmount: 15, transactionPin: PIN });
  await ana.refused("DELETE", `banking/bills/${paid.id}`, {}, /histórico/);
});

test("administração não remove quem cuida de crianças, nem enxerga contas de crianças", async () => {
  const mae = await adult("Mãe Admin"); await child(mae);
  const admin = new Person();
  const chefe = await adult("Chefe Admin");
  await local.sql.query(`UPDATE bank_accounts SET role='ADMIN' WHERE id=$1`, [chefe.id]);
  admin.cookie = chefe.cookie;
  const accounts = await admin.ok("GET", "admin/accounts");
  assert.ok(accounts.every((account) => account.role === "CUSTOMER" || account.role === "ADMIN"));
  await admin.refused("DELETE", `admin/accounts/${mae.id}`, undefined, /cuida de crianças/, 409);
});

test("Esqueci meu PIN: o código chega por e-mail, vale uma vez e aceita poucas tentativas", async () => {
  const ana = await adult("Ana Costa");
  const mails = () => local.outbox.filter((mail) => mail.to === ana.email);
  const codeOf = (mail) => /\b(\d{6})\b/.exec(mail.text)[1];
  const visitor = new Person();
  const reply = await visitor.ok("POST", "auth/recover-pin/email", { identification: ana.email });
  assert.equal(mails().length, 1);
  assert.match(mails()[0].text, /banco fictício/);
  assert.match(mails()[0].text, /Olá, Ana!/);
  // Conta que não existe: a mesma resposta, e nenhum e-mail sai.
  const sentBefore = local.outbox.length;
  assert.deepEqual(await visitor.ok("POST", "auth/recover-pin/email", { identification: "ninguem@exemplo.test" }), reply);
  assert.equal(local.outbox.length, sentBefore);
  // Pedir de novo em menos de um minuto não manda outro e-mail.
  await visitor.ok("POST", "auth/recover-pin/email", { identification: ana.email });
  assert.equal(mails().length, 1);

  const code = codeOf(mails()[0]);
  const wrong = code === "000000" ? "111111" : "000000";
  await visitor.refused("POST", "auth/recover-pin/code", { identification: ana.email, code, newAccessPin: "12" }, /quatro dígitos/, 400);
  await visitor.refused("POST", "auth/recover-pin/code", { identification: ana.email, code: wrong, newAccessPin: "5555" }, /inválido/, 401);
  await visitor.ok("POST", "auth/recover-pin/code", { identification: ana.email, code, newAccessPin: "5555" });
  await ana.refused("GET", "dashboard", undefined, /Entre/, 401);
  await visitor.ok("POST", "auth/login", { identification: ana.email, pin: "5555" });
  await new Person().refused("POST", "auth/recover-pin/code", { identification: ana.email, code, newAccessPin: "6666" }, /inválido/, 401);

  // Depois de 5 palpites errados, nem o código certo serve mais.
  await visitor.ok("POST", "auth/recover-pin/email", { identification: ana.email });
  const second = codeOf(mails()[1]);
  const miss = second === "000000" ? "111111" : "000000";
  for (let index = 0; index < 5; index++) await visitor.refused("POST", "auth/recover-pin/code", { identification: ana.email, code: miss, newAccessPin: "6666" }, /inválido/, 401);
  await visitor.refused("POST", "auth/recover-pin/code", { identification: ana.email, code: second, newAccessPin: "6666" }, /inválido/, 401);
  await new Person().ok("POST", "auth/login", { identification: ana.email, pin: "5555" });
});

test("sem servidor de e-mail configurado, o site pede para usar a senha para movimentar", async () => {
  const { handleBankApi } = await import("../app/api/[...path]/cloudflare-backend.ts");
  const request = new Request("https://ranbank.test/api/auth/recover-pin/email", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ identification: "12345678909" }) });
  const response = await handleBankApi(local.sql, request, ["auth", "recover-pin", "email"]);
  assert.equal(response.status, 503);
  assert.match((await response.json()).message, /senha para movimentar/);
});

test("carteiras antigas da turma voltam para a conta do aluno, com boletos e cofrinho", async () => {
  const prof = await adult("Prof Antigo"); const ana = await adult("Ana Antiga");
  const { id } = await prof.ok("POST", "turmas", { name: "Turma antiga" });
  await ana.ok("POST", "turmas/entrar", { code: (await prof.ok("GET", `turmas/${id}`)).code });
  const before = await total();
  // Monta uma carteira separada como era antes: R$ 50 nela, R$ 10 guardados e um boleto da turma em aberto.
  const wallet = 990001;
  await local.sql.query(`INSERT INTO bank_accounts(id,customer_name,account_number,balance,savings_balance,savings_goal,card_limit,card_spent,card_blocked,role,created_at,active,version) VALUES($1,'Ana · Turma antiga','W-1',50,10,0,0,0,TRUE,'WALLET',CURRENT_TIMESTAMP,TRUE,0)`, [wallet]);
  await local.sql.query(`UPDATE bank_accounts SET balance=balance-60 WHERE account_number='SIS-1'`);
  await local.sql.query(`UPDATE bank_class_members SET wallet_id=$1 WHERE member_id=$2`, [wallet, ana.id]);
  await prof.ok("POST", `turmas/${id}/boletos`, { memberIds: [(await prof.ok("GET", `turmas/${id}`)).members[0].id], description: "Mesa", amount: 5, dueDate: inDays(3) });
  assert.equal(await total(), before);
  // Roda a atualização de novo, como no primeiro acesso depois do deploy.
  await local.sql.query(`UPDATE bank_schema_version SET version=2`);
  const { handleBankApi } = await import("../app/api/[...path]/cloudflare-backend.ts");
  const fresh = Object.assign((...args) => local.sql(...args), local.sql);
  await handleBankApi(fresh, new Request("https://ranbank.test/api/dashboard", { headers: { cookie: ana.cookie } }), ["dashboard"]);
  assert.equal(await ana.balance(), 260);
  const [row] = await local.sql.query(`SELECT active FROM bank_accounts WHERE id=$1`, [wallet]);
  assert.equal(row.active, false);
  const view = await ana.ok("GET", `turmas/${id}`);
  assert.deepEqual([view.balance, view.bills.filter((bill) => bill.status === "ABERTO").length], [260, 1]);
  assert.equal(await total(), before);
});
