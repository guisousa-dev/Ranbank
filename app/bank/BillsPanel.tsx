"use client";

// Boletos que só existem dentro do RanBank: pagar, consultar pelo código e emitir.
import { useState, type FormEvent } from "react";
import { BkLoading } from "./BkSheet";
import { BillStatus, FormSheet, MoneyField, PinField, brl, callBank, dayFromNow, lateNote, readCents, shortDate, useBankData, type BillView } from "./moneyUi";

type Bills = { toPay: BillView[]; issued: BillView[]; overdue: number; canIssue: boolean };
type Receipt = { transactionId: number; operation: string; recipient: string; amount: number; detail: string; timestamp: string; authentication: string };
type Paid = Partial<Receipt> & { pendingApproval?: boolean; message?: string };

export default function BillsPanel({ onPaid }: { onPaid: (receipt: Receipt | null, message: string) => void }) {
  const { data, error, load } = useBankData<Bills>("/banking/bills");
  const [code, setCode] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [paying, setPaying] = useState<BillView | null>(null);
  const [pin, setPin] = useState("");
  const [issuing, setIssuing] = useState(false);
  const [notice, setNotice] = useState("");

  const lookup = async (event: FormEvent) => {
    event.preventDefault(); setLookupError("");
    try {
      const bill = await callBank<BillView>(`/banking/bills/code/${code}`);
      if (bill.status !== "ABERTO") throw new Error(bill.status === "PAGO" ? "Este boleto já foi pago." : bill.status === "RECUSADO" ? "Este boleto foi recusado." : "Este boleto foi cancelado.");
      setPin(""); setPaying(bill);
    } catch (cause) { setLookupError(cause instanceof Error ? cause.message : "Não foi possível consultar."); }
  };
  const pay = async () => {
    if (!paying) return;
    const result = await callBank<Paid>("/banking/bills", "POST", { barcode: paying.code, expectedAmount: paying.total, transactionPin: pin });
    setCode(""); setPin("");
    await load();
    if (result.pendingApproval) { setNotice(result.message ?? "Pedido enviado."); onPaid(null, result.message ?? "Pedido enviado."); }
    else onPaid(result as Receipt, "Boleto pago. O valor caiu na conta de quem emitiu.");
  };
  const act = async (path: string, method: string, message: string) => {
    try { setNotice((await callBank(path, method, {})).message ?? message); await load(); }
    catch (cause) { setNotice(cause instanceof Error ? cause.message : "Não foi possível concluir agora."); }
  };

  const asked = data?.toPay.filter((bill) => bill.status === "ABERTO" && !bill.accepted) ?? [];
  const mine = data?.toPay.filter((bill) => bill.status !== "ABERTO" || bill.accepted) ?? [];

  return <div className="fam bills">
    {error && <p className="bk-error" role="alert">{error}</p>}
    {notice && <p className="bk-note fam-notice" role="status">{notice}</p>}
    {!data && !error && <BkLoading text="Buscando boletos…" />}
    {data && <>
      {data.overdue > 0 && <p className="bk-error">Você tem {brl(data.overdue)} em boletos vencidos. Enquanto não pagar, o limite do cartão não aumenta.</p>}
      {asked.length > 0 && <section className="bk-panel">
        <h2 className="bk-panel-title">Você reconhece esta cobrança?</h2>
        <p className="bk-muted">Enquanto você não aceitar, não é dívida: não tem multa nem mexe no seu limite.</p>
        <ul className="bk-rows">{asked.map((bill) => <li key={bill.id}><div><strong>{bill.description}</strong><small>{bill.issuer} · {brl(bill.total)} · vence {shortDate(bill.dueDate)}</small></div>
          <span className="bk-row-actions"><button className="bk-mini-btn" onClick={() => act(`/banking/bills/${bill.id}/refuse`, "PATCH", "Boleto recusado.")}>Recusar</button>
            {bill.dueDate < dayFromNow(0) ? <button className="bk-mini-btn is-strong" onClick={() => { setPin(""); setPaying(bill); }}>Pagar</button> : <button className="bk-mini-btn is-strong" onClick={() => act(`/banking/bills/${bill.id}/accept`, "PATCH", "Boleto aceito.")}>Aceitar</button>}</span></li>)}</ul>
      </section>}
      <div className="fam-grid">
        <section className="bk-panel">
          <div className="fam-title"><h2 className="bk-panel-title">Para pagar</h2>{data.canIssue && <button className="bk-mini-btn" onClick={() => act("/banking/bills/example", "POST", "Conta de exemplo criada.")}>Criar conta de exemplo</button>}</div>
          {mine.length ? <ul className="bk-rows">{mine.map((bill) => <li key={bill.id}><div><strong>{bill.description}</strong><small>{bill.issuer} · {brl(bill.total)}{lateNote(bill) ? ` · ${lateNote(bill)}` : ""}</small><span><BillStatus bill={bill} /></span></div>{bill.status === "ABERTO" && <button className="bk-mini-btn is-strong" onClick={() => { setPin(""); setPaying(bill); }}>Pagar</button>}</li>)}</ul> : <p className="bk-muted">Nenhum boleto no seu nome.</p>}
          <form className="bk-form fam-lookup" onSubmit={lookup}>
            <label>Pagar pelo código<input value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 47))} inputMode="numeric" placeholder="47 números, começa com 000" required /><small>Só funciona com boletos criados no RanBank.</small></label>
            {lookupError && <p className="bk-error" role="alert">{lookupError}</p>}
            <button className="bk-btn bk-btn-ghost" disabled={code.length !== 47}>Consultar</button>
          </form>
        </section>
        {data.canIssue && <section className="bk-panel">
          <div className="fam-title"><h2 className="bk-panel-title">Emitidos por você</h2><button className="bk-mini-btn is-strong" onClick={() => setIssuing(true)}>Emitir boleto</button></div>
          {data.issued.length ? <ul className="bk-rows">{data.issued.map((bill) => <li key={bill.id}><div><strong>{bill.description}</strong><small>{brl(bill.total)} · {bill.payer ?? "Quem tiver o código"}</small><code className="bill-code">{bill.code}</code><span><BillStatus bill={bill} /></span></div>{bill.status !== "PAGO" && <button className="bk-mini-btn" onClick={() => { if (window.confirm(`Apagar "${bill.description}"?${bill.status === "ABERTO" ? " Quem ia pagar não vai mais conseguir." : ""}`)) void act(`/banking/bills/${bill.id}`, "DELETE", "Boleto apagado."); }}>Apagar</button>}</li>)}</ul> : <p className="bk-muted">Emita um boleto e o valor cai na sua conta quando alguém pagar.</p>}
        </section>}
      </div>
    </>}
    {paying && <FormSheet title={paying.description} label="Boleto de simulação" action={`Pagar ${brl(paying.total)}`} onClose={() => setPaying(null)} onSubmit={pay}>
      <dl className="bk-details"><div><dt>Quem recebe</dt><dd>{paying.issuer}</dd></div><div><dt>Vencimento</dt><dd>{shortDate(paying.dueDate)}</dd></div>{paying.lateDays > 0 && <><div><dt>Valor original</dt><dd>{brl(paying.amount)}</dd></div><div><dt>Multa e juros</dt><dd>{brl(paying.total - paying.amount)}</dd></div></>}</dl>
      <PinField value={pin} onChange={setPin} />
    </FormSheet>}
    {issuing && <IssueBill onClose={() => setIssuing(false)} onDone={async () => { setNotice("Boleto emitido."); await load(); }} />}
  </div>;
}

function IssueBill({ onClose, onDone }: { onClose: () => void; onDone: () => Promise<void> }) {
  const [form, setForm] = useState({ description: "", amount: "", dueDate: dayFromNow(5), pixKey: "" });
  return <FormSheet title="Emitir boleto" label="Só vale no RanBank" action="Emitir" onClose={onClose} onSubmit={async () => { await callBank("/banking/bills/issue", "POST", { ...form, amount: readCents(form.amount) }); await onDone(); }}>
    <label>Do que é<input value={form.description} maxLength={80} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Aula de violão" required /></label>
    <MoneyField label="Valor" value={form.amount} onChange={(amount) => setForm({ ...form, amount })} hint="Depois do vencimento: 2% de multa e 1% de juros ao mês." />
    <label>Vencimento<input type="date" min={dayFromNow(0)} value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} required /></label>
    <label>Chave Pix de quem vai pagar (opcional)<input value={form.pixKey} onChange={(event) => setForm({ ...form, pixKey: event.target.value })} placeholder="Deixe vazio para mandar só o código" /><small>A pessoa precisa aceitar antes de o boleto valer como dívida.</small></label>
  </FormSheet>;
}
