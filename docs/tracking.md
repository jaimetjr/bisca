# Tracking

Eight events, saved in our own database (table `app_events`). No third party.

- The app sends nothing in the EEA or UK. See `docs/compliance-decisions.md`.
- `install_id` is a random number per install. It is never linked to an account.
- Events wait on the phone while offline (up to 100, for up to 30 days).
- Rows older than 365 days are deleted by the server.

| Event | Details | Sent when |
|---|---|---|
| `app_open` | none | First use of the day |
| `first_choice` | `choice`: knows / new / sign_in | First-launch question answered |
| `game_start` | `game`, `mode`: ai / practice / online, `players`, `number` | Cards dealt |
| `game_end` | `game`, `result`, `seconds` | Score screen |
| `game_abandon` | `game`, `trick`, `reason`: left / background | Left the table, or left the app mid-game |
| `invite_shared` | none | Share sheet used |
| `invite_opened` | `found`: was the room still there | Invite page opened (counted by the server) |
| `invite_joined` | `via`: link / code | Entered a friend's room |

## Read these with care

- **`game_abandon` with `background` is a maybe.** The player may come back and
  finish. Count it only if the same `game` has no `game_end`. The query below does.
- **`invite_shared` is too high on Android.** Android reports "shared" even when
  the player closes the share sheet.
- **`invite_opened` counts visits, not people**, and includes Europe. The app
  events do not, so friends in Europe can open but never show as joined.
- **`number` = 1 means first real game.** Practice does not move it.
- **New players are those with a `first_choice`.** People who already had the app
  get an install id when they update, but never see that question. New players who
  arrive through an invite link skip the question too.

## Queries

Run them in Railway: Postgres, then the Data tab. Days are in Brazil time.

### Do new players finish a game?

This is the go/no-go for Release 2: at least 18 of the first 30.

```sql
with new_players as (
  select install_id, min(at) as joined, min(props->>'choice') as choice
  from app_events where name = 'first_choice'
  group by install_id order by joined limit 30
)
select n.choice,
       count(*) as players,
       count(*) filter (where exists (
         select 1 from app_events e where e.install_id = n.install_id and e.name = 'game_start')) as started,
       count(*) filter (where exists (
         select 1 from app_events e where e.install_id = n.install_id and e.name = 'game_end')) as finished
from new_players n group by n.choice;
```

### Where do they give up?

```sql
select trick, count(*) as games from (
  select distinct on (a.props->>'game') (a.props->>'trick')::int as trick
  from app_events a
  where a.name = 'game_abandon'
    and not exists (select 1 from app_events e
                    where e.name = 'game_end' and e.props->>'game' = a.props->>'game')
  order by a.props->>'game', a.at desc
) last_seen group by trick order by trick;
```

### Do they come back?

Counts only players who joined long enough ago to have had the chance.

```sql
with new_players as (
  select install_id, min(at at time zone 'America/Sao_Paulo')::date as day0
  from app_events where name = 'first_choice' group by install_id
), opens as (
  select distinct install_id, (at at time zone 'America/Sao_Paulo')::date as day
  from app_events where name = 'app_open'
), today as (select (now() at time zone 'America/Sao_Paulo')::date as d)
select count(*) filter (where day0 < d - 1) as day1_possible,
       count(*) filter (where day0 < d - 1 and exists (
         select 1 from opens o where o.install_id = n.install_id and o.day = day0 + 1)) as day1_back,
       count(*) filter (where day0 < d - 7) as day7_possible,
       count(*) filter (where day0 < d - 7 and exists (
         select 1 from opens o where o.install_id = n.install_id and o.day = day0 + 7)) as day7_back
from new_players n, today;
```

### Do invites work?

```sql
select name, props->>'found' as room_found, props->>'via' as via, count(*)
from app_events where name like 'invite_%' group by 1, 2, 3 order by 1, 2, 3;
```
