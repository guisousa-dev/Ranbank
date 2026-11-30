"use client";

// Turma: o professor cuida do dinheiro de uma turma; cada aluno tem uma carteira só dela.
import { useState } from "react";
import { BkLoading } from "./BkSheet";
import { BillStatus, FormSheet, MoneyField, Movements, asCents, brl, callBank, dayFromNow, lateNote, readCents, shortDate, useBankData, type BillView, type Movement } from "./moneyUi";

type List = {
  canTeach: boolean;
  teaching: Array<{ id: number; name: string; code: string; treasury: number; students: number; pending: number }>;
  attending: Array<{ id: number; name: string; teacher: string; status: string; balance: number }>;
  children: Array<{ memberId: number; child: string; name: string; teacher: string; status: string; balance: number; savings: number }>;
};
type Item = { id: number; title: string; level: string; price: number; perStudent: number | null; active: boolean; bought: number };
type Order = { id: number; title: string; price: number; status: "PAGO" | "ENTREGUE" | "ESTORNADO"; student: string | null };
type Member = { id: number; nickname: string; status: string; balance: number; savings: number; overdue: number; bills: number };
type Teacher = { role: "TEACHER"; id: number; name: string; code: string; treasury: number; issued: number; welcome: number; rate: number; months: number; inHands: number; members: Member[]; items: Item[]; orders: Order[]; openBills: { count: number; total: number }; transactions: Movement[] };
type Student = { role: "STUDENT"; id: number; name: string; nickname: string; rate: number; months: number; balance: number; savings: number; accrued: number; totalYield: number; nextPayout: string | null; overdue: number; items: Item[]; orders: Order[]; bills: BillView[]; transactions: Movement[] };
type Room = Teacher | Student | { role: "WAITING"; id: number; name: string };

const LEVELS: Record<string, string> = { GERAL: "Geral", FACIL: "Fácil", MEDIA: "Média", DIFICIL: "Difícil" };
const ORDER_STATUS: Record<Order["status"], [string, string]> = { PAGO: ["is-warn", "Para entregar"], ENTREGUE: ["is-ok", "Entregue"], ESTORNADO: ["", "Devolvido"] };

export default function ClassPage({ signal, onChanged }: { signal: number; onChanged: () => void }) {
  const [room, setRoom] = useState<number | null>(null);
  return room === null ? <ClassList signal={signal} onOpen={setRoom} /> : <ClassRoom key={room} id={room} signal={signal} onBack={() => setRoom(null)} onChanged={onChanged} />;
}

function useActions(load: () => Promise<void>) {
  const [notice, setNotice] = useState("");
  const done = async (message: string) => { setNotice(message); await load(); };
  const act = async (path: string, method: string, body: unknown) => {
    try { await done((await callBank(path, method, body)).message ?? "Feito."); }
    catch (cause) { setNotice(cause instanceof Error ? cause.message : "Não foi possível concluir agora."); }
  };
  return { notice, done, act };
}

/* Lista --------------------------------------------------------------------- */

function ClassList({ signal, onOpen }: { signal: number; onOpen: (id: number) => void }) {
  const { data, error, load } = useBankData<List>("/turmas", signal);
  const { notice, done, act } = useActions(load);
  const [dialog, setDialog] = useState<"new" | "join" | null>(null);
  const empty = data && !data.teaching.length && !data.attending.length && !data.children.length;
  return (
    <div className="bk-page fam">
      <header className="bk-page-head"><h1>Turmas</h1><p>Uma economia de faz de conta para aprender na escola. O dinheiro da turma fica separado da sua conta.</p></header>
      {error && <p className="bk-error" role="alert">{error}</p>}
      {notice && <p className="bk-note fam-notice" role="status">{notice}</p>}
      {!data && !error && <BkLoading text="Abrindo as turmas…" />}
      {data && <>
        {empty && <section className="bk-panel fam-empty">
          <h2 className="bk-panel-title">Como funciona</h2>
          <ul className="bk-checks">
            <li><span aria-hidden="true">1</span><div><strong>Cada aluno recebe uma carteira</strong><small>O professor premia, cobra combinados e manda boletos.</small></div></li>
            <li><span aria-hidden="true">2</span><div><strong>O aluno decide</strong><small>Gastar numa dica da prova, guardar para render ou pagar as contas em dia.</small></div></li>
            <li><span aria-hidden="true">3</span><div><strong>O tempo passa</strong><small>O professor avança um mês: o cofrinho rende e o atraso custa caro.</small></div></li>
          </ul>
        </section>}
        <div className="fam-actions fam-gap">
          {data.canTeach && <button className="bk-btn bk-btn-primary fam-fit" onClick={() => setDialog("new")}>Criar turma</button>}
          <button className="bk-btn bk-btn-ghost fam-fit" onClick={() => setDialog("join")}>Entrar com código</button>
        </div>
        {data.children.some((item) => item.status === "AGUARDANDO") && <section className="bk-panel">
          <h2 className="bk-panel-title">Esperando sua autorização</h2>
          <ul className="bk-rows">{data.children.filter((item) => item.status === "AGUARDANDO").map((item) => <li key={item.memberId}><div><strong>{item.child} quer entrar em {item.name}</strong><small>Com {item.teacher}. Na turma aparece só o apelido.</small></div>
            <span className="bk-row-actions"><button className="bk-mini-btn" onClick={() => act(`/turmas/autorizar/${item.memberId}`, "PATCH", { allow: false })}>Recusar</button><button className="bk-mini-btn is-strong" onClick={() => act(`/turmas/autorizar/${item.memberId}`, "PATCH", { allow: true })}>Autorizar</button></span></li>)}</ul>
        </section>}
        {data.teaching.length > 0 && <section className="bk-panel"><h2 className="bk-panel-title">Turmas que você ensina</h2>
          <div className="bk-links">{data.teaching.map((item) => <button key={item.id} onClick={() => onOpen(item.id)}><span className="fam-link"><strong>{item.name}</strong><small>{item.students} {item.students === 1 ? "aluno" : "alunos"} · cofre {brl(item.treasury)}</small></span>{item.pending > 0 && <b className="bk-pill is-warn">{item.pending} para entregar</b>}</button>)}</div></section>}
        {data.attending.length > 0 && <section className="bk-panel"><h2 className="bk-panel-title">Suas turmas</h2>
          <div className="bk-links">{data.attending.map((item) => <button key={item.id} onClick={() => onOpen(item.id)}><span className="fam-link"><strong>{item.name}</strong><small>{item.teacher}{item.status === "ATIVO" ? ` · carteira ${brl(item.balance)}` : ""}</small></span>{item.status !== "ATIVO" && <b className="bk-pill is-warn">Esperando autorização</b>}</button>)}</div></section>}
        {data.children.some((item) => item.status === "ATIVO") && <section className="bk-panel"><h2 className="bk-panel-title">Turmas da família</h2>
          <ul className="bk-rows">{data.children.filter((item) => item.status === "ATIVO").map((item) => <li key={item.memberId}><div><strong>{item.child} em {item.name}</strong><small>{item.teacher} · carteira {brl(item.balance)} · guardado {brl(item.savings)}</small></div><button className="bk-mini-btn" onClick={() => { if (window.confirm(`Tirar ${item.child} de ${item.name}? A carteira da turma é encerrada.`)) void act(`/turmas/autorizar/${item.memberId}`, "PATCH", { allow: false }); }}>Tirar da turma</button></li>)}</ul></section>}
      </>}
      {dialog === "new" && <NewClass onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "join" && <JoinClass onClose={() => setDialog(null)} onDone={done} />}
    </div>
  );
}

type SheetProps = { onClose: () => void; onDone: (message: string) => Promise<void> };

function NewClass({ onClose, onDone }: SheetProps) {
  const [form, setForm] = useState({ name: "", initial: "1.000,00", welcome: "50,00" });
  return <FormSheet title="Criar turma" label="Dinheiro fictício" action="Criar turma" onClose={onClose} onSubmit={async () => { await callBank("/turmas", "POST", { name: form.name, initial: readCents(form.initial), welcome: readCents(form.welcome) }); await onDone("Turma criada. Abra para ver o código."); }}>
    <label>Nome da turma<input value={form.name} maxLength={60} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="8º ano B" required /></label>
    <MoneyField label="Dinheiro no cofre da turma" value={form.initial} onChange={(initial) => setForm({ ...form, initial })} hint="Você é o Banco Central da turma: dá para criar mais depois." />
    <MoneyField label="Cada aluno começa com" value={form.welcome} onChange={(welcome) => setForm({ ...form, welcome })} />
  </FormSheet>;
}

function JoinClass({ onClose, onDone }: SheetProps) {
  const [code, setCode] = useState("");
  return <FormSheet title="Entrar numa turma" action="Entrar" onClose={onClose} onSubmit={async () => { await onDone((await callBank("/turmas/entrar", "POST", { code })).message ?? ""); }}>
    <label>Código da turma<input className="fam-code-input" value={code} maxLength={6} onChange={(event) => setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} autoComplete="off" placeholder="ABC234" required /><small>Peça para o professor. Se a sua conta for de criança, o responsável precisa autorizar.</small></label>
  </FormSheet>;
}

/* Turma aberta -------------------------------------------------------------- */

function ClassRoom({ id, signal, onBack, onChanged }: { id: number; signal: number; onBack: () => void; onChanged: () => void }) {
  const { data, error, load } = useBankData<Room>(`/turmas/${id}`, signal);
  const refresh = async () => { await load(); onChanged(); };
  return (
    <div className="bk-page fam">
      <button className="bk-auth-link is-back" type="button" onClick={onBack}>← Todas as turmas</button>
      <header className="bk-page-head"><h1>{data?.name ?? "Turma"}</h1><p>{data?.role === "TEACHER" ? "Painel de quem ensina." : data?.role === "STUDENT" ? "Sua carteira nesta turma." : ""}</p></header>
      {error && <p className="bk-error" role="alert">{error}</p>}
      {!data && !error && <BkLoading text="Abrindo a turma…" />}
      {data?.role === "WAITING" && <p className="bk-note">Você entra assim que quem cuida da sua conta autorizar.</p>}
      {data?.role === "TEACHER" && <TeacherRoom room={data} load={refresh} onBack={onBack} />}
      {data?.role === "STUDENT" && <StudentRoom room={data} load={refresh} onBack={onBack} />}
    </div>
  );
}

type TeacherDialog = "reward" | "charge" | "bill" | "item" | "issue" | "adjust" | "rate" | "month" | { item: Item } | null;

function TeacherRoom({ room, load, onBack }: { room: Teacher; load: () => Promise<void>; onBack: () => void }) {
  const { notice, done, act } = useActions(load);
  const [picked, setPicked] = useState<number[]>([]);
  const [dialog, setDialog] = useState<TeacherDialog>(null);
  const base = `/turmas/${room.id}`;
  const active = room.members.filter((member) => member.status === "ATIVO");
  const chosen = active.filter((member) => picked.includes(member.id));
  const toggle = (id: number) => setPicked((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const close = () => setDialog(null);
  const pending = room.orders.filter((order) => order.status === "PAGO");
  const end = async () => {
    if (!window.confirm(`Encerrar ${room.name}? Todas as carteiras da turma são fechadas e não dá para voltar.`)) return;
    try { await callBank(base, "DELETE", {}); onBack(); } catch (cause) { await done(cause instanceof Error ? cause.message : "Não foi possível encerrar."); }
  };
  return <>
    {notice && <p className="bk-note fam-notice" role="status">{notice}</p>}
    <section className="bk-panel">
      <div className="fam-class-head">
        <div><small className="bk-muted">Código para entrar</small><p className="fam-code">{room.code}</p></div>
        <div className="bk-stats">
          <article><span>No cofre</span><strong>{brl(room.treasury)}</strong></article>
          <article><span>Com os alunos</span><strong>{brl(room.inHands)}</strong></article>
          <article><span>Dinheiro criado</span><strong>{brl(room.issued)}</strong></article>
          <article><span>Mês da turma</span><strong>{room.months + 1}º</strong><small>Cofrinho: {room.rate.toLocaleString("pt-BR")}% ao mês</small></article>
        </div>
      </div>
      <div className="fam-actions">
        <button className="bk-mini-btn is-strong" onClick={() => setDialog("month")}>Passar 1 mês</button>
        <button className="bk-mini-btn" onClick={() => setDialog("issue")}>Criar dinheiro</button>
        <button className="bk-mini-btn" onClick={() => setDialog("rate")}>Mudar o juro</button>
        <button className="bk-mini-btn is-danger" onClick={() => { void end(); }}>Encerrar turma</button>
      </div>
    </section>

    {pending.length > 0 && <section className="bk-panel"><h2 className="bk-panel-title">Para entregar</h2>
      <ul className="bk-rows">{pending.map((order) => <li key={order.id}><div><strong>{order.student}: {order.title}</strong><small>Pagou {brl(order.price)}</small></div><span className="bk-row-actions"><button className="bk-mini-btn" onClick={() => act(`${base}/compras/${order.id}`, "PATCH", { action: "estornar" })}>Devolver dinheiro</button><button className="bk-mini-btn is-strong" onClick={() => act(`${base}/compras/${order.id}`, "PATCH", { action: "entregar" })}>Entreguei</button></span></li>)}</ul>
    </section>}

    <section className="bk-panel">
      <div className="fam-title"><h2 className="bk-panel-title">Alunos</h2>{active.length > 0 && <button className="bk-mini-btn" onClick={() => setPicked(picked.length === active.length ? [] : active.map((member) => member.id))}>{picked.length === active.length ? "Desmarcar todos" : "Marcar todos"}</button>}</div>
      {room.members.length ? <ul className="bk-rows fam-members">{room.members.map((member) => <li key={member.id}>
        {member.status === "ATIVO" ? <label><input type="checkbox" aria-label={member.nickname} checked={picked.includes(member.id)} onChange={() => toggle(member.id)} /><span><strong>{member.nickname}</strong><small>Guardado {brl(member.savings)}{member.bills ? ` · ${member.bills} ${member.bills === 1 ? "boleto aberto" : "boletos abertos"}` : ""}</small></span></label> : <div><strong>{member.nickname}</strong><small>Esperando o responsável autorizar</small></div>}
        {member.overdue > 0 && <b className="bk-pill is-bad">Deve {brl(member.overdue)}</b>}
        {member.status === "ATIVO" && <b>{brl(member.balance)}</b>}
        <button className="bk-mini-btn" aria-label={`Tirar ${member.nickname} da turma`} onClick={() => { if (window.confirm(`Tirar ${member.nickname} da turma? O saldo volta para o cofre.`)) void act(`${base}/alunos/${member.id}`, "DELETE", {}); }}>Tirar</button>
      </li>)}</ul> : <p className="bk-muted">Ninguém entrou ainda. Passe o código {room.code} para a turma.</p>}
      {active.length > 0 && <div className="fam-actions">
        <button className="bk-mini-btn is-strong" disabled={!chosen.length} onClick={() => setDialog("reward")}>Premiar</button>
        <button className="bk-mini-btn" disabled={!chosen.length} onClick={() => setDialog("charge")}>Cobrar combinado</button>
        <button className="bk-mini-btn" disabled={!chosen.length} onClick={() => setDialog("bill")}>Mandar boleto</button>
        <small className="bk-muted">{chosen.length ? `${chosen.length} ${chosen.length === 1 ? "marcado" : "marcados"}` : "Marque os alunos para agir"}</small>
      </div>}
    </section>

    <div className="fam-grid">
      <section className="bk-panel">
        <div className="fam-title"><h2 className="bk-panel-title">Lojinha</h2><span className="bk-row-actions">{room.items.some((item) => item.active) && <button className="bk-mini-btn" onClick={() => setDialog("adjust")}>Reajustar</button>}<button className="bk-mini-btn is-strong" onClick={() => setDialog("item")}>Novo item</button></span></div>
        {room.items.length ? <ul className="bk-rows">{room.items.map((item) => <li key={item.id} className={item.active ? "" : "is-off"}><div><strong>{item.title}</strong><small>{LEVELS[item.level] ?? item.level}{item.perStudent ? ` · até ${item.perStudent} por aluno` : ""} · {item.bought} {item.bought === 1 ? "venda" : "vendas"}</small></div><b>{brl(item.price)}</b><span className="bk-row-actions"><button className="bk-mini-btn" onClick={() => setDialog({ item })}>Preço</button><button className="bk-mini-btn" onClick={() => act(`${base}/itens/${item.id}`, "PATCH", { active: !item.active })}>{item.active ? "Esconder" : "Mostrar"}</button></span></li>)}</ul>
          : <p className="bk-muted">Coloque itens como “uma dica na prova” ou “escolher o tema”.</p>}
      </section>
      <section className="bk-panel"><h2 className="bk-panel-title">Cofre da turma</h2>{room.openBills.count > 0 && <p className="bk-note">{room.openBills.count} {room.openBills.count === 1 ? "boleto aberto" : "boletos abertos"}, somando {brl(room.openBills.total)}.</p>}<Movements items={room.transactions} /></section>
    </div>

    {(dialog === "reward" || dialog === "charge") && <Pay kind={dialog} base={base} members={chosen} treasury={room.treasury} onClose={close} onDone={async (message) => { setPicked([]); await done(message); }} />}
    {dialog === "bill" && <ClassBill base={base} members={chosen} onClose={close} onDone={async (message) => { setPicked([]); await done(message); }} />}
    {dialog === "item" && <NewItem base={base} onClose={close} onDone={done} />}
    {dialog === "issue" && <OneValue title="Criar dinheiro" action="Criar" note="O dinheiro entra no cofre. Criar demais faz tudo perder valor: boa hora para falar de inflação." onClose={close} onSubmit={async (amount) => { await done((await callBank(`${base}/emitir`, "POST", { amount })).message ?? ""); }} />}
    {dialog && typeof dialog === "object" && <OneValue title={`Preço de “${dialog.item.title}”`} action="Mudar preço" start={asCents(dialog.item.price)} onClose={close} onSubmit={async (price) => { await done((await callBank(`${base}/itens/${dialog.item.id}`, "PATCH", { price })).message ?? ""); }} />}
    {dialog === "adjust" && <Slider title="Reajustar preços" action="Reajustar" note="Muda o preço de todos os itens à mostra." min={-50} max={100} step={5} start={10} onClose={close} onSubmit={async (percent) => { await done((await callBank(`${base}/reajustar`, "POST", { percent })).message ?? ""); }} />}
    {dialog === "rate" && <Slider title="Juro do cofrinho" action="Mudar o juro" note="Vale para todas as carteiras, de hoje em diante." min={0} max={20} step={0.5} start={room.rate} onClose={close} onSubmit={async (rate) => { await done((await callBank(`${base}/taxa`, "PATCH", { rate })).message ?? ""); }} />}
    {dialog === "month" && <FormSheet title="Passar 1 mês" action="Passar 1 mês" onClose={close} onSubmit={async () => { await done((await callBank(`${base}/avancar`, "POST", {})).message ?? ""); }}><p className="bk-lead">A turma avança 30 dias: os cofrinhos rendem e os boletos abertos podem vencer, com multa e juros. Não dá para voltar.</p></FormSheet>}
  </>;
}

function Pay({ kind, base, members, treasury, onClose, onDone }: SheetProps & { kind: "reward" | "charge"; base: string; members: Member[]; treasury: number }) {
  const [amount, setAmount] = useState(""); const [reason, setReason] = useState("");
  const reward = kind === "reward"; const total = readCents(amount) * members.length;
  const names = members.length > 4 ? `${members.length} alunos` : members.map((member) => member.nickname).join(", ");
  return <FormSheet title={reward ? "Premiar" : "Cobrar combinado"} action={reward ? "Premiar" : "Cobrar"} onClose={onClose} onSubmit={async () => { await onDone((await callBank(`${base}/${reward ? "premiar" : "cobrar"}`, "POST", { memberIds: members.map((member) => member.id), amount: readCents(amount), reason })).message ?? ""); }}>
    <p className="bk-lead">{names}</p>
    <MoneyField label="Valor para cada um" value={amount} onChange={setAmount} hint={reward ? `Total de ${brl(total)}. O cofre tem ${brl(treasury)}.` : "Quem não tiver saldo recebe um boleto para 7 dias. Ninguém fica negativo."} />
    <label>Motivo (o aluno vai ver)<input value={reason} maxLength={80} onChange={(event) => setReason(event.target.value)} placeholder={reward ? "Ajudou um colega" : "Atraso na entrega combinada"} required /></label>
  </FormSheet>;
}

function ClassBill({ base, members, onClose, onDone }: SheetProps & { base: string; members: Member[] }) {
  const [form, setForm] = useState({ description: "", amount: "", dueDate: dayFromNow(7) });
  return <FormSheet title="Mandar boleto" action={`Mandar para ${members.length} ${members.length === 1 ? "aluno" : "alunos"}`} onClose={onClose} onSubmit={async () => { await onDone((await callBank(`${base}/boletos`, "POST", { ...form, amount: readCents(form.amount), memberIds: members.map((member) => member.id) })).message ?? ""); }}>
    <label>Do que é<input value={form.description} maxLength={80} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Aluguel da carteira" required /></label>
    <MoneyField label="Valor" value={form.amount} onChange={(amount) => setForm({ ...form, amount })} hint="Depois do vencimento: 2% de multa e 1% de juros ao mês." />
    <label>Vencimento<input type="date" min={dayFromNow(0)} value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} required /></label>
  </FormSheet>;
}

function NewItem({ base, onClose, onDone }: SheetProps & { base: string }) {
  const [form, setForm] = useState({ title: "", price: "", level: "GERAL", perStudent: "" });
  return <FormSheet title="Novo item" action="Pôr na lojinha" onClose={onClose} onSubmit={async () => { await onDone((await callBank(`${base}/itens`, "POST", { ...form, price: readCents(form.price), perStudent: form.perStudent ? Number(form.perStudent) : null })).message ?? ""); }}>
    <div className="lab-chips">{["Uma dica na prova", "Eliminar uma alternativa", "Mais 10 minutos", "Escolher o tema"].map((title) => <button type="button" key={title} onClick={() => setForm({ ...form, title })}>{title}</button>)}</div>
    <label>Nome<input value={form.title} maxLength={80} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></label>
    <div className="fam-two"><MoneyField label="Preço" value={form.price} onChange={(price) => setForm({ ...form, price })} />
      <label>Dificuldade<select className="bk-select" value={form.level} onChange={(event) => setForm({ ...form, level: event.target.value })}>{Object.entries(LEVELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label></div>
    <label>Limite por aluno (opcional)<input value={form.perStudent} onChange={(event) => setForm({ ...form, perStudent: event.target.value.replace(/\D/g, "").slice(0, 2) })} inputMode="numeric" placeholder="Sem limite" /></label>
  </FormSheet>;
}

function OneValue({ title, action, note, start = "", onClose, onSubmit }: { title: string; action: string; note?: string; start?: string; onClose: () => void; onSubmit: (value: number) => Promise<void> }) {
  const [value, setValue] = useState(start);
  return <FormSheet title={title} action={action} onClose={onClose} onSubmit={() => onSubmit(readCents(value))}><MoneyField label="Valor" value={value} onChange={setValue} hint={note} /></FormSheet>;
}

function Slider({ title, action, note, min, max, step, start, onClose, onSubmit }: { title: string; action: string; note: string; min: number; max: number; step: number; start: number; onClose: () => void; onSubmit: (value: number) => Promise<void> }) {
  const [value, setValue] = useState(start);
  return <FormSheet title={title} action={action} onClose={onClose} onSubmit={() => onSubmit(value)}><label className="lab-range"><span>{note} <b>{value > 0 && min < 0 ? "+" : ""}{value.toLocaleString("pt-BR")}%</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => setValue(Number(event.target.value))} aria-label={title} /></label></FormSheet>;
}

function StudentRoom({ room, load, onBack }: { room: Student; load: () => Promise<void>; onBack: () => void }) {
  const { notice, done } = useActions(load);
  const [dialog, setDialog] = useState<"save" | "take" | { item: Item } | { bill: BillView } | null>(null);
  const base = `/turmas/${room.id}`;
  const close = () => setDialog(null);
  const open = room.bills.filter((bill) => bill.status === "ABERTO");
  const leave = async () => {
    if (!window.confirm(`Sair de ${room.name}? O que está na carteira volta para a turma.`)) return;
    try { await callBank(`${base}/sair`, "POST", {}); onBack(); } catch (cause) { await done(cause instanceof Error ? cause.message : "Não foi possível sair."); }
  };
  return <>
    {notice && <p className="bk-note fam-notice" role="status">{notice}</p>}
    {room.overdue > 0 && <p className="bk-error">Você tem {brl(room.overdue)} em boletos vencidos. A lojinha fica fechada até você pagar.</p>}
    <section className="bk-panel">
      <div className="fam-jars is-two">
        <article className="is-spend"><span>Carteira da turma</span><strong>{brl(room.balance)}</strong></article>
        <article className="is-save"><span>Cofrinho</span><strong>{brl(room.savings)}</strong><small>Rende {room.rate.toLocaleString("pt-BR")}% ao mês{room.totalYield > 0 ? ` · já rendeu ${brl(room.totalYield)}` : ""}</small>{room.accrued > 0 && room.nextPayout && <small>{brl(room.accrued)} entram em {shortDate(room.nextPayout)}</small>}</article>
      </div>
      <div className="fam-actions"><button className="bk-mini-btn is-strong" onClick={() => setDialog("save")}>Guardar</button><button className="bk-mini-btn" onClick={() => setDialog("take")}>Resgatar</button></div>
    </section>
    <div className="fam-grid">
      <section className="bk-panel"><h2 className="bk-panel-title">Lojinha</h2>
        {room.items.length ? <ul className="bk-rows">{room.items.map((item) => { const full = item.perStudent !== null && item.bought >= item.perStudent; return <li key={item.id}><div><strong>{item.title}</strong><small>{LEVELS[item.level] ?? item.level}{item.perStudent ? ` · ${item.bought} de ${item.perStudent}` : ""}</small></div><button className="bk-mini-btn is-strong" disabled={full || room.overdue > 0 || item.price > room.balance} onClick={() => setDialog({ item })}>{full ? "Limite" : brl(item.price)}</button></li>; })}</ul> : <p className="bk-muted">A lojinha está vazia.</p>}
      </section>
      <section className="bk-panel"><h2 className="bk-panel-title">Boletos</h2>
        {room.bills.length ? <ul className="bk-rows">{room.bills.map((bill) => <li key={bill.id}><div><strong>{bill.description}</strong><small>{brl(bill.total)}{lateNote(bill) ? ` · ${lateNote(bill)}` : ""}</small><span><BillStatus bill={bill} /></span></div>{bill.status === "ABERTO" && <button className="bk-mini-btn is-strong" onClick={() => setDialog({ bill })}>Pagar</button>}</li>)}</ul> : <p className="bk-muted">Nenhum boleto.</p>}
        {open.length > 1 && <small className="bk-muted">Pague primeiro o que vence antes.</small>}
      </section>
      <section className="bk-panel"><h2 className="bk-panel-title">Minhas compras</h2>
        {room.orders.length ? <ul className="bk-rows">{room.orders.map((order) => <li key={order.id}><div><strong>{order.title}</strong><small>{brl(order.price)}</small></div><b className={`bk-pill ${ORDER_STATUS[order.status][0]}`}>{order.status === "PAGO" ? "Peça a entrega" : ORDER_STATUS[order.status][1]}</b></li>)}</ul> : <p className="bk-muted">Nada comprado ainda.</p>}
      </section>
      <section className="bk-panel"><h2 className="bk-panel-title">Movimentações</h2><Movements items={room.transactions} /></section>
    </div>
    <button className="bk-mini-btn is-danger fam-fit" onClick={() => { void leave(); }}>Sair da turma</button>
    {(dialog === "save" || dialog === "take") && <OneValue title={dialog === "save" ? "Guardar no cofrinho" : "Resgatar do cofrinho"} action={dialog === "save" ? "Guardar" : "Resgatar"} note={dialog === "save" ? `Você tem ${brl(room.balance)} na carteira.` : `Você tem ${brl(room.savings)} guardados.`} onClose={close} onSubmit={async (amount) => { await done((await callBank(`${base}/guardar`, "POST", { amount, direction: dialog === "save" ? "guardar" : "resgatar" })).message ?? ""); }} />}
    {dialog && typeof dialog === "object" && "item" in dialog && <FormSheet title={dialog.item.title} action={`Comprar por ${brl(dialog.item.price)}`} onClose={close} onSubmit={async () => { await done((await callBank(`${base}/comprar`, "POST", { itemId: dialog.item.id, expectedPrice: dialog.item.price })).message ?? ""); }}><p className="bk-lead">Você tem {brl(room.balance)} e fica com {brl(room.balance - dialog.item.price)}. Vale a pena agora ou é melhor guardar?</p></FormSheet>}
    {dialog && typeof dialog === "object" && "bill" in dialog && <FormSheet title={dialog.bill.description} action={`Pagar ${brl(dialog.bill.total)}`} onClose={close} onSubmit={async () => { await done((await callBank(`${base}/pagar`, "POST", { code: dialog.bill.code, expectedAmount: dialog.bill.total })).message ?? "Boleto pago."); }}><p className="bk-lead">{lateNote(dialog.bill) || `Vence em ${shortDate(dialog.bill.dueDate)}.`} Você tem {brl(room.balance)}.</p></FormSheet>}
  </>;
}
