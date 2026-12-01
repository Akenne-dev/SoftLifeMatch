-- =============================================================================
-- * Ten interest topics (thirteen merged into ten).
-- * Love DNA is six questions, all of which are answered.
-- * Names, bios and prompt answers start with a capital letter.
-- =============================================================================
update public.interests set category = 'Travel & outdoors' where category in ('Outdoors', 'Travel');
update public.interests set category = 'Sports & fitness' where category in ('Fitness', 'Sports');
update public.interests set category = 'Social & values' where category in ('Social', 'Values');

update public.love_dna_questions
set active = key in ('weekend', 'communication', 'love_languages', 'conversation', 'commitment', 'values');

update public.profiles set display_name = upper(left(display_name, 1)) || substr(display_name, 2)
where left(display_name, 1) <> upper(left(display_name, 1));
update public.profiles set bio = upper(left(bio, 1)) || substr(bio, 2)
where bio is not null and left(bio, 1) <> upper(left(bio, 1)) and bio !~* '^(https?:|www\.)';
update public.profile_prompts set answer = upper(left(answer, 1)) || substr(answer, 2)
where left(answer, 1) <> upper(left(answer, 1)) and answer !~* '^(https?:|www\.)';
