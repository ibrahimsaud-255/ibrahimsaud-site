-- «الموسم»: مدير المتجر (صلاحيّة perms.store تمنحها الإدارة لمشرف أو اثنين) — يضيف الأصناف ويعدّلها من «جوّالي»
-- والرواتب: settings.salary = {on, amount, days:[0..6 الأحد=0], time:'HH:MM', stage:'', label} تدفعها مهمّة /cron في api.ts
-- يُطبَّق بعد season-wallet.sql:  node scripts/sql.mjs staging -f db/season-store.sql

-- صنف من جوّال مدير المتجر: إضافة (بلا id) أو تعديل (بـid) — الخادم يتحقّق من الصلاحيّة والموسم والحدود
create or replace function season_staff_item(p_code text, p_pin text, p_item jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare s seasons; st season_staff; it season_items; nm text := btrim(coalesce(p_item->>'name', '')); pr int; sk int; img text := btrim(coalesce(p_item->>'img', ''));
begin
  select * into s from seasons where upper(code) = upper(btrim(p_code)) limit 1;
  select * into st from season_staff where season_id = s.id and pin = btrim(p_pin) and active limit 1;
  if st.id is null then raise exception 'رمز المشرف غير صحيح'; end if;
  if coalesce((st.perms->>'store')::boolean, false) = false then raise exception 'إدارة المتجر لمدير المتجر فقط'; end if;
  if length(nm) not between 2 and 80 then raise exception 'اكتب اسم الصنف'; end if;
  begin pr := (p_item->>'price')::int; exception when others then pr := null; end;
  if pr is null or pr not between 1 and 100000 then raise exception 'السعر من ١ إلى ١٠٠٠٠٠ عملة'; end if;
  begin sk := nullif(p_item->>'stock', '')::int; exception when others then sk := null; end;
  if sk is not null and sk < 0 then sk := 0; end if;
  if img <> '' and img !~ ('^site-media/' || s.org_id || '/season/[A-Za-z0-9._-]+$') and img !~ '^lib:shop/[a-z0-9-]+$' then img := ''; end if;   -- أو صورة من المكتبة الجاهزة (season/shop/)
  if p_item ? 'id' and coalesce(p_item->>'id', '') <> '' then
    update season_items set name = nm, price = pr, stock = sk, emoji = left(coalesce(p_item->>'emoji', ''), 8), description = left(coalesce(p_item->>'d', ''), 300),
      image_url = case when p_item ? 'img' then img else image_url end, active = coalesce((p_item->>'on')::boolean, true)
    where id = (p_item->>'id')::uuid and season_id = s.id returning * into it;
    if it.id is null then raise exception 'الصنف غير موجود'; end if;
  else
    insert into season_items(org_id, season_id, name, price, stock, emoji, description, image_url, active, sort)
    values (s.org_id, s.id, nm, pr, sk, left(coalesce(p_item->>'emoji', ''), 8), left(coalesce(p_item->>'d', ''), 300), img, true,
      coalesce((select max(sort) + 1 from season_items where season_id = s.id), 0)) returning * into it;
  end if;
  return jsonb_build_object('ok', true, 'item', jsonb_build_object('id', it.id, 'n', it.name, 'p', it.price, 's', it.stock, 'img', it.image_url, 'd', it.description, 'e', it.emoji, 'on', it.active));
end $$;
revoke all on function season_staff_item(text, text, jsonb) from public, anonymous, authenticated;

-- الرواتب المدفوعة: سجلّ لكلّ دفعة (لعرضها في الإدارة ومنع التكرار مع season_push_log)
create index if not exists season_coins_reason_idx on season_coins(season_id, reason);
