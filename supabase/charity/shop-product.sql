-- صنف اشتراك «نظام الجمعيات» في كتالوج المتجر (مشروع الموقع rrerwhhxrjyzmnnjsfev، لا مشروع Neon):
-- وسيط تلر على خادم حروف يقرأ السعر من هنا — هذا هو المبلغ الذي يُخصم فعلاً.
-- غيّر السعر هنا وفي public/charity/config.js (plan.price) و src/lib/v2.ts معاً.
insert into public.shop_products (sku, slug, title, price_sar, active, files)
values ('charity-year', 'charity-year', 'اشتراك نظام الجمعيات — سنة', 799, true, '[]'::jsonb)
on conflict (sku) do update set title = excluded.title, price_sar = excluded.price_sar, active = true;
