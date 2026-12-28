# Bisca growth plan

Written 2026-12-24 against app 1.4.1. Approved the same day. No code has been written for it yet. Updated the same day with Play Console exports for Nov 24 – Dec 21.

## Context

Bisca needs new players, and needs them to still be there after day 7. This plan audits what exists, names the bottleneck, and picks one thing to build first. It rests on the code, the public store page and four weeks of Play Console data.

**The short version**

1. The main bottleneck is what happens right after install. 32 install clicks in four weeks, and only about 1 in 25 new devices shows up on day 7. Few visitors (118) is the second problem.
2. A big new feature is not the answer yet. Every new player meets a login form before a card, and nothing measures what happens next.
3. Build first: **"First hand in one tap"**, with basic measurement.
4. Next: repair the WhatsApp invite, which breaks exactly when the friend has to install the app.
5. Then, only if the data supports it: a daily challenge with a text result to share.

**Decided by the owner:** the 3 stays the 10-point card. Tracking goes to our own server.

---

## 1. Audit

### What exists

| Area | State | Where |
|---|---|---|
| Offline 1v1 and 2v2 vs bots | Works. 3 difficulty levels, bot personas | `app/game.tsx`, `shared/lib/brisca/ai-search.ts`, `opponents.ts` |
| Practice mode | Works, and is good. Hint button, plus a lesson after each trick | `coach.ts`, `trick-review.ts`, `app/game.tsx:490` |
| Tutorial | 5 static pages. You read, you never play | `components/Tutorial.tsx` |
| Online | Public and private rooms, 1v1 and 2v2, reconnect, rematch, AFK timer. Guests can play | `server/game-rooms.ts`, `app/online-lobby.tsx` |
| Invite link | Works if the friend already has the app | `app/online-lobby.tsx:100`, `app/join.tsx`, `server/lib/join-page.ts` |
| Stats, daily quests, achievements | Account only, with verified email | `app/stats.tsx`, `app/quests.tsx`, `app/achievements.tsx` |
| Languages | 12 in the app | `shared/i18n/translations.ts` |
| Store listings | Localized names are live for pt-BR, pt-PT, es, it, en. No promo video | public store page; copy in `store/listing.md` |
| Rating prompt | After a win, from the 3rd game | `shared/lib/review-gate.ts` |
| Crash reporting | Sentry, errors only | `app/_layout.tsx:34` |
| **Product analytics** | **None** | no SDK or event code in `app/`, `shared/`, `server/` |
| **Push notifications** | **None** | no `expo-notifications` |

### Half-built or unused

- **Reactions.** Not in the code. They sit in git stashes: a server-only version (`stash@{0}`) and an older full version (`stash@{2}`). The design doc says "implemented", which is misleading.
- **Leaderboard.** `GET /api/leaderboard` exists (`server/routes.ts:612`). No screen calls it.
- **Must-follow-suit rule.** The server supports it (`strictFollowSuit`). No screen offers it.
- **Remove Ads purchase.** The code exists, but no key is set in `eas.json`, so it stays hidden.
- **Browser version.** `npm run expo:static:build` calls `scripts/build.js`, which does not exist.
- **iOS.** Has a bundle ID, but no AdMob IDs in `eas.json` and no submit setup.

### Bugs that hurt growth

Found by reading the code, not by running it. Reproduce each before fixing.

1. **2v2 results are recorded wrong.** `app/game.tsx:512` and `:551` compare your score with everyone else's, *including your partner's*. Your team can win and you get a loss, or the reverse. This feeds stats, quests, achievements and the rating prompt.
2. **Changing any setting can switch the app to English.** `useSettings.ts` defaults the language to `en` and saves it along with any other change. On the next launch, `useLanguage.tsx:23` applies it. A Portuguese player who changes the difficulty comes back to an English app.
3. **Guests see errors.** Stats, quests and achievements call the server without a login and show a failure message. Those are 3 of the 4 icons at the top of home.
4. **A 60–60 draw is saved as a loss** (`app/game.tsx:515`).

### First launch to first finished game

| Step | What happens | Drop-off risk |
|---|---|---|
| 1 | Login form with email and password. "Continue as Guest" is the last item, in grey (`app/(auth)/login.tsx:221`) | **High.** Looks like an account is required |
| 2 | Home opens with a 5-page tutorial on top (`app/index.tsx:77`) | **High.** Reading before playing |
| 3 | Home: a guest warning, 4 icons, 2 play modes, practice, rules, ads | Medium. The best option for a beginner, Practice, comes third |
| 4 | Setup asks for name and mode (`app/setup.tsx`) | Medium |
| 5 | A 20-trick game at Medium difficulty | Medium for beginners |
| 6 | Score, then a full-screen ad on Play Again *or* Menu, even after the first game and after practice (`app/game.tsx:848`) | **High.** The first reward is an ad |

Best case is 4 taps before the first card. Reading the tutorial makes it 8. In Europe, an ad-consent form can also appear at launch.

---

## 2. Diagnosis

**Main bottleneck: the first session and first week.** Low traffic comes second. The first version of this plan said acquisition; the Console data changed that.

**Play Console, Nov 24 – Dec 21, 2026 (28 days)**

| Number | Value | Previous 28 days |
|---|---|---|
| Store visitors | 118 | about 130 |
| Install clicks | 32 | about 51 |
| Click rate, all | 27% | about 39% |
| Click rate, Play explore | 24% (23 of 96) | about 39% (48 of 122) |
| Click rate, ads and referrals | 41% (9 of 22) | about 38% (3 of 8) |
| Visitors from Play search | 0 | not in the export |
| 7-day device retention | 0 on 26 of 27 days, 1 on Dec 14 | not in the export |

**What it says**

- **Installs do not stick.** One day out of 27 shows anybody on day 7. That is roughly 1 device in 25. The sample is tiny: the true rate could be up to about 20%, and Google counts only people who return on that exact day.
- **More traffic would not fix that.** Doubling visitors at this rate adds about one lasting player a month.
- **The store page is average, not broken.** 27% against a peer median of 28–31%.
- **But explore clicks fell from about 39% to 24%.** That is probably more than chance. The cause is unknown: a listing change, or Play showing the app to a different audience.
- **Search brings nobody.** Explore and referrals add up to all 118 visitors. The app ranks for "bisca" (below), but that rank produced no visits.
- **The installed base is flat, and it is Brazil.** 58 devices on Nov 26, 61 on Dec 23. On Dec 23: Brazil 56, Italy 3, United Kingdom 1, United States 1. About as many devices leave as arrive.

Search positions on 2026-12-24, from the store's search page, not logged in:

| Search | Country | Position |
|---|---|---|
| bisca | Portugal | 5 |
| bisca | Brazil | 9 |
| bisca jogo de cartas | Portugal | 4 |
| bisca jogo de cartas | Brazil | 6 |
| briscola | Italy | not in the 29 results |
| brisca | Spain | not in the 30 results |

The public rooms list was empty when checked, so "play online" probably means waiting alone.

**What is still unknown:** *why* people leave. The first-launch path is bad by inspection, but only events or watching people can prove it is the cause.

### Owner's answers (2026-12-24)

- **The store listing did not change in November.** So the explore drop did not come from an edit. Play probably showed the app to a different audience. Leave the listing alone and check again in 4 weeks.
- **No testers are available.** One person tried the app on the emulator: no big problems, but the login wall got in the way. One person is a hint, not proof.
- **Still useful, not blocking:** uninstalls for the last 30 days (Statistics → user loss).

### Minimum events

Sent to our own server with a random install ID. No name, email, IP or ad ID is stored.

| Event | Answers |
|---|---|
| `app_open` (once a day) | Day 1 / day 7 return |
| `first_choice` (knows the game / new) | Who installs |
| `game_start` (mode, game number) | Do they reach a game |
| `game_end` (result, seconds) | Do they finish |
| `game_abandon` (trick number) | Where they quit |
| `invite_shared` | Do people invite |
| `invite_opened` (server side) | Do friends click |
| `invite_joined` | Do friends arrive |

**Privacy:** a stored install ID is pseudonymous, not anonymous. In Europe it probably needs consent. So start **outside the EEA and UK only**, and update the privacy policy and Play data-safety form before release. The country totals confirm it: 56 of 61 installed devices are in Brazil, so skipping Europe hides about 4 devices.

---

## 3. Initiatives

Effort follows the code: **S** = a few files, **M** = several files plus tests or server work, **L** = new platform or native work.

### 1. First hand in one tap: build first

- **What:** remove the login wall. First launch shows one question: "Do you know how to play?" **Yes** starts a 1v1 game. **No** starts Practice, with hints on. Login moves to a button on home.
- **Also:** the 8 events, the bugs above, and no full-screen ad during a player's first 3 games.
- **Metric:** share of new installs that finish a game.
- **How it helps:** keeps players already paid for in effort. It does not bring new ones by itself.
- **Effort:** M. `app/_layout.tsx` (AuthGuard), `app/index.tsx`, `app/game.tsx`, `useInterstitialAd.ts`, plus one events endpoint and table.
- **Depends on:** nothing.
- **Main risk:** the login guard also handles invites and email verification. Breaking either is worse than the wall.
- **Failed if:** after 4 weeks or 30 tracked installs, whichever comes first, fewer than 60% finish a game. At about 32 install clicks a month, waiting for exactly 30 could take too long.

### 2. WhatsApp invite that survives an install: second

- **What works today:** the link opens a page with "Open in app" and "Get the app".
- **What breaks when the friend has no app:**
  - The Play link carries no room code, so it is lost during install.
  - The host is in WhatsApp, so their connection may drop. Two minutes after it does, the room is deleted (`LOBBY_DISCONNECT_GRACE_MS`).
  - The friend then meets the login wall.
  - The link has no preview tags, so WhatsApp shows a bare link.
- **Fix:**
  - Pass the room code through the Play install referrer (`expo-application`).
  - Keep private rooms alive for 15 minutes.
  - Add preview tags to the join page.
  - Add Android App Links, so the link opens the app directly.
  - If the room is gone, offer "create a room and invite back".
- **Metric:** friends who join per 10 invites shared.
- **How it helps:** the only idea here that brings players for free. Each pair brings its own opponent, so it works with 2 people online.
- **Effort:** M. **Depends on:** #1. Preview tags and room lifetime are server-only and also help today's app.
- **Main risk:** the referrer can arrive empty. The room code must stay visible as a fallback.
- **Failed if:** after 30 shared invites or 6 weeks, fewer than 1 in 6 leads to a friend joining. Fewer than 10 shares in that time is also a failure: nobody wants to invite.

### 3. Daily challenge: third, conditional

- **What:** everyone gets the same deal, once a day, 1v1 against a bot. Works offline and as a guest.
- **Why it is cheaper than it looks:** `createGameState` already accepts a seeded shuffle, and `rng.ts` has the generator.
- **The catch:** bots play with random choices and a time limit, so the same deal plays differently per phone. Seed the bot, and replace the time limit with a fixed amount of thinking.
- **Metric:** day-7 return. **Effort:** M. **Depends on:** events from #1.
- **Main risk:** a daily habit needs people who already like the game. With no rivals, compare against the bot, not an empty leaderboard.
- **Failed if:** fewer than 1 in 5 who play one daily play another within 7 days.

### 4. Shareable result: text only, inside #3

- **What:** a short message with score and link, using the share sheet already in the app.
- **Reject the image card.** It needs a new native library, and "I beat a bot 74–46" is not worth forwarding. A daily score friends can try to beat is.
- **Metric:** link visits per 10 shares. **Effort:** S. **Depends on:** #3.
- **Main risk:** nobody shares. **Failed if:** under 1 share per 20 dailies.

### 5. Store listing: maintenance, not a project

- **Challenge:** this is mostly done. Localized names are live, and the click rate is close to the peer median.
- **The explore drop was not caused by an edit:** the listing did not change in November.
- **Still worth doing:** the 30-second promo video (script in `store/promo-video.md`), and first screenshots that say "no sign-up" once that is true.
- **Skip:** A/B tests (too few visitors) and more languages.
- **Metric:** store clicks per visitor. **Effort:** S. **Depends on:** #1 for the "no sign-up" claim.
- **Main risk:** polishing copy instead of finding players. **Failed if:** no change after 6 weeks.

### 6. Hand-recruit 20 players: on hold, no testers available

- **Status:** the owner has nobody to watch. The events in Release 1 take over that job, so they cannot be cut from it.
- **Smaller version:** one honest post in a Brazilian card-game community asking for feedback, where its rules allow it. Best done after Release 1, so nobody new meets the login wall.
- **Original idea:** watch 5 people who never saw the app play their first game, and say nothing. Then invite 15 more.
- **Metric:** how many play again the next day without being asked.
- **How it helps:** at this size, 20 real players are a big jump, and 5 observed games teach more than any dashboard.
- **Effort:** S. **Depends on:** nothing.
- **Main risk:** friends are polite. Watch what they do, not what they say.
- **Failed if:** fewer than 5 of 20 play on a second day. Then the game is the problem, not the marketing.

### 7. New interactive tutorial: rejected as a separate build

Practice mode already teaches by playing. The problem is that new players are sent to 5 pages of text instead. #1 fixes that by routing. Reconsider if "new to the game" players finish far less often than the others.

### 8. Regional rules and iOS: rejected for now

- **Regional rules:** the owner decided the 3 stays at 10.
  - Italy already uses this scoring, so it needs no variant.
  - **The disagreement, on record:** [Pagat](https://www.pagat.com/aceten/bisca.html) and [Wikipedia](https://en.wikipedia.org/wiki/Bisca_(card_game)) give the 10 points to the 7 in Bisca, and neither lists a Bisca variant with the 3. A Brazilian review of a rival with 500k+ downloads complains that its maker "doesn't know the rules of Bisca" and refers to the 7.
  - Brazil and Portugal are the only places the app ranks, although search brought no visits in the last four weeks. With no recruits to ask, reopen this only if a player raises it, for example in a store review.
- **iOS:** L. A yearly developer fee, new ad IDs, a new review process and a second platform to support. It multiplies a funnel nobody has measured. Reconsider at 1,000 monthly active Android players, or if several invited friends turn out to have iPhones.

---

## 4. Decision

### Build first: "First hand in one tap"

**Runner-up: the WhatsApp invite.** It is the better growth idea, because it brings new people. It still goes second:

1. **Every invited friend goes through the first launch.** Fixing the invite first sends them to a login form.
2. **Without events, nobody will know if the invite worked.**
3. **An invite is spent once.** A friend who hits a wall will not try twice.
4. **It helps every install**, not only invited ones.

**The honest weakness:** it brings in nobody new. Recruiting by hand was meant to cover that, but no testers are available. New players will have to come from the invite in Release 2 and from one community post after Release 1.

### Roadmap

Each release is scoped for 1–2 weeks of evenings. If one runs over, cut scope, not testing.

**Now, no app release**
- Server only: preview tags on the join page, and 15-minute private rooms.

**Release 1 — 1.5.0: First hand**
- No login wall, one question, straight into a game.
- 8 events outside Europe (cannot be cut: nobody is available to watch players), with privacy policy and data-safety form updated first.
- Fix 2v2 results, draws, the language reset and the guest error screens.
- No full-screen ad in the first 3 games. This reduces ads.
- Point the app at `biscagame.com` instead of the Railway address. This was already waiting for the next build.
- *Cut first if late:* the guest error screens.

**Release 2 — 1.6.0: Invite a friend**
- Room code survives the install. App Links. "Create a room and invite back".
- *Go if:* at least 60% of tracked installs finish a game, judged after 4 weeks or 30 installs. If not, fix that first.

**Release 3 — 1.7.0: Daily deal**
- Same deal for everyone, a local streak, and a text result to share.
- *Go if:* players finish games but do not come back. If installs are still the problem, spend this slot on invites and recruiting.

**Older apps:** all server changes are additive. `MIN_APP_VERSION` stays unset. Deploy the server before each app release.

### Not doing

| Not doing | Why |
|---|---|
| Changing the 3 = 10 rule | Owner's decision. Conditions to reopen are in #8 |
| iOS | Doubles the work before the funnel is proven |
| Reactions | Need two people online, and there are rarely two. Keep the stash |
| Public matchmaking, ranked play, leaderboard | An empty list looks like a dead game |
| Bots posing as people in online rooms | Dishonest, and players notice |
| Free-text chat | Moderation risk |
| Push notifications | Nothing worth announcing yet. Reconsider after the daily deal |
| Image result card | New native library for something few will share |
| Browser version | Would let friends play without installing, but the build is broken and not deployed. Reconsider if invites are opened but not installed |
| More languages, or tuning for Italy and Spain search | Not visible there for the main terms, against established rivals. Only 3 installed devices are in Italy |
| More ads or paid advantages | Against the constraints, and pointless at this size |

---

## Verification

**This document:** after saving, `git status` shows only `docs/growth-plan.md`.

**Release 1, when it is approved and built:**
- Fresh install, no network: a card is playable after one tap.
- Invite link, both with and without an account: still lands in the right room.
- Unverified account: still sent to email verification.
- 2v2 where the partner scores more than you: saved as a win.
- Phone in Portuguese, change difficulty, restart: still Portuguese.
- App 1.4.1 against the new server: create, join and rematch still work.
- `npm test`, `npm run lint` and `npx tsc --noEmit` pass.
