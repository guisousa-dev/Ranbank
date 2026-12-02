/*
 * Envio de e-mail por SMTP, sem biblioteca externa.
 * Funciona na Cloudflare (cloudflare:sockets) e no Node (node:net e node:tls), para testar no computador.
 *
 * Configuração (segredos do Worker, nunca no código):
 *   SMTP_HOST       servidor, por exemplo smtp.gmail.com ou smtp.office365.com
 *   SMTP_PORT       465 (SSL direto) ou 587 (STARTTLS). Padrão: 465
 *   SMTP_USER       usuário do e-mail educacional, por exemplo professor@escola.edu.br
 *   SMTP_PASS       senha de app do e-mail (não a senha normal da conta)
 *   SMTP_FROM       remetente, se for diferente do usuário (opcional)
 *   SMTP_FROM_NAME  nome que aparece como remetente (opcional)
 */

export type Mail = { to: string; subject: string; text: string; html: string };
export type SendMail = (mail: Mail) => Promise<void>;

type SmtpConfig = { host: string; port: number; secure: "ssl" | "starttls" | "none"; user: string; pass: string; from: string; fromName: string };

/** Lê a configuração das variáveis de ambiente. Sem host, usuário ou senha, o envio fica desligado (null). */
export function smtpConfigFromEnv(env: Record<string, string | undefined> = process.env): SmtpConfig | null {
  const host = env.SMTP_HOST?.trim() ?? "";
  const user = env.SMTP_USER?.trim() ?? "";
  const pass = env.SMTP_PASS ?? "";
  if (!host || !user || !pass) return null;
  const port = Number(env.SMTP_PORT?.trim() || 465);
  const local = host === "localhost" || host === "127.0.0.1";
  // Sem criptografia só no próprio computador (para testes). Fora dele, a senha nunca viaja aberta.
  const secure = port === 465 ? "ssl" : local && env.SMTP_SECURE?.trim() === "none" ? "none" : "starttls";
  return { host, port, secure, user, pass, from: env.SMTP_FROM?.trim() || user, fromName: env.SMTP_FROM_NAME?.trim() || "RanBank (banco fictício)" };
}

export function smtpMailer(config: SmtpConfig | null): SendMail | null {
  return config ? (mail) => sendSmtp(config, mail) : null;
}

/* Conexão ---------------------------------------------------------------- */

type Conn = { read(): Promise<string | null>; write(text: string): Promise<void>; upgrade(): Promise<Conn>; close(): void };

const isWorker = () => typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

async function open(config: SmtpConfig): Promise<Conn> {
  return isWorker() ? workerConn(config) : nodeConn(config);
}

async function workerConn(config: SmtpConfig): Promise<Conn> {
  const { connect } = await import("cloudflare:sockets");
  const wrap = (socket: ReturnType<typeof connect>): Conn => {
    const reader = socket.readable.getReader();
    const writer = socket.writable.getWriter();
    const decoder = new TextDecoder();
    return {
      async read() { const { value, done } = await reader.read(); return done ? null : decoder.decode(value, { stream: true }); },
      async write(text) { await writer.write(new TextEncoder().encode(text)); },
      async upgrade() { reader.releaseLock(); writer.releaseLock(); return wrap(socket.startTls()); },
      close() { void socket.close().catch(() => undefined); },
    };
  };
  return wrap(connect({ hostname: config.host, port: config.port }, { secureTransport: config.secure === "ssl" ? "on" : config.secure === "starttls" ? "starttls" : "off", allowHalfOpen: false }));
}

async function nodeConn(config: SmtpConfig): Promise<Conn> {
  const net = await import("node:net");
  const tls = await import("node:tls");
  type Socket = import("node:net").Socket;
  const wrap = (socket: Socket): Conn => {
    const chunks: string[] = [];
    let waiting: ((value: string | null) => void) | null = null;
    let ended = false;
    const push = (value: string | null) => { if (waiting) { const done = waiting; waiting = null; done(value); } else if (value !== null) chunks.push(value); };
    const onData = (data: Buffer) => push(data.toString("utf8"));
    const onEnd = () => { ended = true; push(null); };
    socket.on("data", onData); socket.on("end", onEnd); socket.on("close", onEnd); socket.on("error", onEnd);
    return {
      read: () => chunks.length ? Promise.resolve(chunks.shift()!) : ended ? Promise.resolve(null) : new Promise((resolve) => { waiting = resolve; }),
      write: (text) => new Promise((resolve, reject) => socket.write(text, (cause) => cause ? reject(cause) : resolve())),
      async upgrade() {
        socket.off("data", onData); socket.off("end", onEnd); socket.off("close", onEnd); socket.off("error", onEnd);
        const secure = tls.connect({ socket, servername: config.host });
        await new Promise<void>((resolve, reject) => { secure.once("secureConnect", resolve); secure.once("error", reject); });
        return wrap(secure);
      },
      close() { socket.destroy(); },
    };
  };
  const socket: Socket = config.secure === "ssl"
    ? tls.connect({ host: config.host, port: config.port, servername: config.host })
    : net.connect({ host: config.host, port: config.port });
  await new Promise<void>((resolve, reject) => { socket.once(config.secure === "ssl" ? "secureConnect" : "connect", resolve); socket.once("error", reject); });
  return wrap(socket);
}

/* Conversa SMTP ---------------------------------------------------------- */

export class MailError extends Error {}

/** Lê uma resposta completa do servidor (pode ter várias linhas "250-...") e confere o código. */
async function reply(conn: Conn, buffer: { text: string }, expected: number[]) {
  for (;;) {
    const lines = buffer.text.split("\r\n");
    // Só linhas completas: a última parte pode ainda estar chegando.
    const lastIndex = lines.slice(0, -1).findIndex((line) => /^\d{3} /.test(line));
    if (lastIndex >= 0) {
      buffer.text = lines.slice(lastIndex + 1).join("\r\n");
      const code = Number(lines[lastIndex].slice(0, 3));
      if (!expected.includes(code)) throw new MailError(`SMTP ${code}: ${lines[lastIndex].slice(4, 200)}`);
      return lines.slice(0, lastIndex + 1).join("\n");
    }
    const chunk = await conn.read();
    if (chunk === null) throw new MailError("O servidor de e-mail fechou a conexão.");
    buffer.text += chunk;
  }
}

function base64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}

const wrapLines = (text: string) => text.replace(/.{1,76}/g, (line) => `${line}\r\n`);
const encodeHeader = (text: string) => /^[\x20-\x7e]*$/.test(text) ? text : `=?UTF-8?B?${base64(text)}?=`;
const cleanAddress = (value: string) => value.replace(/[\r\n<>]/g, "").trim();

export function buildMessage(config: Pick<SmtpConfig, "from" | "fromName">, mail: Mail, now = new Date()) {
  const boundary = `rb-${crypto.randomUUID()}`;
  const domain = config.from.split("@")[1] ?? "ranbank.com.br";
  return [
    `From: ${encodeHeader(config.fromName.replace(/[\r\n"]/g, ""))} <${cleanAddress(config.from)}>`,
    `To: <${cleanAddress(mail.to)}>`,
    `Subject: ${encodeHeader(mail.subject.replace(/[\r\n]/g, " "))}`,
    `Date: ${now.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapLines(base64(mail.text)),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    wrapLines(base64(mail.html)),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

async function sendSmtp(config: SmtpConfig, mail: Mail) {
  let conn = await open(config);
  const buffer = { text: "" };
  const command = async (line: string, expected: number[]) => { await conn.write(`${line}\r\n`); return reply(conn, buffer, expected); };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new MailError("O servidor de e-mail demorou demais para responder.")), 20_000); });
  const talk = async () => {
    await reply(conn, buffer, [220]);
    let features = await command("EHLO ranbank.com.br", [250]);
    if (config.secure === "starttls") {
      if (!/STARTTLS/i.test(features)) throw new MailError("O servidor de e-mail não oferece conexão segura (STARTTLS).");
      await command("STARTTLS", [220]);
      conn = await conn.upgrade();
      buffer.text = "";
      features = await command("EHLO ranbank.com.br", [250]);
    }
    if (/AUTH[ =][^\n]*PLAIN/i.test(features)) {
      await command(`AUTH PLAIN ${base64(`\0${config.user}\0${config.pass}`)}`, [235]);
    } else {
      await command("AUTH LOGIN", [334]);
      await command(base64(config.user), [334]);
      await command(base64(config.pass), [235]);
    }
    await command(`MAIL FROM:<${cleanAddress(config.from)}>`, [250]);
    await command(`RCPT TO:<${cleanAddress(mail.to)}>`, [250, 251]);
    await command("DATA", [354]);
    // Linha que começa com ponto ganha outro ponto, para não encerrar a mensagem antes da hora.
    const message = buildMessage(config, mail).replace(/^\./gm, "..");
    await conn.write(`${message}\r\n.\r\n`);
    await reply(conn, buffer, [250]);
    await command("QUIT", [221]).catch(() => undefined);
  };
  try { await Promise.race([talk(), timeout]); } finally { clearTimeout(timer); conn.close(); }
}
