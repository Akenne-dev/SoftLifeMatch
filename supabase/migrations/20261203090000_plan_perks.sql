-- Say exactly what each paid plan gives, now that those perks are real.
update public.subscription_plans set
  description = 'Premium gifts to send, and your support keeps the app free for everyone.',
  features = '["Everything in Free","2 of each everyday premium gift with every payment: Birthday surprise, Fireworks, Personalised card and Harmattan glow","Valid for 30 days, renew any time"]'::jsonb
where code = 'PLUS';

update public.subscription_plans set
  description = 'Every premium gift, plus a faster verification review.',
  features = '["Everything in Plus","3 of every premium gift with every payment, including the Luxury bouquet and Romantic gift box","Priority verification review: your selfie is checked first","Valid for 30 days, renew any time"]'::jsonb
where code = 'PREMIUM';
