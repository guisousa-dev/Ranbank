"use client";

// Peças usadas pelas telas de família, turma e boletos.
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { apiFetch } from "./api";
import { BkSheet } from "./BkSheet";
import { formatTransactionDate } from "./transactionFormatting";

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = (value: number) => currency.format(value);
/** "1234" vira "12,34": os números entram pela direita. */
export const maskCents = (value: string) => {
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
  return digits ? new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(digits) / 100) : "";
};
export const readCents = (value: string) => Number(value.replace(/\D/g, "") || "0") / 100;
export const asCents = (value: number) => maskCents(String(Math.round(value * 100)));
export const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
export const dayFromNow = (days: number) => {
  const date = new Date(Date.now() + days * 86_400_000);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export type Movement = { id: number; title: string; detail: string; amount: number; type: "credit" | "debit"; occurredAt: string };
export type BillView = { id: number; code: string; description: string; issuer: string; payer: string | null; amount: number; total: number; dueDate: string; lateDays: number; status: string; accepted: boolean; finePct: number; interestPct: number; createdAt?: string | null; paidAt?: string | null };

/** Chama a API e devolve a resposta, ou a mensagem de erro pronta para a pessoa. */
export async function callBank<T = { message?: string }>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await apiFetch(path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message ?? "Não foi possível concluir agora. Tente de novo.");
  return data as T;
}

/** Carrega uma tela do banco e recarrega depois de cada ação ou quando `signal` muda (chegou um aviso). */
export function useBankData<T>(path: string, signal = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { setData(await callBank<T>(path)); setError(""); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Serviço indisponível."); }
  }, [path]);
  useEffect(() => {
    let active = true;
    callBank<T>(path).then((result) => { if (active) { setData(result); setError(""); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Serviço indisponível."); });
    return () => { active = false; };
  }, [path, signal]);
  return { data, error, load };
}

export function MoneyField({ label, value, onChange, hint }: { label: string; value: string; onChange: (value: string) => void; hint?: string }) {
  return <label>{label}<span className="fam-money"><b aria-hidden="true">R$</b><input value={value} onChange={(event) => onChange(maskCents(event.target.value))} inputMode="numeric" placeholder="0,00" required /></span>{hint && <small>{hint}</small>}</label>;
}

export function PinField({ label = "Sua senha de 4 dígitos", value, onChange }: { label?: string; value: string; onChange: (value: string) => void }) {
  return <label>{label}<input type="password" value={value} onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" autoComplete="off" minLength={4} maxLength={4} pattern="\d{4}" placeholder="••••" required /></label>;
}

/** Janela com formulário: envia, mostra o erro e fecha quando dá certo. */
export function FormSheet({ title, label, action, onClose, onSubmit, children }: { title: string; label?: string; action: string; onClose: () => void; onSubmit: () => Promise<void>; children: ReactNode }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (working) return;
    setWorking(true); setError("");
    try { await onSubmit(); onClose(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível concluir agora."); setWorking(false); }
  };
  return <BkSheet title={title} label={label} onClose={onClose}>
    <form className="bk-form" onSubmit={submit}>
      {children}
      {error && <p className="bk-error" role="alert">{error}</p>}
      <button className="bk-btn bk-btn-primary" disabled={working}>{working ? "Um instante…" : action}</button>
    </form>
  </BkSheet>;
}

/** Lista de movimentações, do mesmo jeito do extrato. */
export function Movements({ items, empty = "Nenhuma movimentação ainda." }: { items: Movement[]; empty?: string }) {
  if (!items.length) return <p className="bk-muted">{empty}</p>;
  return <ul className="bk-list">{items.map((item) => <li key={item.id}><div>
    <span className={`bk-tx-icon ${item.type}`} aria-hidden="true">{item.type === "credit" ? "↓" : "↑"}</span>
    <span className="bk-tx-copy"><strong>{item.title}</strong><small>{item.detail ? `${item.detail} · ` : ""}{formatTransactionDate(item.occurredAt).slice(0, 10)}</small></span>
    <b className={item.type}>{item.type === "credit" ? "+ " : "- "}{brl(Math.abs(item.amount))}</b>
  </div></li>)}</ul>;
}

export function BillStatus({ bill }: { bill: BillView }) {
  if (bill.status === "PAGO") return <b className="bk-pill is-ok">Pago</b>;
  if (bill.status === "RECUSADO") return <b className="bk-pill is-bad">Recusado</b>;
  if (bill.status === "ABERTO" && !bill.accepted) return <b className="bk-pill">Esperando aceite</b>;
  if (bill.status === "CANCELADO") return <b className="bk-pill">Cancelado</b>;
  return bill.lateDays > 0
    ? <b className="bk-pill is-bad">Venceu há {bill.lateDays} {bill.lateDays === 1 ? "dia" : "dias"}</b>
    : <b className="bk-pill is-warn">Vence {shortDate(bill.dueDate)}</b>;
}

/** Explica o valor de um boleto atrasado. */
export function lateNote(bill: BillView) {
  return bill.lateDays > 0 && bill.status === "ABERTO" ? `Era ${brl(bill.amount)}, mais multa e juros.` : "";
}

const AVATAR_COLORS: Record<string, [string, string]> = {
  raposa: ["#f28c38", "#fff3e6"], coruja: ["#8b6fd6", "#f1ecff"], gato: ["#5b6270", "#f1f2f5"],
  panda: ["#23262d", "#ffffff"], leao: ["#e0a526", "#fff6dc"], sapo: ["#3a9b5c", "#e8f8ee"],
};
export const AVATAR_NAMES: Record<string, string> = { raposa: "Raposa", coruja: "Coruja", gato: "Gato", panda: "Panda", leao: "Leão", sapo: "Sapo" };

/** Bichinho da conta da criança. É desenhado aqui: nenhuma foto é usada. */
export function Avatar({ name, size = 56 }: { name: string; size?: number }) {
  const [main, soft] = AVATAR_COLORS[name] ?? AVATAR_COLORS.gato;
  const ears: Record<string, ReactNode> = {
    raposa: <><path d="M14 26 17 8l14 10z" fill={main} /><path d="M50 26 47 8 33 18z" fill={main} /></>,
    gato: <><path d="M15 26 16 9l13 9z" fill={main} /><path d="M49 26 48 9l-13 9z" fill={main} /></>,
    coruja: <><path d="M15 22 14 9l14 8z" fill={main} /><path d="M49 22 50 9l-14 8z" fill={main} /></>,
    panda: <><circle cx="17" cy="17" r="8" fill={main} /><circle cx="47" cy="17" r="8" fill={main} /></>,
    leao: <circle cx="32" cy="35" r="26" fill="#b9711c" />,
    sapo: <><circle cx="20" cy="18" r="9" fill={main} /><circle cx="44" cy="18" r="9" fill={main} /></>,
  };
  const face = name === "panda" ? soft : main;
  return (
    <svg className="fam-avatar" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={name === "panda" ? "#dfe5ee" : soft} />
      {ears[name]}
      <circle cx="32" cy="36" r="20" fill={face} />
      {name === "panda" ? <><ellipse cx="24" cy="34" rx="6" ry="7" fill={main} /><ellipse cx="40" cy="34" rx="6" ry="7" fill={main} /></>
        : name === "coruja" ? <><circle cx="24" cy="34" r="8" fill={soft} /><circle cx="40" cy="34" r="8" fill={soft} /></>
          : <ellipse cx="32" cy="44" rx="11" ry="9" fill={soft} />}
      <circle cx="24.5" cy={name === "sapo" ? 18 : 34} r="3" fill={name === "panda" ? "#fff" : "#14161b"} />
      <circle cx="39.5" cy={name === "sapo" ? 18 : 34} r="3" fill={name === "panda" ? "#fff" : "#14161b"} />
      {name === "coruja" ? <path d="m32 39 4 5h-8z" fill="#e0a526" /> : name === "sapo" ? <path d="M22 42q10 8 20 0" fill="none" stroke="#14161b" strokeWidth="2" strokeLinecap="round" />
        : <><ellipse cx="32" cy="41" rx="3" ry="2.2" fill="#14161b" /><path d="M27 46q5 4 10 0" fill="none" stroke="#14161b" strokeWidth="1.8" strokeLinecap="round" /></>}
    </svg>
  );
}
