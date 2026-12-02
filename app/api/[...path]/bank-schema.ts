/*
 * Tabelas e regras de dinheiro da família, da turma, dos boletos e do tempo.
 * Existem só no Postgres do site publicado (como as da Fundação) e são criadas na primeira visita.
 * As regras que mexem em saldo ficam no banco de dados, para valerem mesmo com dois envios ao mesmo tempo.
 */

import { SYSTEM, type Sql, type Step } from "./bank-core";

/** Aumente ao mudar qualquer coisa abaixo. Os passos precisam poder rodar de novo sem estragar nada. */
const VERSION = 3;

const TABLES = [
  `CREATE TABLE IF NOT EXISTS bank_schema_version (id SMALLINT PRIMARY KEY, version INTEGER NOT NULL)`,
  `ALTER TABLE scheduled_operation ADD COLUMN IF NOT EXISTS recipient_account_id BIGINT`,
  `ALTER TABLE scheduled_operation ADD COLUMN IF NOT EXISTS reason VARCHAR(255)`,
  `INSERT INTO bank_accounts(id,customer_name,account_number,balance,savings_balance,savings_goal,card_limit,card_spent,card_blocked,role,created_at,active,version)
   VALUES(${SYSTEM.treasury},'RanBank','SIS-1',0,0,0,0,0,TRUE,'SYSTEM',CURRENT_TIMESTAMP,TRUE,0),
         (${SYSTEM.companies},'Empresas de exemplo','SIS-2',0,0,0,0,0,TRUE,'SYSTEM',CURRENT_TIMESTAMP,TRUE,0),
         (${SYSTEM.donations},'Doações de exemplo','SIS-3',0,0,0,0,0,TRUE,'SYSTEM',CURRENT_TIMESTAMP,TRUE,0)
   ON CONFLICT (id) DO NOTHING`,
  // Código de 6 dígitos mandado por e-mail para criar uma nova senha de acesso. Só o resumo (hash) fica guardado.
  `CREATE TABLE IF NOT EXISTS bank_pin_resets (
    account_id BIGINT PRIMARY KEY REFERENCES bank_accounts(id) ON DELETE CASCADE,
    code_hash VARCHAR(64) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS bank_savings_state (
    account_id BIGINT PRIMARY KEY REFERENCES bank_accounts(id) ON DELETE CASCADE,
    accrued NUMERIC(19,8) NOT NULL DEFAULT 0,
    accrued_until DATE NOT NULL,
    next_payout DATE NOT NULL,
    monthly_rate NUMERIC(6,2) NOT NULL DEFAULT 1.05,
    total_yield NUMERIC(19,2) NOT NULL DEFAULT 0,
    bonus_rate NUMERIC(6,2) NOT NULL DEFAULT 0,
    bonus_from BIGINT REFERENCES bank_accounts(id)
  )`,
  `CREATE TABLE IF NOT EXISTS bank_classes (
    id BIGSERIAL PRIMARY KEY,
    teacher_id BIGINT NOT NULL REFERENCES bank_accounts(id),
    treasury_id BIGINT NOT NULL REFERENCES bank_accounts(id),
    name VARCHAR(60) NOT NULL,
    code VARCHAR(8) NOT NULL UNIQUE,
    rate NUMERIC(6,2) NOT NULL DEFAULT 1.05,
    issued NUMERIC(19,2) NOT NULL DEFAULT 0,
    months INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    archived_at TIMESTAMPTZ
  )`,
  `CREATE INDEX IF NOT EXISTS bank_classes_teacher ON bank_classes(teacher_id)`,
  `CREATE TABLE IF NOT EXISTS bank_class_members (
    id BIGSERIAL PRIMARY KEY,
    class_id BIGINT NOT NULL REFERENCES bank_classes(id),
    member_id BIGINT NOT NULL REFERENCES bank_accounts(id),
    wallet_id BIGINT REFERENCES bank_accounts(id),
    nickname VARCHAR(40) NOT NULL,
    status VARCHAR(16) NOT NULL,
    funded BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (class_id, member_id)
  )`,
  `CREATE INDEX IF NOT EXISTS bank_class_members_member ON bank_class_members(member_id)`,
  `CREATE TABLE IF NOT EXISTS bank_class_items (
    id BIGSERIAL PRIMARY KEY,
    class_id BIGINT NOT NULL REFERENCES bank_classes(id),
    title VARCHAR(80) NOT NULL,
    level VARCHAR(16) NOT NULL DEFAULT 'GERAL',
    exam VARCHAR(60),
    price NUMERIC(19,2) NOT NULL,
    per_student INTEGER,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS bank_class_items_class ON bank_class_items(class_id)`,
  `CREATE TABLE IF NOT EXISTS bank_class_orders (
    id BIGSERIAL PRIMARY KEY,
    class_id BIGINT NOT NULL REFERENCES bank_classes(id),
    item_id BIGINT NOT NULL REFERENCES bank_class_items(id),
    member_id BIGINT NOT NULL REFERENCES bank_class_members(id),
    title VARCHAR(80) NOT NULL,
    price NUMERIC(19,2) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PAGO',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS bank_class_orders_class ON bank_class_orders(class_id, status)`,
  `CREATE TABLE IF NOT EXISTS bank_bills (
    id BIGSERIAL PRIMARY KEY,
    code VARCHAR(48) NOT NULL UNIQUE,
    issuer_id BIGINT NOT NULL REFERENCES bank_accounts(id),
    payer_id BIGINT REFERENCES bank_accounts(id),
    class_id BIGINT REFERENCES bank_classes(id),
    description VARCHAR(120) NOT NULL,
    amount NUMERIC(19,2) NOT NULL,
    fine_pct NUMERIC(6,2) NOT NULL DEFAULT 2,
    interest_pct NUMERIC(6,2) NOT NULL DEFAULT 1,
    due_date DATE NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'ABERTO',
    -- Boleto mandado por outra pessoa só vira dívida depois que quem recebeu aceita.
    accepted BOOLEAN NOT NULL DEFAULT TRUE,
    overdue_notified BOOLEAN NOT NULL DEFAULT FALSE,
    paid_by BIGINT REFERENCES bank_accounts(id),
    paid_amount NUMERIC(19,2),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS bank_bills_payer ON bank_bills(payer_id, status)`,
  `CREATE INDEX IF NOT EXISTS bank_bills_issuer ON bank_bills(issuer_id, status)`,
  `CREATE TABLE IF NOT EXISTS bank_family (
    child_id BIGINT PRIMARY KEY REFERENCES bank_accounts(id) ON DELETE CASCADE,
    guardian_id BIGINT NOT NULL REFERENCES bank_accounts(id),
    nickname VARCHAR(24) NOT NULL,
    avatar VARCHAR(16) NOT NULL,
    mode VARCHAR(8) NOT NULL DEFAULT 'PEDE',
    per_op NUMERIC(19,2) NOT NULL DEFAULT 20,
    weekly NUMERIC(19,2) NOT NULL DEFAULT 50,
    paused BOOLEAN NOT NULL DEFAULT FALSE,
    save_pct INTEGER NOT NULL DEFAULT 0,
    donate_pct INTEGER NOT NULL DEFAULT 0,
    donate_balance NUMERIC(19,2) NOT NULL DEFAULT 0 CHECK (donate_balance >= 0),
    goal_name VARCHAR(40),
    allowance_amount NUMERIC(19,2),
    allowance_freq VARCHAR(8),
    allowance_next DATE,
    consent_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS bank_family_guardian ON bank_family(guardian_id)`,
  `CREATE TABLE IF NOT EXISTS bank_family_tasks (
    id BIGSERIAL PRIMARY KEY,
    child_id BIGINT NOT NULL REFERENCES bank_family(child_id) ON DELETE CASCADE,
    title VARCHAR(80) NOT NULL,
    reward NUMERIC(19,2) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'ABERTA',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    done_at TIMESTAMPTZ
  )`,
  `CREATE INDEX IF NOT EXISTS bank_family_tasks_child ON bank_family_tasks(child_id, status)`,
  `CREATE TABLE IF NOT EXISTS bank_family_requests (
    id BIGSERIAL PRIMARY KEY,
    child_id BIGINT NOT NULL REFERENCES bank_family(child_id) ON DELETE CASCADE,
    type VARCHAR(16) NOT NULL,
    amount NUMERIC(19,2) NOT NULL,
    description VARCHAR(120) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDENTE',
    reply VARCHAR(160),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decided_at TIMESTAMPTZ
  )`,
  `CREATE INDEX IF NOT EXISTS bank_family_requests_child ON bank_family_requests(child_id, status)`,
];

const FUNCTIONS = [
  `CREATE OR REPLACE FUNCTION rb_today() RETURNS DATE LANGUAGE sql STABLE AS $fn$
    SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date
  $fn$`,

  `CREATE OR REPLACE FUNCTION rb_require(p_ok BOOLEAN, p_message TEXT) RETURNS BOOLEAN LANGUAGE plpgsql AS $fn$
  BEGIN
    IF p_ok IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='RB422', MESSAGE=p_message; END IF;
    RETURN TRUE;
  END $fn$`,

  // Aviso para uma carteira de turma vai para a pessoa dona dela.
  `CREATE OR REPLACE FUNCTION rb_notify(p_account BIGINT, p_type TEXT, p_title TEXT, p_message TEXT, p_ref TEXT DEFAULT NULL) RETURNS VOID LANGUAGE sql AS $fn$
    INSERT INTO notifications(account_id,notification_type,title,message,reference_id,created_at)
    VALUES(COALESCE((SELECT m.member_id FROM bank_class_members m WHERE m.wallet_id=p_account LIMIT 1),p_account),p_type,left(p_title,255),left(p_message,1000),p_ref,CURRENT_TIMESTAMP)
  $fn$`,

  // Última trava: nenhuma conta de pessoa pode ficar com saldo negativo, venha a operação de onde vier.
  `CREATE OR REPLACE FUNCTION rb_guard_balance() RETURNS TRIGGER LANGUAGE plpgsql AS $fn$
  BEGIN
    IF NEW.role <> 'SYSTEM' AND (
      NEW.balance = 'NaN'::numeric OR NEW.savings_balance = 'NaN'::numeric
      OR (NEW.balance < 0 AND NEW.balance < OLD.balance)
      OR (NEW.savings_balance < 0 AND NEW.savings_balance < OLD.savings_balance)
    ) THEN RAISE EXCEPTION USING ERRCODE='RB422', MESSAGE='Saldo insuficiente para realizar esta operação.'; END IF;
    RETURN NEW;
  END $fn$`,
  `DROP TRIGGER IF EXISTS rb_guard_balance ON bank_accounts`,
  `CREATE TRIGGER rb_guard_balance BEFORE UPDATE OF balance, savings_balance ON bank_accounts FOR EACH ROW EXECUTE FUNCTION rb_guard_balance()`,

  // Tira de uma conta e põe na outra. As contas são travadas sempre na mesma ordem.
  `CREATE OR REPLACE FUNCTION rb_transfer(p_from BIGINT, p_to BIGINT, p_amount NUMERIC, p_out_title TEXT, p_in_title TEXT,
      p_out_detail TEXT, p_in_detail TEXT, p_ref TEXT DEFAULT NULL, p_idem TEXT DEFAULT NULL) RETURNS BIGINT LANGUAGE plpgsql AS $fn$
  DECLARE src bank_accounts; dst bank_accounts; out_id BIGINT; ref TEXT := COALESCE(p_ref, gen_random_uuid()::text);
  BEGIN
    PERFORM rb_require(p_amount IS NOT NULL AND p_amount <> 'NaN'::numeric AND p_amount > 0 AND p_amount = round(p_amount,2), 'Informe um valor positivo.');
    PERFORM rb_require(p_from <> p_to, 'Escolha outra conta para receber.');
    PERFORM 1 FROM bank_accounts WHERE id IN (p_from,p_to) ORDER BY id FOR UPDATE;
    SELECT * INTO src FROM bank_accounts WHERE id=p_from AND active AND deleted_at IS NULL;
    PERFORM rb_require(FOUND, 'A conta de quem envia não está ativa.');
    SELECT * INTO dst FROM bank_accounts WHERE id=p_to AND active AND deleted_at IS NULL;
    PERFORM rb_require(FOUND, 'A conta de quem recebe não está ativa.');
    PERFORM rb_require(src.role = 'SYSTEM' OR src.balance >= p_amount, 'Saldo insuficiente para realizar esta operação.');
    UPDATE bank_accounts SET balance=balance-p_amount, version=version+1 WHERE id=p_from;
    UPDATE bank_accounts SET balance=balance+p_amount, version=version+1 WHERE id=p_to;
    INSERT INTO bank_transactions(account_id,title,detail,amount,type,transfer_id,counterparty_account_id,occurred_at,status,idempotency_key)
      VALUES(p_from,left(p_out_title,255),left(p_out_detail,255),-p_amount,'debit',ref,p_to,clock_timestamp(),'COMPLETED',p_idem) RETURNING id INTO out_id;
    INSERT INTO bank_transactions(account_id,title,detail,amount,type,transfer_id,counterparty_account_id,occurred_at,status)
      VALUES(p_to,left(p_in_title,255),left(p_in_detail,255),p_amount,'credit',ref,p_from,clock_timestamp(),'COMPLETED');
    RETURN out_id;
  END $fn$`,

  // Juros do cofrinho: contam por dia e caem a cada 30 dias. O bônus da família sai da conta do responsável.
  `CREATE OR REPLACE FUNCTION rb_accrue(p_account BIGINT) RETURNS VOID LANGUAGE plpgsql AS $fn$
  DECLARE acc bank_accounts; st bank_savings_state; giver bank_accounts; stop DATE; days INTEGER; pay NUMERIC; bonus NUMERIC; now_day DATE := rb_today();
  BEGIN
    SELECT * INTO acc FROM bank_accounts WHERE id=p_account FOR UPDATE;
    IF NOT FOUND OR acc.role = 'SYSTEM' OR acc.deleted_at IS NOT NULL THEN RETURN; END IF;
    INSERT INTO bank_savings_state(account_id,accrued_until,next_payout) VALUES(p_account,now_day,now_day+30) ON CONFLICT (account_id) DO NOTHING;
    SELECT * INTO st FROM bank_savings_state WHERE account_id=p_account FOR UPDATE;
    FOR i IN 1..240 LOOP
      stop := LEAST(now_day, st.next_payout);
      days := stop - st.accrued_until;
      IF days > 0 THEN
        st.accrued := st.accrued + (acc.savings_balance + st.accrued) * (power(1 + st.monthly_rate/100, days/30.0) - 1);
        st.accrued_until := stop;
      END IF;
      EXIT WHEN st.next_payout > now_day;
      pay := trunc(st.accrued, 2);
      IF pay > 0 THEN
        UPDATE bank_accounts SET balance=balance-pay, version=version+1 WHERE id=${SYSTEM.treasury};
        UPDATE bank_accounts SET savings_balance=savings_balance+pay, version=version+1 WHERE id=p_account;
        st.accrued := st.accrued - pay;
        st.total_yield := st.total_yield + pay;
        PERFORM rb_notify(p_account,'SAVINGS','Seu cofrinho rendeu','Entraram R$ '||pay::numeric(19,2)||' de rendimento no cofrinho.');
      END IF;
      IF st.bonus_rate > 0 AND st.bonus_from IS NOT NULL AND acc.savings_balance > 0 THEN
        bonus := round(acc.savings_balance * st.bonus_rate/100, 2);
        SELECT * INTO giver FROM bank_accounts WHERE id=st.bonus_from AND active AND deleted_at IS NULL FOR UPDATE;
        IF FOUND AND bonus > 0 THEN
          IF giver.balance >= bonus THEN
            UPDATE bank_accounts SET balance=balance-bonus, version=version+1 WHERE id=giver.id;
            UPDATE bank_accounts SET savings_balance=savings_balance+bonus, version=version+1 WHERE id=p_account;
            INSERT INTO bank_transactions(account_id,title,detail,amount,type,counterparty_account_id,occurred_at,status)
              VALUES(giver.id,'Bônus do cofrinho',acc.customer_name,-bonus,'debit',p_account,clock_timestamp(),'COMPLETED');
            st.total_yield := st.total_yield + bonus;
            PERFORM rb_notify(p_account,'SAVINGS','Bônus da família','Você ganhou R$ '||bonus::numeric(19,2)||' por guardar dinheiro.');
          ELSE
            PERFORM rb_notify(giver.id,'FAMILY','Bônus não enviado','Faltou saldo para o bônus de R$ '||bonus::numeric(19,2)||' de '||acc.customer_name||'.');
          END IF;
        END IF;
      END IF;
      SELECT * INTO acc FROM bank_accounts WHERE id=p_account;
      st.next_payout := st.next_payout + 30;
    END LOOP;
    UPDATE bank_savings_state SET accrued=st.accrued, accrued_until=st.accrued_until, next_payout=st.next_payout, total_yield=st.total_yield WHERE account_id=p_account;
  END $fn$`,

  // Guardar (valor positivo) ou resgatar (valor negativo).
  `CREATE OR REPLACE FUNCTION rb_savings_move(p_account BIGINT, p_amount NUMERIC, p_title TEXT, p_detail TEXT) RETURNS VOID LANGUAGE plpgsql AS $fn$
  DECLARE acc bank_accounts;
  BEGIN
    PERFORM rb_require(p_amount IS NOT NULL AND p_amount <> 'NaN'::numeric AND p_amount <> 0 AND p_amount = round(p_amount,2), 'Informe um valor positivo.');
    PERFORM rb_accrue(p_account);
    SELECT * INTO acc FROM bank_accounts WHERE id=p_account AND active AND deleted_at IS NULL FOR UPDATE;
    PERFORM rb_require(FOUND, 'Esta conta não está ativa.');
    PERFORM rb_require(p_amount < 0 OR acc.balance >= p_amount, 'Saldo insuficiente para realizar esta operação.');
    PERFORM rb_require(p_amount > 0 OR acc.savings_balance >= -p_amount, 'Saldo insuficiente no cofrinho.');
    UPDATE bank_accounts SET balance=balance-p_amount, savings_balance=savings_balance+p_amount, version=version+1 WHERE id=p_account;
    INSERT INTO bank_transactions(account_id,title,detail,amount,type,occurred_at,status)
      VALUES(p_account,p_title,p_detail,-p_amount,CASE WHEN p_amount>0 THEN 'debit' ELSE 'credit' END,clock_timestamp(),'COMPLETED');
  END $fn$`,

  // Valor de um boleto hoje: depois do vencimento entram multa fixa e juros por dia.
  `CREATE OR REPLACE FUNCTION rb_bill_total(p_amount NUMERIC, p_fine NUMERIC, p_interest NUMERIC, p_due DATE, p_day DATE) RETURNS NUMERIC LANGUAGE sql IMMUTABLE AS $fn$
    SELECT CASE WHEN p_day <= p_due THEN p_amount ELSE round(p_amount * (1 + p_fine/100 + p_interest/100 * (p_day - p_due) / 30.0), 2) END
  $fn$`,

  `CREATE OR REPLACE FUNCTION rb_overdue(p_account BIGINT) RETURNS NUMERIC LANGUAGE sql STABLE AS $fn$
    SELECT COALESCE(SUM(rb_bill_total(amount,fine_pct,interest_pct,due_date,rb_today())),0) FROM bank_bills
    WHERE payer_id=p_account AND status='ABERTO' AND accepted AND due_date < rb_today()
  $fn$`,

  // Paga um boleto. O valor confirmado precisa ser o valor de hoje.
  `CREATE OR REPLACE FUNCTION rb_pay_bill(p_code TEXT, p_payer BIGINT, p_expected NUMERIC) RETURNS BIGINT LANGUAGE plpgsql AS $fn$
  DECLARE bill bank_bills; total NUMERIC; tx BIGINT; payer_name TEXT; issuer_name TEXT;
  BEGIN
    SELECT * INTO bill FROM bank_bills WHERE code=p_code FOR UPDATE;
    PERFORM rb_require(FOUND, 'Este boleto não existe no RanBank.');
    PERFORM rb_require(bill.status <> 'PAGO', 'Este boleto já foi pago.');
    PERFORM rb_require(bill.status = 'ABERTO', 'Este boleto foi cancelado.');
    PERFORM rb_require(bill.class_id IS NULL OR bill.payer_id = p_payer, 'Este boleto é de uma carteira da turma.');
    total := CASE WHEN bill.accepted THEN rb_bill_total(bill.amount,bill.fine_pct,bill.interest_pct,bill.due_date,rb_today()) ELSE bill.amount END;
    PERFORM rb_require(p_expected IS NULL OR p_expected = total, 'O valor deste boleto mudou. Confira de novo antes de pagar.');
    SELECT customer_name INTO payer_name FROM bank_accounts WHERE id=p_payer;
    SELECT customer_name INTO issuer_name FROM bank_accounts WHERE id=bill.issuer_id;
    tx := rb_transfer(p_payer,bill.issuer_id,total,'Boleto pago','Boleto recebido',bill.description||' · '||issuer_name,bill.description||' · '||payer_name);
    UPDATE bank_bills SET status='PAGO', paid_by=p_payer, paid_amount=total, paid_at=CURRENT_TIMESTAMP WHERE id=bill.id;
    IF bill.class_id IS NULL AND bill.issuer_id NOT IN (${SYSTEM.treasury},${SYSTEM.companies},${SYSTEM.donations}) THEN
      PERFORM rb_notify(bill.issuer_id,'BILL','Boleto pago',payer_name||' pagou R$ '||total::numeric(19,2)||' de "'||bill.description||'".',bill.id::text);
    END IF;
    RETURN tx;
  END $fn$`,

  // Regras da conta da criança. RB409 quer dizer "precisa pedir para o responsável".
  `CREATE OR REPLACE FUNCTION rb_child_guard(p_child BIGINT, p_amount NUMERIC) RETURNS BOOLEAN LANGUAGE plpgsql AS $fn$
  DECLARE fam bank_family; spent NUMERIC;
  BEGIN
    PERFORM 1 FROM bank_accounts WHERE id=p_child FOR UPDATE;
    SELECT * INTO fam FROM bank_family WHERE child_id=p_child;
    IF NOT FOUND THEN RETURN TRUE; END IF;
    PERFORM rb_require(NOT fam.paused, 'Sua conta está pausada. Fale com quem cuida dela.');
    IF fam.mode = 'LIVRE' THEN RETURN TRUE; END IF;
    IF fam.mode = 'LIMITE' THEN
      SELECT COALESCE(SUM(-amount),0) INTO spent FROM bank_transactions
        WHERE account_id=p_child AND type='debit' AND counterparty_account_id IS NOT NULL AND occurred_at > CURRENT_TIMESTAMP - INTERVAL '7 days';
      IF p_amount <= fam.per_op AND spent + p_amount <= fam.weekly THEN RETURN TRUE; END IF;
    END IF;
    RAISE EXCEPTION USING ERRCODE='RB409', MESSAGE='Este valor precisa da aprovação do responsável.';
  END $fn$`,

  // Mesada: sai do responsável, entra na conta da criança e já se divide em guardar e doar.
  `CREATE OR REPLACE FUNCTION rb_pay_allowance(p_child BIGINT) RETURNS VOID LANGUAGE plpgsql AS $fn$
  DECLARE fam bank_family; keep NUMERIC; give NUMERIC; guardian_name TEXT;
  BEGIN
    FOR i IN 1..24 LOOP
      SELECT * INTO fam FROM bank_family WHERE child_id=p_child FOR UPDATE;
      EXIT WHEN NOT FOUND OR fam.allowance_amount IS NULL OR fam.allowance_next IS NULL OR fam.allowance_next > rb_today();
      UPDATE bank_family SET allowance_next = CASE WHEN fam.allowance_freq='SEMANAL' THEN fam.allowance_next+7 ELSE (fam.allowance_next + INTERVAL '1 month')::date END WHERE child_id=p_child;
      BEGIN
        SELECT customer_name INTO guardian_name FROM bank_accounts WHERE id=fam.guardian_id;
        PERFORM rb_transfer(fam.guardian_id,p_child,fam.allowance_amount,'Mesada enviada','Mesada recebida',fam.nickname,split_part(guardian_name,' ',1));
        keep := round(fam.allowance_amount*fam.save_pct/100,2);
        give := round(fam.allowance_amount*fam.donate_pct/100,2);
        IF keep > 0 THEN PERFORM rb_savings_move(p_child,keep,'Guardado da mesada','Cofrinho'); END IF;
        IF give > 0 THEN
          UPDATE bank_accounts SET balance=balance-give, version=version+1 WHERE id=p_child;
          UPDATE bank_family SET donate_balance=donate_balance+give WHERE child_id=p_child;
          INSERT INTO bank_transactions(account_id,title,detail,amount,type,occurred_at,status)
            VALUES(p_child,'Separado para doar','Pote de doação',-give,'debit',clock_timestamp(),'COMPLETED');
        END IF;
        PERFORM rb_notify(p_child,'FAMILY','Sua mesada chegou','Entraram R$ '||fam.allowance_amount||' de mesada.');
      EXCEPTION WHEN SQLSTATE 'RB422' THEN
        PERFORM rb_notify(fam.guardian_id,'FAMILY','Mesada não enviada','Faltou saldo para a mesada de R$ '||fam.allowance_amount||' de '||fam.nickname||'.');
        PERFORM rb_notify(p_child,'FAMILY','Mesada não chegou','A mesada desta vez não foi enviada. Fale com quem cuida da sua conta.');
      END;
    END LOOP;
  END $fn$`,

  // Doar: sai do pote da criança e vai para a conta de doações de exemplo.
  `CREATE OR REPLACE FUNCTION rb_donate(p_child BIGINT, p_amount NUMERIC) RETURNS VOID LANGUAGE plpgsql AS $fn$
  DECLARE fam bank_family; child_name TEXT;
  BEGIN
    SELECT customer_name INTO child_name FROM bank_accounts WHERE id=p_child FOR UPDATE;
    SELECT * INTO fam FROM bank_family WHERE child_id=p_child FOR UPDATE;
    PERFORM rb_require(FOUND AND p_amount > 0 AND p_amount <= fam.donate_balance, 'O pote de doação não tem esse valor.');
    UPDATE bank_family SET donate_balance=donate_balance-p_amount WHERE child_id=p_child;
    UPDATE bank_accounts SET balance=balance+p_amount, version=version+1 WHERE id=${SYSTEM.donations};
    INSERT INTO bank_transactions(account_id,title,detail,amount,type,counterparty_account_id,occurred_at,status)
      VALUES(${SYSTEM.donations},'Doação recebida','Pote de doação',p_amount,'credit',p_child,clock_timestamp(),'COMPLETED');
    PERFORM rb_notify(fam.guardian_id,'FAMILY','Doação feita',fam.nickname||' doou R$ '||p_amount::numeric(19,2)||' do pote de doação.');
  END $fn$`,

  // Pix agendado: acontece no dia, ou avisa por que não aconteceu.
  `CREATE OR REPLACE FUNCTION rb_run_schedule(p_id BIGINT) RETURNS VOID LANGUAGE plpgsql AS $fn$
  DECLARE op scheduled_operation; src TEXT; dst TEXT; ref TEXT := gen_random_uuid()::text; why TEXT;
  BEGIN
    SELECT * INTO op FROM scheduled_operation WHERE id=p_id AND status='AGENDADO' AND scheduled_date <= rb_today() FOR UPDATE SKIP LOCKED;
    IF NOT FOUND THEN RETURN; END IF;
    IF op.recipient_account_id IS NULL THEN
      UPDATE scheduled_operation SET status='EXPIRADO', reason='Agendado antes de o banco executar agendamentos.' WHERE id=p_id;
      RETURN;
    END IF;
    BEGIN
      PERFORM rb_child_guard(op.account_id,op.amount);
      SELECT customer_name INTO src FROM bank_accounts WHERE id=op.account_id;
      SELECT customer_name INTO dst FROM bank_accounts WHERE id=op.recipient_account_id;
      INSERT INTO pix_transfers(id,sender_account_id,recipient_account_id,pix_key,amount,idempotency_key,status,created_at)
        VALUES(ref,op.account_id,op.recipient_account_id,left(op.recipient,255),op.amount,'agendado-'||p_id,'COMPLETED',CURRENT_TIMESTAMP);
      PERFORM rb_transfer(op.account_id,op.recipient_account_id,op.amount,'Pix enviado','Pix recebido',dst||' · agendado',src||' · agendado',ref);
      UPDATE scheduled_operation SET status='CONCLUIDO' WHERE id=p_id;
      PERFORM rb_notify(op.account_id,'PIX_SENT','Pix agendado enviado','Seu Pix de R$ '||op.amount||' para '||dst||' foi concluído.',ref);
      PERFORM rb_notify(op.recipient_account_id,'PIX_RECEIVED','Pix recebido','Você recebeu R$ '||op.amount||' de '||src||'.',ref);
    EXCEPTION WHEN SQLSTATE 'RB422' OR SQLSTATE 'RB409' THEN
      GET STACKED DIAGNOSTICS why = MESSAGE_TEXT;
      UPDATE scheduled_operation SET status='FALHOU', reason=left(why,255) WHERE id=p_id;
      PERFORM rb_notify(op.account_id,'SCHEDULE','Pix agendado não enviado',why);
    END;
  END $fn$`,

  // Coloca uma conta em dia com o calendário.
  `CREATE OR REPLACE FUNCTION rb_settle(p_account BIGINT) RETURNS VOID LANGUAGE plpgsql AS $fn$
  DECLARE item RECORD;
  BEGIN
    FOR item IN SELECT child_id FROM bank_family WHERE (child_id=p_account OR guardian_id=p_account) AND allowance_next <= rb_today() ORDER BY child_id LOOP
      PERFORM rb_pay_allowance(item.child_id);
    END LOOP;
    PERFORM rb_accrue(p_account);
    FOR item IN SELECT id FROM scheduled_operation WHERE account_id=p_account AND status='AGENDADO' AND scheduled_date <= rb_today() ORDER BY scheduled_date,id LOOP
      PERFORM rb_run_schedule(item.id);
    END LOOP;
    FOR item IN UPDATE bank_bills SET overdue_notified=TRUE WHERE payer_id=p_account AND status='ABERTO' AND accepted AND due_date < rb_today() AND NOT overdue_notified
      RETURNING id,description,fine_pct,payer_id LOOP
      PERFORM rb_notify(item.payer_id,'BILL','Boleto vencido','"'||item.description||'" venceu. Agora tem multa de '||round(item.fine_pct,0)||'% e juros por dia de atraso.',item.id::text);
    END LOOP;
  END $fn$`,

  `CREATE OR REPLACE FUNCTION rb_sweep(p_limit INTEGER) RETURNS VOID LANGUAGE plpgsql AS $fn$
  DECLARE item RECORD;
  BEGIN
    FOR item IN
      SELECT DISTINCT due.account_id FROM (
        SELECT account_id FROM scheduled_operation WHERE status='AGENDADO' AND scheduled_date <= rb_today()
        UNION ALL SELECT child_id FROM bank_family WHERE allowance_next <= rb_today()
        UNION ALL SELECT payer_id FROM bank_bills WHERE status='ABERTO' AND accepted AND due_date < rb_today() AND NOT overdue_notified AND payer_id IS NOT NULL
        UNION ALL SELECT account_id FROM bank_savings_state WHERE next_payout <= rb_today()
      ) due JOIN bank_accounts a ON a.id=due.account_id AND a.deleted_at IS NULL ORDER BY due.account_id LIMIT p_limit
    LOOP PERFORM rb_settle(item.account_id); END LOOP;
  END $fn$`,

  // "Passar o tempo": aproxima os vencimentos de uma conta, como se os dias tivessem passado.
  `CREATE OR REPLACE FUNCTION rb_advance(p_account BIGINT, p_days INTEGER) RETURNS VOID LANGUAGE plpgsql AS $fn$
  BEGIN
    PERFORM rb_accrue(p_account);
    UPDATE bank_savings_state SET accrued_until=accrued_until-p_days, next_payout=next_payout-p_days WHERE account_id=p_account;
    UPDATE bank_bills SET due_date=due_date-p_days WHERE payer_id=p_account AND status='ABERTO';
    UPDATE scheduled_operation SET scheduled_date=scheduled_date-p_days WHERE account_id=p_account AND status='AGENDADO';
    UPDATE bank_family SET allowance_next=allowance_next-p_days WHERE child_id=p_account AND allowance_next IS NOT NULL;
    -- O que já aconteceu também fica no passado, senão o limite da semana não recomeça.
    UPDATE bank_transactions SET occurred_at=occurred_at - p_days * INTERVAL '1 day' WHERE account_id=p_account;
    PERFORM rb_settle(p_account);
  END $fn$`,
];

/** Ajustes de dados que rodam depois das funções. Também precisam poder rodar de novo. */
const DATA = [
  // Quem pode criar turma: quem digitou o código de professor (no cadastro ou depois).
  `ALTER TABLE bank_accounts ADD COLUMN IF NOT EXISTS can_teach BOOLEAN NOT NULL DEFAULT FALSE`,
  // Boleto apagado por quem emitiu: some da lista dele, mas o registro fica.
  `ALTER TABLE bank_bills ADD COLUMN IF NOT EXISTS issuer_hidden BOOLEAN NOT NULL DEFAULT FALSE`,
  `UPDATE bank_accounts SET can_teach=TRUE WHERE NOT can_teach AND (role='ADMIN' OR id IN (SELECT teacher_id FROM bank_classes))`,
  // A carteira da turma passou a ser a própria conta do aluno: o que estava na carteira separada vai para a conta.
  `DO $m$ DECLARE r RECORD; BEGIN
    FOR r IN SELECT m.id,m.member_id,m.wallet_id FROM bank_class_members m
      JOIN bank_accounts a ON a.id=m.member_id AND a.active AND a.deleted_at IS NULL
      JOIN bank_accounts w ON w.id=m.wallet_id AND w.role='WALLET'
      WHERE m.wallet_id<>m.member_id ORDER BY m.id LOOP
      IF EXISTS (SELECT 1 FROM bank_accounts WHERE id=r.wallet_id AND active AND deleted_at IS NULL) THEN
        PERFORM rb_accrue(r.wallet_id);
        UPDATE bank_accounts SET balance=balance+savings_balance,savings_balance=0,version=version+1 WHERE id=r.wallet_id;
        PERFORM rb_transfer(r.wallet_id,r.member_id,balance,'Carteira unida à conta','Carteira da turma','Conta pessoal','Saldo da carteira da turma')
          FROM bank_accounts WHERE id=r.wallet_id AND balance>0;
        UPDATE bank_bills SET payer_id=r.member_id WHERE payer_id=r.wallet_id;
        UPDATE bank_accounts SET active=FALSE,deleted_at=CURRENT_TIMESTAMP,customer_name='Carteira encerrada',version=version+1 WHERE id=r.wallet_id;
      END IF;
      UPDATE bank_class_members SET wallet_id=r.member_id WHERE id=r.id;
    END LOOP;
  END $m$`,
];

// Um preparo por banco de dados (o site usa um; os testes podem abrir vários).
const ready = new WeakMap<Sql, Promise<void>>();

/** Cria ou atualiza as tabelas e funções uma vez. Duas visitas ao mesmo tempo esperam a vez. */
export function ensureBankSchema(sql: Sql) {
  const known = ready.get(sql);
  if (known) return known;
  const job = (async () => {
    const exists = await sql.query(`SELECT to_regclass('bank_schema_version') IS NOT NULL AS ok`);
    if (exists[0]?.ok) {
      const rows = await sql.query(`SELECT version FROM bank_schema_version WHERE id=1`);
      if (Number(rows[0]?.version ?? 0) >= VERSION) return;
    }
    const steps: Step[] = [
      [`SELECT pg_advisory_xact_lock(734201)`],
      ...[...TABLES, ...FUNCTIONS, ...DATA].map((text): Step => [text]),
      [`INSERT INTO bank_schema_version(id,version) VALUES(1,$1::int) ON CONFLICT (id) DO UPDATE SET version=EXCLUDED.version`, [VERSION]],
    ];
    await sql.transaction(steps.map(([text, params]) => sql.query(text, params ?? [])));
  })().catch((cause) => { ready.delete(sql); throw cause; });
  ready.set(sql, job);
  return job;
}
