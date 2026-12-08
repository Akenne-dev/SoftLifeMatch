-- Profile frames are bought with real money through Paystack, not SoftCash.
alter table public.payments add column if not exists item_key text;
