-- PROPOSED, NOT APPLIED. Owner-gated (database change): apply only on Zac's go-ahead, after a
-- fresh read-only preimage of events_app_check and a scratch test. Nothing here has been run.
--
-- Adds 'finance' to the closed `app` vocabulary of fawxzzy_analytics.events so the Open click on
-- the live Fawxzzy Finance card (data-analytics-app="finance") is recorded instead of rejected.
-- Fail-closed: the historical constraint must match exactly before it is replaced. No table,
-- data, grant, RLS policy or other constraint is touched. `product` stays web/fitness/mazer.
--
-- Order of operations (home session): 1. apply this SQL, 2. deploy the first-party-analytics edge
-- function (its source already accepts app=finance). Function first would turn Finance Open
-- clicks into 503s until the SQL is applied. Rollback: 20261229150000_first_party_analytics_finance_app.rollback.sql

begin;

set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $migration$
declare
  v_relation oid;
  v_definition text;
  v_constraint_count integer;
  v_constraint_validated boolean;
  v_expected_definition text := $expected$CHECK (((app IS NULL) OR (app = ANY (ARRAY['fitness'::text, 'mazer'::text]))))$expected$;
  v_expected_with_array_cast text := $expected$CHECK (((app IS NULL) OR (app = ANY ((ARRAY['fitness'::text, 'mazer'::text])::text[]))))$expected$;
  v_expected_array_cast text := $expected$CHECK (((app IS NULL) OR (app = ANY (ARRAY['fitness'::text, 'mazer'::text]::text[]))))$expected$;
begin
  v_relation := to_regclass('fawxzzy_analytics.events');

  if v_relation is null then
    raise exception using
      errcode = '55000',
      message = 'Hold analytics app migration: expected fawxzzy_analytics.events is absent.';
  end if;

  lock table fawxzzy_analytics.events in access exclusive mode;

  if to_regclass('fawxzzy_analytics.events') is distinct from v_relation then
    raise exception using
      errcode = '55000',
      message = 'Hold analytics app migration: analytics events relation changed during preflight.';
  end if;

  select count(*), min(pg_get_constraintdef(c.oid)), bool_and(c.convalidated)
    into v_constraint_count, v_definition, v_constraint_validated
    from pg_constraint as c
   where c.conrelid = v_relation
     and c.conname = 'events_app_check'
     and c.contype = 'c';

  if v_constraint_count <> 1 then
    raise exception using
      errcode = '55000',
      message = format(
        'Hold analytics app migration: expected exactly one events_app_check; found %s.',
        v_constraint_count
      );
  end if;

  if v_constraint_validated is not true then
    raise exception using
      errcode = '55000',
      message = 'Hold analytics app migration: events_app_check is not validated.';
  end if;

  if v_definition not in (
    v_expected_definition,
    v_expected_with_array_cast,
    v_expected_array_cast
  ) then
    raise exception using
      errcode = '55000',
      message = format(
        'Hold analytics app migration: unexpected events_app_check definition: %s',
        v_definition
      );
  end if;
end;
$migration$;

alter table fawxzzy_analytics.events
  drop constraint events_app_check;

alter table fawxzzy_analytics.events
  add constraint events_app_check
  check (app is null or app in ('fitness', 'mazer', 'finance'));

commit;
