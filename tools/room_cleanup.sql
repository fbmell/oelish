-- Ølish: slet glemte "Smag sammen"-rum automatisk. Køres én gang i Supabase → SQL Editor (det gør ikke noget at køre den igen).
-- Et rum er en række i oelish_sync med data.kind = 'rum' (js/room.js). Appen regner selv et rum for lukket efter 24 timer.
-- Synkdata (kælder, vurderinger …) røres ikke: de har aldrig kind = 'rum', og de har altid feltet 'cellar', som et rum aldrig har.

create extension if not exists pg_cron;

-- Hver time, 17 minutter over. Findes jobbet allerede, bliver det erstattet.
select cron.schedule('oelish-slet-glemte-rum', '17 * * * *', $$
  delete from public.oelish_sync
  where data->>'kind' = 'rum'
    and not (data ? 'cellar')
    and created < now() - interval '24 hours'
$$);

-- Kontrol: én linje med jobbets navn og active = true.
select jobname, schedule, active from cron.job where jobname = 'oelish-slet-glemte-rum';

-- Slå det fra igen:  select cron.unschedule('oelish-slet-glemte-rum');
-- Se de seneste kørsler:  select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
