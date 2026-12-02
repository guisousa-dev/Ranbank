"use client";

// Boleto desenhado: código de barras de mentirinha, botão de copiar e linha do tempo.
import { useState } from "react";
import { BkSheet } from "./BkSheet";
import { BillStatus, brl, shortDate, type BillView } from "./moneyUi";

// Barras e espaços de cada número no padrão "2 de 5 intercalado" (o mesmo desenho dos boletos de papel).
const ITF = ["nnwwn", "wnnnw", "nwnnw", "wwnnn", "nnwnw", "wnwnn", "nwwnn", "nnnww", "wnnwn", "nwnwn"];

/** Código de barras desenhado a partir do código do boleto. Não lê em nenhum banco: o código começa com 000. */
export function Barcode({ code }: { code: string }) {
  const digits = (code.length % 2 ? `0${code}` : code).split("").map(Number);
  const runs: Array<[boolean, number]> = [[true, 1], [false, 1], [true, 1], [false, 1]];
  for (let index = 0; index < digits.length; index += 2) {
    const bars = ITF[digits[index]]; const spaces = ITF[digits[index + 1]];
    for (let part = 0; part < 5; part++) runs.push([true, bars[part] === "w" ? 3 : 1], [false, spaces[part] === "w" ? 3 : 1]);
  }
  runs.push([true, 3], [false, 1], [true, 1]);
  let x = 0;
  const rects = runs.map(([bar, width]) => { const start = x; x += width; return bar ? <rect key={start} x={start} width={width} height="1" /> : null; });
  return <svg className="bt-barcode" viewBox={`0 0 ${x} 1`} preserveAspectRatio="none" role="img" aria-label="Código de barras de simulação">{rects}</svg>;
}

/** 47 números em blocos, como na linha digitável de um boleto. */
const grouped = (code: string) => [code.slice(0, 10), code.slice(10, 21), code.slice(21, 32), code.slice(32, 33), code.slice(33)].filter(Boolean).join(" ");

const when = (iso?: string | null) => iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : "";

type Step = { title: string; detail: string; state: "done" | "now" | "next" | "bad" };

function timeline(bill: BillView): Step[] {
  const steps: Step[] = [{ title: "Emitido", detail: `${bill.issuer}${bill.createdAt ? ` · ${when(bill.createdAt)}` : ""}`, state: "done" }];
  const open = bill.status === "ABERTO";
  if (bill.payer) steps.push(bill.status === "RECUSADO"
    ? { title: "Recusado", detail: `${bill.payer} não reconheceu a cobrança`, state: "bad" }
    : bill.accepted ? { title: "Aceito", detail: `${bill.payer} reconheceu a cobrança`, state: "done" }
      : { title: "Esperando aceite", detail: "Enquanto não aceitar, não é dívida", state: open ? "now" : "next" });
  if (bill.status === "RECUSADO") return steps;
  if (bill.status === "CANCELADO") return [...steps, { title: "Cancelado", detail: "Quem emitiu apagou o boleto", state: "bad" }];
  const late = open && bill.lateDays > 0;
  steps.push({ title: late ? `Venceu há ${bill.lateDays} ${bill.lateDays === 1 ? "dia" : "dias"}` : "Vencimento", detail: late ? `Agora com multa e juros: ${brl(bill.total)}` : shortDate(bill.dueDate), state: late ? "bad" : bill.status === "PAGO" ? "done" : open && bill.accepted ? "now" : "next" });
  steps.push(bill.status === "PAGO"
    ? { title: "Pago", detail: `${brl(bill.total)}${bill.paidAt ? ` · ${when(bill.paidAt)}` : ""}`, state: "done" }
    : { title: "Pagamento", detail: "O valor cai na hora para quem emitiu", state: "next" });
  return steps;
}

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* sem permissão: tenta do jeito antigo */ }
  const area = document.createElement("textarea");
  area.value = text; area.setAttribute("readonly", ""); area.style.position = "fixed"; area.style.opacity = "0";
  document.body.appendChild(area); area.select();
  const ok = document.execCommand("copy"); area.remove();
  return ok;
}

export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState<"" | "ok" | "fail">("");
  return <button type="button" className="bk-btn bk-btn-ghost bt-copy" onClick={async () => { setCopied(await copyText(code) ? "ok" : "fail"); window.setTimeout(() => setCopied(""), 2500); }}>
    {copied === "ok" ? "Código copiado ✓" : copied === "fail" ? "Não deu: selecione o número" : "Copiar código"}
  </button>;
}

/** O boleto inteiro: desenho, código, cópia e linha do tempo. */
export function BillTicket({ bill }: { bill: BillView }) {
  return <div className="bt">
    <article className="bt-paper" aria-label={`Boleto ${bill.description}`}>
      <header className="bt-head"><strong>RanBank</strong><span className="bt-bank">000-0</span><span className="bt-stamp">Fictício</span></header>
      <dl className="bt-grid">
        <div className="bt-wide"><dt>Beneficiário</dt><dd>{bill.issuer}</dd></div>
        <div><dt>Vencimento</dt><dd>{shortDate(bill.dueDate)}</dd></div>
        <div className="bt-wide"><dt>Descrição</dt><dd>{bill.description}</dd></div>
        <div><dt>Valor</dt><dd className="bt-amount">{brl(bill.total)}</dd></div>
        {bill.payer && <div className="bt-wide"><dt>Pagador</dt><dd>{bill.payer}</dd></div>}
        <div><dt>Situação</dt><dd><BillStatus bill={bill} /></dd></div>
      </dl>
      <Barcode code={bill.code} />
      <p className="bt-line">{grouped(bill.code)}</p>
      <p className="bt-note">Boleto de simulação. Só funciona dentro do RanBank e não vale em nenhum banco de verdade.</p>
    </article>
    <CopyCode code={bill.code} />
    <ol className="bt-timeline" aria-label="Linha do tempo do boleto">
      {timeline(bill).map((step) => <li key={step.title} className={`is-${step.state}`}><i aria-hidden="true" /><div><strong>{step.title}</strong><small>{step.detail}</small></div></li>)}
    </ol>
  </div>;
}

/** Janela com o boleto. `onPay` aparece só para quem pode pagar. */
export function BillSheet({ bill, onClose, onPay }: { bill: BillView; onClose: () => void; onPay?: () => void }) {
  return <BkSheet title={bill.description} label="Boleto de simulação" onClose={onClose}>
    <BillTicket bill={bill} />
    {onPay && bill.status === "ABERTO" && <button type="button" className="bk-btn bk-btn-primary bt-pay" onClick={onPay}>Pagar {brl(bill.total)}</button>}
  </BkSheet>;
}
