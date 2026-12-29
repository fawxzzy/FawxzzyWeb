-- PROPOSED rollback for 20261229150000_first_party_analytics_finance_app.sql. NOT APPLIED.
-- Restores the historical app vocabulary (fitness, mazer). Refuses to run while any row carries
-- app = 'finance', so no recorded event is silently invalidated or deleted; remove or export
-- those rows first (owner decision), then re-run.

begin;

set local lock_timeout = '5s';
set local statement_timeout = '30s';

do $rollback$
begin
  lock table fawxzzy_analytics.events in access exclusive mode;

  if exists (select 1 from fawxzzy_analytics.events where app = 'finance') then
    raise exception using
      errcode = '55000',
      message = 'Hold analytics app rollback: rows with app = finance exist; export them first.';
  end if;
end;
$rollback$;

alter table fawxzzy_analytics.events
  drop constraint events_app_check;

alter table fawxzzy_analytics.events
  add constraint events_app_check
  check (app is null or app in ('fitness', 'mazer'));

commit;
