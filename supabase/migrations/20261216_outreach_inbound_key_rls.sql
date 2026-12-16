-- Defence in depth: anon/authenticated already have no access to schema outreach_private.
-- Only public.outreach_record_reply (SECURITY DEFINER, owned by postgres = table owner) reads this table,
-- and RLS does not apply to the table owner, so enabling RLS with no policies changes nothing for it.
alter table outreach_private.inbound_key enable row level security;
revoke all on outreach_private.inbound_key from anon, authenticated;
