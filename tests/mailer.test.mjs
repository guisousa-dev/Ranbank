import assert from "node:assert/strict";
import { createServer } from "node:net";
import test from "node:test";
import { smtpConfigFromEnv, smtpMailer } from "../app/api/[...path]/mailer.ts";

/** Servidor SMTP de mentira no próprio computador: guarda os comandos e a mensagem recebida. */
function fakeSmtp() {
  const seen = { commands: [], data: "" };
  const server = createServer((socket) => {
    let buffer = ""; let inData = false;
    socket.write("220 teste ESMTP\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      for (;;) {
        if (inData) {
          const end = buffer.indexOf("\r\n.\r\n");
          if (end < 0) return;
          seen.data = buffer.slice(0, end); buffer = buffer.slice(end + 5); inData = false;
          socket.write("250 2.0.0 Ok: queued\r\n");
          continue;
        }
        const newline = buffer.indexOf("\r\n");
        if (newline < 0) return;
        const line = buffer.slice(0, newline); buffer = buffer.slice(newline + 2);
        seen.commands.push(line);
        if (line.startsWith("EHLO")) socket.write("250-teste\r\n250-SIZE 1000000\r\n250 AUTH PLAIN LOGIN\r\n");
        else if (line.startsWith("AUTH PLAIN")) socket.write("235 2.7.0 Ok\r\n");
        else if (line === "DATA") { inData = true; socket.write("354 manda\r\n"); }
        else if (line === "QUIT") { socket.end("221 tchau\r\n"); }
        else socket.write("250 Ok\r\n");
      }
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, seen, port: server.address().port })));
}

test("o e-mail sai pelo SMTP com remetente, destino e texto em UTF-8", async () => {
  const { server, seen, port } = await fakeSmtp();
  try {
    const config = smtpConfigFromEnv({ SMTP_HOST: "127.0.0.1", SMTP_PORT: String(port), SMTP_SECURE: "none", SMTP_USER: "professor@escola.edu.br", SMTP_PASS: "senha-de-app" });
    await smtpMailer(config)({ to: "aluno@escola.edu.br", subject: "Código é 123456", text: "Olá, Ana!\n.linha com ponto", html: "<p>Olá</p>" });
    assert.equal(seen.commands[0], "EHLO ranbank.com.br");
    assert.equal(seen.commands[1], `AUTH PLAIN ${Buffer.from("\0professor@escola.edu.br\0senha-de-app").toString("base64")}`);
    assert.ok(seen.commands.includes("MAIL FROM:<professor@escola.edu.br>"));
    assert.ok(seen.commands.includes("RCPT TO:<aluno@escola.edu.br>"));
    assert.match(seen.data, /^From: =\?UTF-8\?B\?.+\?= <professor@escola\.edu\.br>$/m);
    assert.match(seen.data, /^To: <aluno@escola\.edu\.br>$/m);
    const textPart = seen.data.split("Content-Transfer-Encoding: base64\r\n\r\n")[1].split("\r\n--")[0];
    assert.equal(Buffer.from(textPart.replace(/\r\n/g, ""), "base64").toString("utf8"), "Olá, Ana!\n.linha com ponto");
  } finally { server.close(); }
});

test("sem host, usuário ou senha o envio fica desligado; fora do computador a conexão é sempre segura", () => {
  assert.equal(smtpConfigFromEnv({ SMTP_HOST: "smtp.gmail.com", SMTP_USER: "a@b.com" }), null);
  assert.equal(smtpMailer(null), null);
  assert.equal(smtpConfigFromEnv({ SMTP_HOST: "smtp.gmail.com", SMTP_USER: "a@b.com", SMTP_PASS: "x" }).secure, "ssl");
  assert.equal(smtpConfigFromEnv({ SMTP_HOST: "smtp.office365.com", SMTP_PORT: "587", SMTP_SECURE: "none", SMTP_USER: "a@b.com", SMTP_PASS: "x" }).secure, "starttls");
});
