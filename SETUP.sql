-- SMART SOLUTIONS: Run this script in Supabase SQL Editor.
-- Create an admin user separately in Authentication > Users.
-- Never expose the service_role key in browser code.

create extension if not exists pgcrypto;

create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  site_name text not null default 'Smart Solutions',
  hero_headline text not null default 'Technology that moves you forward.',
  hero_description text not null default 'Discover practical software and digital tools designed to make your everyday work easier.',
  logo_url text,
  payment_qr_url text,
  updated_at timestamptz not null default now()
);

insert into public.site_settings(id) values (1) on conflict (id) do nothing;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  selling_price numeric(12,2) not null default 0 check (selling_price >= 0),
  offer_price numeric(12,2) not null default 0 check (offer_price >= 0),
  image_url text,
  drive_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.hero_slides (
  id uuid primary key default gen_random_uuid(),
  title text,
  media_url text not null,
  media_type text not null default 'image' check (media_type in ('image','video')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null default upper(substr(encode(gen_random_bytes(8),'hex'),1,10)),
  product_id uuid references public.products(id),
  product_name text not null,
  customer_name text not null,
  phone text not null,
  email text,
  utr text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  download_url text,
  created_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;
alter table public.products enable row level security;
alter table public.hero_slides enable row level security;
alter table public.feedback enable row level security;
alter table public.orders enable row level security;

-- Public visitors can read only published content.
drop policy if exists "Public read site settings" on public.site_settings;
create policy "Public read site settings" on public.site_settings for select to anon, authenticated using (true);
drop policy if exists "Public read active products" on public.products;
create policy "Public read active products" on public.products for select to anon, authenticated using (is_active = true);
drop policy if exists "Public read active slides" on public.hero_slides;
create policy "Public read active slides" on public.hero_slides for select to anon, authenticated using (is_active = true);

-- Authenticated admin operations. Restrict who can authenticate using Supabase dashboard controls
-- and keep admin accounts private; for production, add an admin-role table/claim check.
drop policy if exists "Authenticated manage settings" on public.site_settings;
create policy "Authenticated manage settings" on public.site_settings for all to authenticated using (true) with check (true);
drop policy if exists "Authenticated manage products" on public.products;
create policy "Authenticated manage products" on public.products for all to authenticated using (true) with check (true);
drop policy if exists "Authenticated manage slides" on public.hero_slides;
create policy "Authenticated manage slides" on public.hero_slides for all to authenticated using (true) with check (true);
drop policy if exists "Authenticated read feedback" on public.feedback;
create policy "Authenticated read feedback" on public.feedback for select to authenticated using (true);
drop policy if exists "Public submit feedback" on public.feedback;
create policy "Public submit feedback" on public.feedback for insert to anon, authenticated with check (
  length(name) between 1 and 100 and length(phone) between 10 and 13 and length(message) between 1 and 2000
);
drop policy if exists "Authenticated manage orders" on public.orders;
create policy "Authenticated manage orders" on public.orders for all to authenticated using (true) with check (true);
drop policy if exists "Public submit order" on public.orders;
create policy "Public submit order" on public.orders for insert to anon, authenticated with check (
  status = 'pending' and download_url is null and
  length(customer_name) between 1 and 100 and
  length(phone) between 10 and 13 and
  length(utr) between 1 and 100
);

-- Secure public order submission: returns only the generated order code.
-- The browser cannot select or read the private orders table.
create or replace function public.create_public_order(
  p_product_id uuid,
  p_product_name text,
  p_customer_name text,
  p_phone text,
  p_email text,
  p_utr text
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_code text;
begin
  if length(trim(p_customer_name)) not between 1 and 100
     or length(trim(p_phone)) not between 10 and 13
     or length(trim(p_utr)) not between 1 and 100
     or length(trim(p_product_name)) not between 1 and 150 then
    raise exception 'Please check the required order details.';
  end if;
  insert into public.orders(product_id, product_name, customer_name, phone, email, utr)
  values (p_product_id, trim(p_product_name), trim(p_customer_name), trim(p_phone), nullif(trim(p_email),''), trim(p_utr))
  returning order_code into new_code;
  return new_code;
end;
$$;
revoke all on function public.create_public_order(uuid,text,text,text,text,text) from public;
grant execute on function public.create_public_order(uuid,text,text,text,text,text) to anon, authenticated;

-- Public order check returns only the result fields, not customer personal details or UTR.
create or replace function public.check_order_status(p_order_code text)
returns table(order_code text, product_name text, status text, download_url text)
language sql
security definer
set search_path = public
as $$
  select o.order_code, o.product_name, o.status,
         case when o.status = 'approved' then o.download_url else null end
  from public.orders o
  where o.order_code = upper(trim(p_order_code))
  limit 1;
$$;
revoke all on function public.check_order_status(text) from public;
grant execute on function public.check_order_status(text) to anon, authenticated;

-- Public asset bucket for website images/QR/media. Database write permissions remain authenticated-only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-assets','site-assets',true,52428800,
  array['image/jpeg','image/png','image/webp','image/svg+xml','video/mp4','video/webm'])
on conflict (id) do update set public = true;

drop policy if exists "Public view site assets" on storage.objects;
create policy "Public view site assets" on storage.objects for select to anon, authenticated using (bucket_id = 'site-assets');
drop policy if exists "Authenticated upload site assets" on storage.objects;
create policy "Authenticated upload site assets" on storage.objects for insert to authenticated with check (bucket_id = 'site-assets');
drop policy if exists "Authenticated update site assets" on storage.objects;
create policy "Authenticated update site assets" on storage.objects for update to authenticated using (bucket_id = 'site-assets') with check (bucket_id = 'site-assets');
drop policy if exists "Authenticated delete site assets" on storage.objects;
create policy "Authenticated delete site assets" on storage.objects for delete to authenticated using (bucket_id = 'site-assets');
