-- Contact form: abuse limits (anti-flood) and a retention rule.
-- Safe to run more than once. Run in the Supabase SQL Editor.

-- 1. Length limit for the subject (name, email and message already have limits).
alter table public.contact_messages
  drop constraint if exists contact_messages_subject_check;
alter table public.contact_messages
  add constraint contact_messages_subject_check
  check (subject is null or length(subject) <= 200);

-- 2. Rate limit: at most 3 messages per email per hour, 30 per hour in total.
create or replace function public.limit_contact_message_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.contact_messages
      where lower(email) = lower(new.email)
        and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'Too many messages. Please try again later.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.contact_messages
      where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many messages. Please try again later.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

drop trigger if exists contact_messages_rate_limit on public.contact_messages;
create trigger contact_messages_rate_limit
before insert on public.contact_messages
for each row execute function public.limit_contact_message_rate();

-- 3. Retention: the admin can delete messages, and one call removes
--    closed messages older than 6 months. Run it by hand now and then:
--      select public.purge_old_contact_messages();
grant delete on public.contact_messages to authenticated;

drop policy if exists "Admin can delete contact messages" on public.contact_messages;
create policy "Admin can delete contact messages"
on public.contact_messages
for delete
to authenticated
using (lower(auth.email()) = 'admin@jojistats.com');

create or replace function public.purge_old_contact_messages()
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  removed integer;
begin
  delete from public.contact_messages
  where status = 'closed'
    and coalesce(updated_at, created_at) < now() - interval '6 months';
  get diagnostics removed = row_count;
  return removed;
end;
$$;

revoke all on function public.purge_old_contact_messages() from public, anon;
grant execute on function public.purge_old_contact_messages() to authenticated;
