-- Requests made before the one-connection rule could outlive it: a pair already
-- connected as dating still saw an older friend request (or the reverse), which
-- could never be accepted. Clear every request of the other kind between people
-- who are connected now.
delete from public.likes l
using public.matches m
where m.ended_at is null
  and m.user_a = least(l.from_user, l.to_user)
  and m.user_b = greatest(l.from_user, l.to_user)
  and m.mode <> l.mode;
