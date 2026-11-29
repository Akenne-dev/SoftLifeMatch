-- Nigerian locations are now chosen by state, so map the earlier city values.
update public.profiles set city = case lower(city)
    when 'port harcourt' then 'Rivers' when 'ibadan' then 'Oyo' when 'benin city' then 'Edo'
    when 'abeokuta' then 'Ogun' when 'uyo' then 'Akwa Ibom' when 'calabar' then 'Cross River'
    when 'jos' then 'Plateau' when 'owerri' then 'Imo' when 'ilorin' then 'Kwara' when 'warri' then 'Delta'
    else city end
  where country_code = 'NG' and city is not null;

update public.activities set city = case lower(city)
    when 'port harcourt' then 'Rivers' when 'ibadan' then 'Oyo' when 'benin city' then 'Edo'
    when 'abeokuta' then 'Ogun' when 'uyo' then 'Akwa Ibom' when 'calabar' then 'Cross River'
    when 'jos' then 'Plateau' when 'owerri' then 'Imo' when 'ilorin' then 'Kwara' when 'warri' then 'Delta'
    else city end
  where country_code = 'NG';

-- The app is open to people everywhere. "Same country only" is now something a
-- person switches on, not the default (it was never asked during onboarding).
alter table public.user_preferences alter column same_country_only set default false;
update public.user_preferences set same_country_only = false where same_country_only;
