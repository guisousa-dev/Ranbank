/*
 * API do banco no seu computador, com dados só na memória (somem ao fechar).
 * Deixe rodando junto com "npm run dev" e abra http://localhost:3000/banco.
 */

import { createServer } from "node:http";
import { createLocalDb } from "./local-db.mjs";

const PORT = Number(process.env.PORT ?? 8080);
// Sem servidor de e-mail aqui: o código de "Esqueci meu PIN" aparece neste terminal.
const { handle } = await createLocalDb({ teacherCode: process.env.CODIGO_PROFESSOR?.trim() || null, onMail: (mail) => console.log(`\n[e-mail para ${mail.to}] ${mail.subject}\n`) });

createServer(async (incoming, outgoing) => {
  const url = new URL(incoming.url, `http://localhost:${PORT}`);
  const chunks = [];
  for await (const chunk of incoming) chunks.push(chunk);
  const hasBody = !["GET", "HEAD"].includes(incoming.method);
  const request = new Request(url, { method: incoming.method, headers: new Headers(Object.entries(incoming.headers).map(([key, value]) => [key, String(value)])), body: hasBody ? Buffer.concat(chunks) : undefined });
  const response = await handle(request, url.pathname.replace(/^\/api\//, ""));
  const headers = Object.fromEntries(response.headers);
  const cookies = response.headers.getSetCookie();
  if (cookies.length) headers["set-cookie"] = cookies;
  outgoing.writeHead(response.status, headers);
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}).listen(PORT, () => console.log(`API do banco em http://localhost:${PORT}/api (dados só na memória)`));
