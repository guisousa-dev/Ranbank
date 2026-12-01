"use client";

// Família: o responsável abre e cuida da conta da criança; a criança pede, guarda, cumpre tarefas e doa.
import { useState } from "react";
import { BkLoading, BkSheet } from "./BkSheet";
import { AVATAR_NAMES, Avatar, BillStatus, FormSheet, MoneyField, Movements, PinField, asCents, brl, callBank, dayFromNow, lateNote, readCents, shortDate, useBankData, type BillView, type Movement } from "./moneyUi";

type Task = { id: number; childId: number; title: string; reward: number; status: "ABERTA" | "FEITA" | "PAGA" };
type Ask = { id: number; childId: number; type: "PIX" | "BOLETO" | "COMPRA" | "EXTRA"; amount: number; description: string; status: string; reply: string | null };
type Mode = "PEDE" | "LIMITE" | "LIVRE";
type Child = {
  id: number; nickname: string; avatar: string; guardian: string; accountNumber: string; pixKey: string | null;
  balance: number; savings: number; donate: number; mode: Mode; perOp: number; weekly: number; spentWeek: number; paused: boolean;
  savePct: number; donatePct: number; goal: { name: string; target: number } | null;
  allowance: { amount: number; freq: "SEMANAL" | "MENSAL"; next: string } | null;
  interest: { rate: number; bonus: number; accrued: number; total: number; next: string | null };
  overdue: number; tasks: Task[]; requests: Ask[]; bills: BillView[]; transactions: Movement[];
};
type Family = { role: "CHILD"; me: Child } | { role: "GUARDIAN"; maxChildren: number; children: Child[] };

const MODES: Array<{ id: Mode; title: string; text: string }> = [
  { id: "PEDE", title: "Vê e pede", text: "Todo gasto precisa da sua aprovação. Bom para 6 a 9 anos." },
  { id: "LIMITE", title: "Gasta com limite", text: "Gasta sozinha até um limite. Acima dele, pede. Bom para 10 a 12 anos." },
  { id: "LIVRE", title: "Autonomia", text: "Usa a conta quase toda, e você acompanha o extrato. Bom para 13 a 17 anos." },
];
const modeTitle = (mode: Mode) => MODES.find((item) => item.id === mode)?.title ?? mode;
const ASK_STATUS: Record<string, [string, string]> = { PENDENTE: ["is-warn", "Esperando"], APROVADO: ["is-ok", "Aprovado"], RECUSADO: ["is-bad", "Recusado"], CANCELADO: ["", "Cancelado"] };
const ASK_KIND: Record<Ask["type"], string> = { PIX: "Pix", BOLETO: "Boleto", COMPRA: "Compra", EXTRA: "Dinheiro extra" };

type Dialog = { kind: "open" | "send" | "bill" | "allowance" | "rules" | "pins" | "task" | "close" | "month"; child?: Child } | { kind: "approve"; ask: Ask; child: Child } | { kind: "refuse"; ask: Ask; child: Child } | { kind: "pay"; task: Task; child: Child } | null;

export default function FamilyPage({ signal, onChanged, onSavings, onBills }: { signal: number; onChanged: () => void; onSavings: () => void; onBills: () => void }) {
  const { data, error, load } = useBankData<Family>("/familia", signal);
  const refresh = async () => { await load(); onChanged(); };
  return (
    <div className="bk-page fam">
      <header className="bk-page-head">
        <h1>{data?.role === "CHILD" ? "Meu dinheiro" : "Família"}</h1>
        <p>{data?.role === "CHILD" ? `Quem cuida da sua conta: ${data.me.guardian}.` : "Abra a conta de uma criança e ensine a cuidar do dinheiro, um passo de cada vez."}</p>
      </header>
      {error && <p className="bk-error" role="alert">{error}</p>}
      {!data && !error && <BkLoading text="Abrindo a família…" />}
      {data?.role === "CHILD" && <ChildHome me={data.me} onDone={refresh} onSavings={onSavings} onBills={onBills} />}
      {data?.role === "GUARDIAN" && <GuardianHome family={data} onDone={refresh} />}
    </div>
  );
}

/* Responsável --------------------------------------------------------------- */

function GuardianHome({ family, onDone }: { family: Extract<Family, { role: "GUARDIAN" }>; onDone: () => Promise<void> }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState("");
  const [opened, setOpened] = useState<Opened | null>(null);
  const child = family.children.find((item) => item.id === selected) ?? family.children[0];
  const waiting = family.children.flatMap((item) => [
    ...item.requests.filter((ask) => ask.status === "PENDENTE").map((ask) => ({ child: item, ask, task: null })),
    ...item.tasks.filter((task) => task.status === "FEITA").map((task) => ({ child: item, ask: null, task })),
  ]);
  const done = async (message: string) => { setNotice(message); await onDone(); };
  const act = async (path: string, body: unknown) => {
    try { await done((await callBank(path, "PATCH", body)).message ?? "Feito."); }
    catch (cause) { setNotice(cause instanceof Error ? cause.message : "Não foi possível concluir agora."); }
  };

  const onOpened = async (account: Opened) => { setOpened(account); await onDone(); };
  const openedSheet = opened && <BkSheet title="Conta aberta" onClose={() => setOpened(null)}>
    <p className="bk-lead">Para entrar, {opened.nickname} usa o número da conta e a senha de entrar.</p>
    <p className="fam-code">{opened.accountNumber}</p>
    <button className="bk-btn bk-btn-primary" onClick={() => setOpened(null)}>Entendi</button>
  </BkSheet>;

  if (!child) return <>
    <section className="bk-panel fam-empty">
      <div className="fam-row-avatars" aria-hidden="true"><Avatar name="coruja" /><Avatar name="raposa" /><Avatar name="panda" /></div>
      <h2 className="bk-panel-title">Abra a primeira conta</h2>
      <ul className="bk-checks">
        <li><span aria-hidden="true">✓</span><div><strong>Sem dados da criança</strong><small>Só um apelido e um desenho. Nada de CPF, e-mail, telefone ou foto.</small></div></li>
        <li><span aria-hidden="true">✓</span><div><strong>Você decide a autonomia</strong><small>De “pede tudo” até “usa quase tudo”, conforme a idade.</small></div></li>
        <li><span aria-hidden="true">✓</span><div><strong>O dinheiro sai da sua conta</strong><small>Você transfere para a criança, como num banco. Só que tudo é fictício.</small></div></li>
      </ul>
      <button className="bk-btn bk-btn-primary fam-fit" onClick={() => setDialog({ kind: "open" })}>Abrir conta de criança</button>
    </section>
    {notice && <p className="bk-success" role="status">{notice}</p>}
    {dialog?.kind === "open" && <OpenChild onClose={() => setDialog(null)} onOpened={onOpened} />}
    {openedSheet}
  </>;

  return <>
    {notice && <p className="bk-note fam-notice" role="status">{notice}</p>}
    {waiting.length > 0 && <section className="bk-panel" aria-labelledby="fam-waiting">
      <h2 className="bk-panel-title" id="fam-waiting">Esperando você</h2>
      <ul className="bk-rows">{waiting.map(({ child: owner, ask, task }) => ask ? (
        <li key={`a${ask.id}`}><Avatar name={owner.avatar} size={44} /><div><strong>{owner.nickname}: {ask.description}</strong><small>{ASK_KIND[ask.type]} · {brl(ask.amount)} · tem {brl(owner.balance)}</small></div>
          <span className="bk-row-actions"><button className="bk-mini-btn" onClick={() => setDialog({ kind: "refuse", ask, child: owner })}>Recusar</button><button className="bk-mini-btn is-strong" onClick={() => setDialog({ kind: "approve", ask, child: owner })}>Aprovar</button></span></li>
      ) : task && (
        <li key={`t${task.id}`}><Avatar name={owner.avatar} size={44} /><div><strong>{owner.nickname} fez: {task.title}</strong><small>Recompensa de {brl(task.reward)}</small></div>
          <span className="bk-row-actions"><button className="bk-mini-btn" onClick={() => act(`/familia/tarefas/${task.id}`, { action: "devolver" })}>Devolver</button><button className="bk-mini-btn is-strong" onClick={() => setDialog({ kind: "pay", task, child: owner })}>Pagar</button></span></li>
      ))}</ul>
    </section>}

    <div className="fam-kids" role="group" aria-label="Contas da família">
      {family.children.map((item) => <button key={item.id} className={item.id === child.id ? "is-active" : ""} aria-pressed={item.id === child.id} onClick={() => setSelected(item.id)}>
        <Avatar name={item.avatar} size={48} /><span><strong>{item.nickname}</strong><small>{item.paused ? "Pausada" : brl(item.balance)}</small></span>
      </button>)}
      {family.children.length < family.maxChildren && <button className="is-new" onClick={() => setDialog({ kind: "open" })}><i aria-hidden="true">+</i><span><strong>Nova conta</strong></span></button>}
    </div>

    <section className="bk-panel">
      <div className="fam-title"><h2 className="bk-panel-title">{child.nickname}</h2><b className={`bk-pill ${child.paused ? "is-bad" : "is-ok"}`}>{child.paused ? "Conta pausada" : modeTitle(child.mode)}</b></div>
      <Jars child={child} />
      <div className="fam-actions">
        <button className="bk-mini-btn is-strong" onClick={() => setDialog({ kind: "send", child })}>Transferir</button>
        <button className="bk-mini-btn" onClick={() => setDialog({ kind: "allowance", child })}>Mesada</button>
        <button className="bk-mini-btn" onClick={() => setDialog({ kind: "task", child })}>Nova tarefa</button>
        <button className="bk-mini-btn" onClick={() => setDialog({ kind: "bill", child })}>Mandar boleto</button>
        <button className="bk-mini-btn" onClick={() => setDialog({ kind: "rules", child })}>Regras e limites</button>
        <button className="bk-mini-btn" onClick={() => act(`/familia/filhos/${child.id}`, { paused: !child.paused })}>{child.paused ? "Liberar conta" : "Pausar conta"}</button>
      </div>
    </section>

    <div className="fam-grid">
      <section className="bk-panel">
        <h2 className="bk-panel-title">Combinados</h2>
        <dl className="bk-details">
          <div><dt>Mesada</dt><dd>{child.allowance ? `${brl(child.allowance.amount)} por ${child.allowance.freq === "SEMANAL" ? "semana" : "mês"}` : "Sem mesada"}</dd></div>
          {child.allowance && <div><dt>Próxima</dt><dd>{shortDate(child.allowance.next)}</dd></div>}
          <div><dt>Da mesada</dt><dd>{100 - child.savePct - child.donatePct}% gastar · {child.savePct}% guardar · {child.donatePct}% doar</dd></div>
          {child.mode === "LIMITE" && <div><dt>Limites</dt><dd>{brl(child.perOp)} por compra · {brl(child.spentWeek)} de {brl(child.weekly)} na semana</dd></div>}
          <div><dt>Cofrinho rende</dt><dd>{child.interest.rate.toLocaleString("pt-BR")}% ao mês{child.interest.bonus > 0 ? ` + ${child.interest.bonus.toLocaleString("pt-BR")}% seu` : ""}</dd></div>
          <div><dt>Conta para entrar</dt><dd>{child.accountNumber}</dd></div>
        </dl>
        <div className="fam-actions">
          <button className="bk-mini-btn" onClick={() => setDialog({ kind: "month", child })}>Passar 1 mês</button>
          <button className="bk-mini-btn" onClick={() => setDialog({ kind: "pins", child })}>Trocar senhas</button>
          <button className="bk-mini-btn is-danger" onClick={() => setDialog({ kind: "close", child })}>Encerrar conta</button>
        </div>
      </section>
      <section className="bk-panel">
        <h2 className="bk-panel-title">Tarefas</h2>
        {child.tasks.length ? <ul className="bk-rows">{child.tasks.slice(0, 8).map((task) => <li key={task.id}><div><strong>{task.title}</strong><small>{brl(task.reward)}</small></div>
          {task.status === "ABERTA" ? <button className="bk-mini-btn" onClick={() => act(`/familia/tarefas/${task.id}`, { action: "cancelar" })}>Cancelar</button> : <b className={`bk-pill ${task.status === "PAGA" ? "is-ok" : "is-warn"}`}>{task.status === "PAGA" ? "Paga" : "Para conferir"}</b>}</li>)}</ul>
          : <p className="bk-muted">Nenhuma tarefa. Crie uma com recompensa.</p>}
      </section>
      <section className="bk-panel">
        <h2 className="bk-panel-title">Movimentações</h2>
        <Movements items={child.transactions} />
      </section>
      <section className="bk-panel">
        <h2 className="bk-panel-title">Boletos</h2>
        {child.bills.length ? <ul className="bk-rows">{child.bills.map((bill) => <li key={bill.id}><div><strong>{bill.description}</strong><small>{brl(bill.total)}{lateNote(bill) ? ` · ${lateNote(bill)}` : ""}</small></div><BillStatus bill={bill} /></li>)}</ul> : <p className="bk-muted">Nenhum boleto.</p>}
      </section>
    </div>

    {dialog?.kind === "open" && <OpenChild onClose={() => setDialog(null)} onOpened={onOpened} />}
    {openedSheet}
    {dialog?.kind === "send" && dialog.child && <SendMoney child={dialog.child} onClose={() => setDialog(null)} onDone={done} />}
    {dialog?.kind === "bill" && dialog.child && <SendBill child={dialog.child} onClose={() => setDialog(null)} onDone={done} />}
    {dialog?.kind === "allowance" && dialog.child && <Allowance child={dialog.child} onClose={() => setDialog(null)} onDone={done} />}
    {dialog?.kind === "rules" && dialog.child && <Rules child={dialog.child} onClose={() => setDialog(null)} onDone={done} />}
    {dialog?.kind === "pins" && dialog.child && <Pins child={dialog.child} onClose={() => setDialog(null)} onDone={done} />}
    {dialog?.kind === "task" && dialog.child && <NewTask child={dialog.child} onClose={() => setDialog(null)} onDone={done} />}
    {dialog?.kind === "close" && dialog.child && <PinConfirm title={`Encerrar a conta de ${dialog.child.nickname}`} action="Encerrar conta" text="O saldo, o cofrinho e o pote de doação voltam para você. O apelido é apagado e a conta não volta." onClose={() => setDialog(null)} onSubmit={async (pin) => { const id = dialog.child?.id; await done((await callBank(`/familia/filhos/${id}`, "DELETE", { transactionPin: pin })).message ?? ""); }} />}
    {dialog?.kind === "month" && dialog.child && <FormSheet title="Passar 1 mês" action="Passar 1 mês" onClose={() => setDialog(null)} onSubmit={async () => { await done((await callBank(`/familia/filhos/${dialog.child?.id}/avancar`, "POST", {})).message ?? ""); }}><p className="bk-lead">A conta de {dialog.child.nickname} avança 30 dias: o cofrinho rende, a mesada cai e os boletos podem vencer. Não dá para voltar.</p></FormSheet>}
    {dialog?.kind === "approve" && <Approve ask={dialog.ask} child={dialog.child} onClose={() => setDialog(null)} onDone={done} />}
    {dialog?.kind === "refuse" && <Refuse ask={dialog.ask} onClose={() => setDialog(null)} onDone={done} />}
    {dialog?.kind === "pay" && <PinConfirm title="Pagar recompensa" action={`Pagar ${brl(dialog.task.reward)}`} text={`${dialog.child.nickname} fez “${dialog.task.title}”.`} onClose={() => setDialog(null)} onSubmit={async (pin) => { await done((await callBank(`/familia/tarefas/${dialog.task.id}`, "PATCH", { action: "pagar", transactionPin: pin })).message ?? ""); }} />}
  </>;
}

/** Os três potes: gastar, guardar e doar. */
function Jars({ child }: { child: Child }) {
  const progress = child.goal ? Math.min(100, (child.savings / child.goal.target) * 100) : 0;
  return <div className="fam-jars">
    <article className="is-spend"><span>Gastar</span><strong>{brl(child.balance)}</strong></article>
    <article className="is-save"><span>Guardar</span><strong>{brl(child.savings)}</strong>
      {child.goal && <><small>{child.goal.name}: {Math.floor(progress)}% de {brl(child.goal.target)}</small><i className="bk-meter-line" aria-hidden="true"><i style={{ width: `${progress}%` }} /></i></>}
      {child.interest.total > 0 && <small>Já rendeu {brl(child.interest.total)}</small>}
    </article>
    <article className="is-give"><span>Doar</span><strong>{brl(child.donate)}</strong></article>
  </div>;
}

type SheetProps = { child: Child; onClose: () => void; onDone: (message: string) => Promise<void> };

function PinConfirm({ title, text, action, onClose, onSubmit }: { title: string; text: string; action: string; onClose: () => void; onSubmit: (pin: string) => Promise<void> }) {
  const [pin, setPin] = useState("");
  return <FormSheet title={title} action={action} onClose={onClose} onSubmit={() => onSubmit(pin)}><p className="bk-lead">{text}</p><PinField value={pin} onChange={setPin} /></FormSheet>;
}

type Opened = { nickname: string; accountNumber: string };

function OpenChild({ onClose, onOpened }: { onClose: () => void; onOpened: (child: Opened) => Promise<void> }) {
  const [form, setForm] = useState({ nickname: "", avatar: "coruja", mode: "PEDE" as Mode, accessPin: "", childPin: "", transactionPin: "", consent: false });
  return <FormSheet title="Conta de criança" label="Dinheiro fictício" action="Abrir conta" onClose={onClose} onSubmit={async () => { await onOpened(await callBank<Opened>("/familia/filhos", "POST", form)); }}>
    <label>Apelido<input value={form.nickname} maxLength={24} onChange={(event) => setForm({ ...form, nickname: event.target.value })} placeholder="Como chamar a criança" required /><small>Não use nome completo nem documento.</small></label>
    <fieldset className="fam-pick"><legend>Desenho</legend><div>{Object.keys(AVATAR_NAMES).map((name) => <label key={name} className={form.avatar === name ? "is-active" : ""}><input type="radio" name="avatar" checked={form.avatar === name} onChange={() => setForm({ ...form, avatar: name })} /><Avatar name={name} size={52} /><span>{AVATAR_NAMES[name]}</span></label>)}</div></fieldset>
    <ModePick value={form.mode} onChange={(mode) => setForm({ ...form, mode })} />
    <div className="fam-two">
      <PinField label="Senha de entrar (criança)" value={form.accessPin} onChange={(accessPin) => setForm({ ...form, accessPin })} />
      <PinField label="Senha de movimentar (criança)" value={form.childPin} onChange={(childPin) => setForm({ ...form, childPin })} />
    </div>
    <label className="fam-check"><input type="checkbox" checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} required /><span>Sou responsável por esta criança e autorizo a conta de faz de conta, só com apelido e desenho.</span></label>
    <PinField value={form.transactionPin} onChange={(transactionPin) => setForm({ ...form, transactionPin })} />
  </FormSheet>;
}

function ModePick({ value, onChange }: { value: Mode; onChange: (mode: Mode) => void }) {
  return <fieldset className="fam-modes"><legend>Autonomia</legend>{MODES.map((mode) => <label key={mode.id} className={value === mode.id ? "is-active" : ""}><input type="radio" name="mode" aria-label={mode.title} checked={value === mode.id} onChange={() => onChange(mode.id)} /><span><strong>{mode.title}</strong><small>{mode.text}</small></span></label>)}</fieldset>;
}

function SendMoney({ child, onClose, onDone }: SheetProps) {
  const [amount, setAmount] = useState(""); const [message, setMessage] = useState(""); const [pin, setPin] = useState("");
  return <FormSheet title={`Transferir para ${child.nickname}`} action="Transferir" onClose={onClose} onSubmit={async () => { await onDone((await callBank(`/familia/filhos/${child.id}/enviar`, "POST", { amount: readCents(amount), message, transactionPin: pin })).message ?? ""); }}>
    <MoneyField label="Valor" value={amount} onChange={setAmount} hint="Sai da sua conta e cai na hora na conta da criança." />
    <label>Recado (opcional)<input value={message} maxLength={60} onChange={(event) => setMessage(event.target.value)} placeholder="Parabéns pela semana!" /></label>
    <PinField value={pin} onChange={setPin} />
  </FormSheet>;
}

function SendBill({ child, onClose, onDone }: SheetProps) {
  const [form, setForm] = useState({ description: "", amount: "", dueDate: dayFromNow(7) });
  return <FormSheet title={`Boleto para ${child.nickname}`} action="Mandar boleto" onClose={onClose} onSubmit={async () => { await onDone((await callBank(`/familia/filhos/${child.id}/cobrar`, "POST", { ...form, amount: readCents(form.amount) })).message ?? ""); }}>
    <p className="bk-lead">Use para um combinado, como “parte da internet”. Se atrasar, entram 2% de multa e 1% de juros ao mês.</p>
    <label>Do que é<input value={form.description} maxLength={80} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></label>
    <MoneyField label="Valor" value={form.amount} onChange={(amount) => setForm({ ...form, amount })} />
    <label>Vencimento<input type="date" min={dayFromNow(0)} value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} required /></label>
  </FormSheet>;
}

function Allowance({ child, onClose, onDone }: SheetProps) {
  const [form, setForm] = useState({ amount: child.allowance ? asCents(child.allowance.amount) : "", freq: child.allowance?.freq ?? "SEMANAL", startNow: !child.allowance, transactionPin: "" });
  const cancel = async () => { await callBank(`/familia/filhos/${child.id}/mesada`, "POST", { amount: 0 }); await onDone("Mesada cancelada."); onClose(); };
  return <FormSheet title={`Mesada de ${child.nickname}`} action="Salvar mesada" onClose={onClose} onSubmit={async () => { await onDone((await callBank(`/familia/filhos/${child.id}/mesada`, "POST", { ...form, amount: readCents(form.amount) })).message ?? ""); }}>
    <MoneyField label="Valor" value={form.amount} onChange={(amount) => setForm({ ...form, amount })} hint="Sai da sua conta. Se faltar saldo, vocês dois recebem um aviso." />
    <label>De quanto em quanto tempo<select className="bk-select" value={form.freq} onChange={(event) => setForm({ ...form, freq: event.target.value as "SEMANAL" | "MENSAL" })}><option value="SEMANAL">Toda semana</option><option value="MENSAL">Todo mês</option></select></label>
    <label className="fam-check"><input type="checkbox" checked={form.startNow} onChange={(event) => setForm({ ...form, startNow: event.target.checked })} /><span>Mandar a primeira agora</span></label>
    <PinField value={form.transactionPin} onChange={(transactionPin) => setForm({ ...form, transactionPin })} />
    {child.allowance && <button type="button" className="bk-mini-btn is-danger fam-fit" onClick={() => { void cancel(); }}>Cancelar mesada</button>}
  </FormSheet>;
}

function Rules({ child, onClose, onDone }: SheetProps) {
  const [form, setForm] = useState({ mode: child.mode, perOp: asCents(child.perOp), weekly: asCents(child.weekly), savePct: child.savePct, donatePct: child.donatePct, bonusRate: child.interest.bonus });
  const spend = 100 - form.savePct - form.donatePct;
  return <FormSheet title={`Regras de ${child.nickname}`} action="Salvar regras" onClose={onClose} onSubmit={async () => { await onDone((await callBank(`/familia/filhos/${child.id}`, "PATCH", { ...form, perOp: readCents(form.perOp), weekly: readCents(form.weekly) })).message ?? ""); }}>
    <ModePick value={form.mode} onChange={(mode) => setForm({ ...form, mode })} />
    {form.mode === "LIMITE" && <div className="fam-two"><MoneyField label="Por compra" value={form.perOp} onChange={(perOp) => setForm({ ...form, perOp })} /><MoneyField label="Por semana" value={form.weekly} onChange={(weekly) => setForm({ ...form, weekly })} /></div>}
    <div className="fam-split">
      <strong>Como a mesada se divide</strong>
      <label className="lab-range"><span>Guardar <b>{form.savePct}%</b></span><input type="range" min={0} max={100 - form.donatePct} step={5} value={form.savePct} onChange={(event) => setForm({ ...form, savePct: Number(event.target.value) })} /></label>
      <label className="lab-range"><span>Doar <b>{form.donatePct}%</b></span><input type="range" min={0} max={100 - form.savePct} step={5} value={form.donatePct} onChange={(event) => setForm({ ...form, donatePct: Number(event.target.value) })} /></label>
      <small className="bk-muted">Sobra {spend}% para gastar.</small>
    </div>
    <label className="lab-range"><span>Seu bônus no cofrinho <b>{form.bonusRate.toLocaleString("pt-BR")}% ao mês</b></span><input type="range" min={0} max={5} step={0.5} value={form.bonusRate} onChange={(event) => setForm({ ...form, bonusRate: Number(event.target.value) })} /><small>A cada 30 dias, você paga esse tanto sobre o que estiver guardado.</small></label>
  </FormSheet>;
}

function Pins({ child, onClose, onDone }: SheetProps) {
  const [form, setForm] = useState({ accessPin: "", childPin: "", transactionPin: "" });
  return <FormSheet title={`Senhas de ${child.nickname}`} action="Trocar senhas" onClose={onClose} onSubmit={async () => { await onDone((await callBank(`/familia/filhos/${child.id}/senhas`, "POST", form)).message ?? ""); }}>
    <PinField label="Nova senha de entrar" value={form.accessPin} onChange={(accessPin) => setForm({ ...form, accessPin })} />
    <PinField label="Nova senha de movimentar" value={form.childPin} onChange={(childPin) => setForm({ ...form, childPin })} />
    <PinField value={form.transactionPin} onChange={(transactionPin) => setForm({ ...form, transactionPin })} />
  </FormSheet>;
}

function NewTask({ child, onClose, onDone }: SheetProps) {
  const [title, setTitle] = useState(""); const [reward, setReward] = useState("");
  return <FormSheet title={`Tarefa para ${child.nickname}`} action="Criar tarefa" onClose={onClose} onSubmit={async () => { await onDone((await callBank(`/familia/filhos/${child.id}/tarefas`, "POST", { title, reward: readCents(reward) })).message ?? ""); }}>
    <label>Tarefa<input value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} placeholder="Organizar a mochila" required /></label>
    <MoneyField label="Recompensa" value={reward} onChange={setReward} hint="Só sai da sua conta quando você conferir e pagar." />
  </FormSheet>;
}

function Approve({ ask, child, onClose, onDone }: { ask: Ask; child: Child; onClose: () => void; onDone: (message: string) => Promise<void> }) {
  const [reply, setReply] = useState(""); const [pin, setPin] = useState("");
  const extra = ask.type === "EXTRA";
  const after = child.balance - ask.amount;
  return <FormSheet title="Aprovar pedido" action={`Aprovar ${brl(ask.amount)}`} onClose={onClose} onSubmit={async () => { await onDone((await callBank(`/familia/pedidos/${ask.id}`, "PATCH", { action: "aprovar", reply, transactionPin: pin })).message ?? ""); }}>
    <p className="bk-lead"><strong>{ask.description}</strong></p>
    <p className="bk-note">{extra ? `Saem ${brl(ask.amount)} da sua conta para ${child.nickname}.` : after >= 0 ? `${child.nickname} tem ${brl(child.balance)} e fica com ${brl(after)}.${ask.type === "COMPRA" ? " O dinheiro vem para você, que faz a compra." : ""}` : `${child.nickname} só tem ${brl(child.balance)}. Faltam ${brl(-after)}.`}</p>
    <label>Recado (opcional)<input value={reply} maxLength={160} onChange={(event) => setReply(event.target.value)} /></label>
    {extra && <PinField value={pin} onChange={setPin} />}
  </FormSheet>;
}

function Refuse({ ask, onClose, onDone }: { ask: Ask; onClose: () => void; onDone: (message: string) => Promise<void> }) {
  const [reply, setReply] = useState("");
  return <FormSheet title="Recusar pedido" action="Recusar" onClose={onClose} onSubmit={async () => { await onDone((await callBank(`/familia/pedidos/${ask.id}`, "PATCH", { action: "recusar", reply })).message ?? ""); }}>
    <p className="bk-lead"><strong>{ask.description}</strong>, {brl(ask.amount)}</p>
    <label>Explique o motivo (opcional)<input value={reply} maxLength={160} onChange={(event) => setReply(event.target.value)} placeholder="Vamos juntar mais um pouco" /></label>
  </FormSheet>;
}

/* Criança ------------------------------------------------------------------- */

function ChildHome({ me, onDone, onSavings, onBills }: { me: Child; onDone: () => Promise<void>; onSavings: () => void; onBills: () => void }) {
  const [dialog, setDialog] = useState<"ask" | "goal" | "give" | null>(null);
  const [notice, setNotice] = useState("");
  const done = async (message: string) => { setNotice(message); await onDone(); };
  const act = async (path: string, body: unknown) => {
    try { await done((await callBank(path, "PATCH", body)).message ?? "Feito."); }
    catch (cause) { setNotice(cause instanceof Error ? cause.message : "Não foi possível concluir agora."); }
  };
  const open = me.bills.filter((bill) => bill.status === "ABERTO");
  return <>
    {notice && <p className="bk-note fam-notice" role="status">{notice}</p>}
    {me.paused && <p className="bk-error">Sua conta está pausada. Fale com {me.guardian}.</p>}
    <section className="bk-panel">
      <div className="fam-title"><span className="fam-hello"><Avatar name={me.avatar} size={64} /><h2 className="bk-panel-title">Oi, {me.nickname}!</h2></span><b className="bk-pill is-ok">{modeTitle(me.mode)}</b></div>
      <Jars child={me} />
      <div className="fam-actions">
        <button className="bk-mini-btn is-strong" onClick={() => setDialog("ask")}>Fazer um pedido</button>
        <button className="bk-mini-btn" onClick={onSavings}>Guardar dinheiro</button>
        <button className="bk-mini-btn" onClick={() => setDialog("goal")}>{me.goal ? "Mudar meta" : "Escolher uma meta"}</button>
        {me.donate > 0 && <button className="bk-mini-btn" onClick={() => setDialog("give")}>Doar</button>}
        {open.length > 0 && <button className="bk-mini-btn" onClick={onBills}>Pagar boletos ({open.length})</button>}
      </div>
    </section>
    <div className="fam-grid">
      <section className="bk-panel">
        <h2 className="bk-panel-title">Minhas tarefas</h2>
        {me.tasks.length ? <ul className="bk-rows">{me.tasks.map((task) => <li key={task.id}><div><strong>{task.title}</strong><small>Vale {brl(task.reward)}</small></div>
          {task.status === "ABERTA" ? <button className="bk-mini-btn is-strong" onClick={() => act(`/familia/tarefas/${task.id}`, { action: "feita" })}>Fiz!</button> : <b className={`bk-pill ${task.status === "PAGA" ? "is-ok" : "is-warn"}`}>{task.status === "PAGA" ? "Paga" : "Em conferência"}</b>}</li>)}</ul>
          : <p className="bk-muted">Nenhuma tarefa agora.</p>}
      </section>
      <section className="bk-panel">
        <h2 className="bk-panel-title">Meus pedidos</h2>
        {me.requests.length ? <ul className="bk-rows">{me.requests.map((ask) => <li key={ask.id}><div><strong>{ask.description}</strong><small>{ASK_KIND[ask.type]} · {brl(ask.amount)}{ask.reply ? ` · “${ask.reply}”` : ""}</small></div>
          {ask.status === "PENDENTE" ? <button className="bk-mini-btn" onClick={() => act(`/familia/pedidos/${ask.id}`, { action: "cancelar" })}>Cancelar</button> : <b className={`bk-pill ${ASK_STATUS[ask.status]?.[0] ?? ""}`}>{ASK_STATUS[ask.status]?.[1] ?? ask.status}</b>}</li>)}</ul>
          : <p className="bk-muted">Quer comprar algo ou precisa de um extra? Faça um pedido.</p>}
      </section>
      <section className="bk-panel">
        <h2 className="bk-panel-title">Como está a conta</h2>
        <dl className="bk-details">
          <div><dt>Mesada</dt><dd>{me.allowance ? `${brl(me.allowance.amount)}, próxima em ${shortDate(me.allowance.next)}` : "Sem mesada"}</dd></div>
          {me.mode === "LIMITE" && <div><dt>Nesta semana</dt><dd>{brl(me.spentWeek)} de {brl(me.weekly)}</dd></div>}
          {me.mode === "LIMITE" && <div><dt>Por compra</dt><dd>até {brl(me.perOp)}</dd></div>}
          <div><dt>Cofrinho rende</dt><dd>{me.interest.rate.toLocaleString("pt-BR")}% ao mês{me.interest.bonus > 0 ? `, mais ${me.interest.bonus.toLocaleString("pt-BR")}% de ${me.guardian}` : ""}</dd></div>
          {me.interest.accrued > 0 && <div><dt>Rendendo agora</dt><dd>{brl(me.interest.accrued)}{me.interest.next ? `, entra em ${shortDate(me.interest.next)}` : ""}</dd></div>}
        </dl>
      </section>
      <section className="bk-panel"><h2 className="bk-panel-title">Movimentações</h2><Movements items={me.transactions} /></section>
    </div>
    {dialog === "ask" && <AskSheet me={me} onClose={() => setDialog(null)} onDone={done} />}
    {dialog === "goal" && <GoalSheet me={me} onClose={() => setDialog(null)} onDone={done} />}
    {dialog === "give" && <GiveSheet me={me} onClose={() => setDialog(null)} onDone={done} />}
  </>;
}

type MeProps = { me: Child; onClose: () => void; onDone: (message: string) => Promise<void> };

function AskSheet({ me, onClose, onDone }: MeProps) {
  const [form, setForm] = useState({ type: "COMPRA", description: "", amount: "" });
  const value = readCents(form.amount);
  return <FormSheet title="Fazer um pedido" action="Pedir" onClose={onClose} onSubmit={async () => { await onDone((await callBank("/familia/pedidos", "POST", { ...form, amount: value })).message ?? ""); }}>
    <label>O que você quer<select className="bk-select" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}><option value="COMPRA">Comprar com o meu dinheiro</option><option value="EXTRA">Pedir um dinheiro extra</option></select></label>
    <label>Para quê<input value={form.description} maxLength={80} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Livro novo" required /></label>
    <MoneyField label="Quanto custa" value={form.amount} onChange={(amount) => setForm({ ...form, amount })} hint={form.type === "COMPRA" && value > me.balance ? `Você tem ${brl(me.balance)}. Faltam ${brl(value - me.balance)}.` : undefined} />
  </FormSheet>;
}

function GoalSheet({ me, onClose, onDone }: MeProps) {
  const [name, setName] = useState(me.goal?.name ?? ""); const [target, setTarget] = useState(me.goal ? asCents(me.goal.target) : "");
  return <FormSheet title="Minha meta" action="Salvar meta" onClose={onClose} onSubmit={async () => { await onDone((await callBank("/familia/meta", "PUT", { name, target: readCents(target) })).message ?? ""); }}>
    <label>O que você quer conquistar<input value={name} maxLength={40} onChange={(event) => setName(event.target.value)} placeholder="Bicicleta" required /></label>
    <MoneyField label="Quanto custa" value={target} onChange={setTarget} />
  </FormSheet>;
}

function GiveSheet({ me, onClose, onDone }: MeProps) {
  const [amount, setAmount] = useState(""); const [pin, setPin] = useState("");
  return <FormSheet title="Doar" action="Doar" onClose={onClose} onSubmit={async () => { await onDone((await callBank("/familia/doar", "POST", { amount: readCents(amount), transactionPin: pin })).message ?? ""); }}>
    <p className="bk-lead">Seu pote tem {brl(me.donate)}. A doação é de faz de conta e serve para aprender.</p>
    <MoneyField label="Valor" value={amount} onChange={setAmount} />
    <PinField value={pin} onChange={setPin} />
  </FormSheet>;
}
