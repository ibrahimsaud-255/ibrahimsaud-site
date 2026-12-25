-- إصدار عرض سعر من النظام مباشرة (بلا فتح اللوحة) + رابط خاصّ للعميل.
-- quote_issue: يُنادى من جلسة كلود عبر موصل Supabase فقط (لا صلاحيّة لـanon ولا authenticated).
-- quote_public: ما يفتحه العميل برمز عشوائيّ (صفحة /quote/). quote_link: زرّ «رابط العميل» في اللوحة.
create table if not exists public.quote_links (
  sale_id    text primary key,
  owner      uuid not null,
  state_id   uuid not null references public.app_state(id),  -- للمالك أكثر من صفّ، والحيّ واحد
  token      text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  ref        text unique,            -- مفتاح يمنع إصدار العرض مرّتين
  doc        jsonb,                  -- نسخة ما أُصدر من خارج اللوحة، يحفظها من الضياع
  contact    jsonb,
  created_at timestamptz not null default now()
);
alter table public.quote_links enable row level security;
create policy quote_links_owner on public.quote_links for select to authenticated using (owner = auth.uid() and owner = public.pp_owner_uid());
revoke all on public.quote_links from anon, authenticated;
grant select on public.quote_links to authenticated;

-- اللوحة تحفظ كلّ بياناتها كتلة واحدة وآخر حفظ يغلب. فلو كانت مفتوحة وقت الإصدار لمسحت العرض.
-- هذا المشغّل يعيد كلّ عرض لم تره اللوحة بعد (ليس في apiSeen)، ولا يعيد ما حذفه المالك بنفسه.
create or replace function public.app_state_keep_quotes() returns trigger
language plpgsql security definer set search_path = public as $$
declare q record; seen jsonb := coalesce(new.data->'apiSeen', '[]'); s jsonb; mx int; i int;
begin
  if not exists (select 1 from quote_links l where l.state_id = new.id and l.doc is not null and not seen ? l.sale_id) then return new; end if;
  for q in select * from quote_links l where l.state_id = new.id and l.doc is not null and not seen ? l.sale_id order by (l.doc->>'number')::int loop
    s := coalesce(new.data->'sales', '[]');
    if not exists (select 1 from jsonb_array_elements(s) x where x->>'id' = q.sale_id) then
      -- لوحة قديمة أعطت الرقم نفسه لعرض آخر: العرض الصادر يحتفظ برقمه والآخر يأخذ التالي
      i := null;
      select (ord - 1)::int into i from jsonb_array_elements(s) with ordinality t(x, ord) where x->>'number' = q.doc->>'number' limit 1;
      if i is not null then
        select max(n) into mx from (select (x->>'number')::int n from jsonb_array_elements(s) x union all select (l.doc->>'number')::int from quote_links l where l.state_id = new.id and l.doc is not null) z;
        s := jsonb_set(s, array[i::text, 'number'], to_jsonb(mx + 1));
      end if;
      new.data := jsonb_set(new.data, '{sales}', s || jsonb_build_array(q.doc));
    end if;
    if q.contact is not null and not exists (select 1 from jsonb_array_elements(coalesce(new.data->'contacts', '[]')) x where x->>'id' = q.contact->>'id') then
      new.data := jsonb_set(new.data, '{contacts}', coalesce(new.data->'contacts', '[]') || jsonb_build_array(q.contact));
    end if;
    seen := seen || to_jsonb(q.sale_id);
  end loop;
  select max((x->>'number')::int) into mx from jsonb_array_elements(new.data->'sales') x;
  new.data := jsonb_set(jsonb_set(new.data, '{apiSeen}', seen), '{counters,sale}', to_jsonb(greatest(mx, coalesce((new.data#>>'{counters,sale}')::int, 0))));
  return new;
end $$;
create trigger app_state_keep_quotes before update of data on public.app_state for each row execute function public.app_state_keep_quotes();

-- select quote_issue('{"ref":"tamooh","client":"…","city":"…","phone":"…","email":"…","brandId":"huroof_est","days":14,"items":[{"desc":"","details":"","price":0}],"notes":"…{TOTAL}…"}');
create or replace function public.quote_issue(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st app_state; l quote_links; c jsonb; cnew jsonb; n int; sid text := 'q' || encode(extensions.gen_random_bytes(8), 'hex'); d date := (now() at time zone 'Asia/Riyadh')::date; doc jsonb; its jsonb; tax boolean;
begin
  if coalesce(trim(p->>'client'), '') = '' or jsonb_array_length(coalesce(p->'items', '[]')) = 0 then raise exception 'العميل والبنود مطلوبة'; end if;
  select * into st from app_state where owner = pp_owner_uid() order by jsonb_array_length(coalesce(data->'sales', '[]')) desc, updated_at desc limit 1 for update;
  if st.id is null then raise exception 'لا توجد بيانات للنظام'; end if;
  if p->>'ref' is not null then
    select * into l from quote_links where ref = p->>'ref';
    if found then return jsonb_build_object('existing', true, 'id', l.sale_id, 'number', l.doc->'number', 'token', l.token); end if;
  end if;
  if p->>'brandId' is not null and not exists (select 1 from jsonb_array_elements(st.data#>'{settings,brandProfiles}') b where b->>'id' = p->>'brandId') then raise exception 'تصميم غير موجود: %', p->>'brandId'; end if;
  select x into c from jsonb_array_elements(coalesce(st.data->'contacts', '[]')) x where lower(trim(x->>'name')) = lower(trim(p->>'client')) limit 1;
  if c is null then
    cnew := jsonb_build_object('id', 'c' || encode(extensions.gen_random_bytes(8), 'hex'), 'name', trim(p->>'client'), 'type', 'عميل', 'phone', coalesce(p->>'phone', ''), 'email', coalesce(p->>'email', ''), 'company', '', 'vat', '', 'address', '', 'city', coalesce(p->>'city', ''), 'website', '', 'logo', '', 'notes', '',
      'stageKey', coalesce(p->>'stageKey', 'quoted'), 'stageDate', d::text, 'value', 0, 'nextAction', '', 'nextDate', '', 'log', '[]'::jsonb);
    c := cnew;
  end if;
  select jsonb_agg(jsonb_build_object('desc', x->>'desc', 'details', coalesce(x->>'details', ''), 'qty', coalesce((x->>'qty')::numeric, 1), 'price', (x->>'price')::numeric, 'discount', coalesce((x->>'discount')::numeric, 0))) into its from jsonb_array_elements(p->'items') x;
  select greatest(coalesce((st.data#>>'{counters,sale}')::int, 0), coalesce(max((x->>'number')::int), 0)) + 1 into n from jsonb_array_elements(coalesce(st.data->'sales', '[]')) x;
  tax := coalesce((st.data#>>'{settings,vat,enabled}')::boolean, false);
  doc := jsonb_build_object('id', sid, 'number', n, 'client', trim(p->>'client'), 'contactId', c->>'id', 'clientVat', coalesce(c->>'vat', ''), 'date', d::text, 'expiry', (d + coalesce((p->>'days')::int, 14))::text, 'items', its,
    'discType', coalesce(p->>'discType', 'none'), 'discVal', coalesce((p->>'discVal')::numeric, 0), 'notes', coalesce(p->>'notes', ''), 'notesAuto', false, 'templateId', 'blank', 'depositPct', coalesce((p->>'depositPct')::numeric, 100),
    'brandId', coalesce(p->>'brandId', st.data#>>'{settings,defaultBrandId}'), 'status', 'draft', 'vat', tax, 'vatRate', 15, 'salesperson', coalesce(st.data#>>'{settings,salesperson}', ''), 'paidDate', '', 'payments', '[]'::jsonb, 'payUrl', '', 'payQr', '');
  insert into quote_links(sale_id, owner, state_id, ref, doc, contact) values (sid, st.owner, st.id, p->>'ref', doc, cnew) returning * into l;
  update app_state set data = data, updated_at = now() where id = st.id;   -- المشغّل يضيف العرض والعميل والعدّاد
  return jsonb_build_object('id', sid, 'number', n, 'token', l.token, 'total', (select sum((x->>'qty')::numeric * (x->>'price')::numeric) from jsonb_array_elements(its) x));
end $$;

create or replace function public.quote_link(p_id text) returns text
language plpgsql security definer set search_path = public as $$
declare t text; sid uuid;
begin
  if auth.uid() is null or auth.uid() <> pp_owner_uid() then raise exception 'غير مصرّح'; end if;
  select a.id into sid from app_state a, jsonb_array_elements(a.data->'sales') x where a.owner = auth.uid() and x->>'id' = p_id order by a.updated_at desc limit 1;
  if sid is null then raise exception 'العرض غير محفوظ بعد'; end if;
  insert into quote_links(sale_id, owner, state_id) values (p_id, auth.uid(), sid) on conflict (sale_id) do nothing;
  select token into t from quote_links where sale_id = p_id; return t;
end $$;

-- ما يُطبع على العرض فقط، من بياناته الحاليّة في النظام. المحذوف والملغى لا يُفتح.
create or replace function public.quote_public(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('doc', x - 'payments' - 'salesperson' - 'pricingRef',
    'contact', (select jsonb_build_object('id', c->'id', 'name', c->'name', 'phone', c->'phone', 'email', c->'email', 'city', c->'city', 'address', c->'address', 'company', c->'company', 'vat', c->'vat', 'logo', c->'logo') from jsonb_array_elements(a.data->'contacts') c where c->>'id' = x->>'contactId' limit 1),
    'settings', (select jsonb_object_agg(k, a.data#>array['settings', k]) from unnest(array['brand','owner','email','phone','currency','salePrefix','iban','bankName','accName','bankLogo','quoteDefaults','defaultBrandId','companyV2']) k where a.data#>array['settings', k] is not null)
      || jsonb_build_object('vat', (a.data#>'{settings,vat}') , 'brandProfiles', (select jsonb_agg(b) from jsonb_array_elements(a.data#>'{settings,brandProfiles}') b where b->>'id' = coalesce(x->>'brandId', a.data#>>'{settings,defaultBrandId}'))))
  from quote_links l join app_state a on a.id = l.state_id cross join lateral jsonb_array_elements(coalesce(a.data->'sales', '[]')) x
  where length(p_token) >= 30 and l.token = p_token and x->>'id' = l.sale_id and coalesce(x->>'status', '') not in ('cancel', 'rejected') limit 1
$$;
revoke all on function public.quote_issue(jsonb), public.quote_link(text), public.quote_public(text), public.app_state_keep_quotes() from public, anon, authenticated;
grant execute on function public.quote_link(text) to authenticated;
grant execute on function public.quote_public(text) to anon, authenticated;
