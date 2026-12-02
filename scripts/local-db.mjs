/*
 * Postgres na memória para testar o banco sem internet e sem tocar no banco de dados do site.
 * Usado por tests/bank-money.test.mjs e por scripts/local-bank.mjs.
 */

import { readFile, readdir } from "node:fs/promises";
import { register } from "node:module";
import { PGlite } from "@electric-sql/pglite";

// Os arquivos do servidor importam uns aos outros sem ".ts"; o Node precisa da extensão.
register(`data:text/javascript,${encodeURIComponent(`export async function resolve(specifier, context, next) {
  try { return await next(specifier, context); } catch (error) {
    if (specifier.startsWith(".") && !/\\.[a-z]+$/.test(specifier)) return next(specifier + ".ts", context);
    throw error;
  }
}`)}`);

const migrations = new URL("../backend/src/main/resources/db/migration/", import.meta.url);

/** Imita o que o servidor usa do driver do Neon: sql`…` sem parâmetros, sql.query e sql.transaction. */
function driver(db) {
  const query = (text, params = []) => ({ text, params, then: (ok, fail) => db.query(text, params).then((result) => result.rows).then(ok, fail) });
  return Object.assign((strings) => query(strings.join("")), {
    query,
    transaction: (list) => db.transaction(async (tx) => {
      const results = [];
      for (const item of list) results.push((await tx.query(item.text, item.params)).rows);
      return results;
    }),
  });
}

/** Banco de dados novo, com as mesmas migrações do site. Os e-mails ficam em `outbox` (e vão para `onMail`, se houver). */
export async function createLocalDb({ onMail, teacherCode = null } = {}) {
  const db = await PGlite.create();
  const files = (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort((a, b) => Number(/^V(\d+)/.exec(a)[1]) - Number(/^V(\d+)/.exec(b)[1]));
  for (const name of files) await db.exec(await readFile(new URL(name, migrations), "utf8"));
  const sql = driver(db);
  const { handleBankApi } = await import("../app/api/[...path]/cloudflare-backend.ts");
  const outbox = [];
  const sendMail = async (mail) => { outbox.push(mail); await onMail?.(mail); };
  return { db, sql, outbox, handle: (request, path) => handleBankApi(sql, request, path.split("/"), { sendMail, teacherCode }) };
}
