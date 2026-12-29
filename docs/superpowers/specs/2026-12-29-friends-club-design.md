# Betrix for friends: private nights and a standing club

Status: waiting for Kush's approval. Covers features and flow (stage 2). The visual redesign (stage 3) builds the screens and gets its own spec.

## Intent

Betrix is where a group of friends plays poker together. Tapping a link gets you to the table in seconds, and the group has a home it returns to: its members, its past nights and a running leaderboard.

**Decided by Kush:** the audience is friends; a standing club rather than one-off nights or tournaments; engine fixes, then features, then a from-scratch redesign with a direction he picks; chips stay play money.
Everything else here is a proposal.

## Goals

- From opening the app to a shared invite in under 30 seconds; from tapping an invite to sitting down in under 15, with no account.
- A night can run for hours, through locked phones and lost signal, without anyone losing a seat or chips.
- Every night ends with a recap, and a club keeps the results.

## Not in scope

- Real money, wallets, or chips that carry over between nights.
- Tournaments (blinds rising until one player is left). The night and club records leave room for them.
- Matching strangers, friend requests, direct messages, push notifications, native apps.
- More than one backend instance (the game locks are in-process).

It fails if a friend has to sign up before playing, if the table feels like a casino site, or if someone loses their night to a refresh.

## Approaches considered

| Approach | Trade-off |
|---|---|
| One-off nights | Simplest, but nothing brings the group back |
| **Standing club (chosen)** | More to build; gives the group a reason to return |
| Tournament nights | Clear ending, but early losers sit out |

## The journey

1. **Home.** Signed in: your clubs, with any live game on top. Otherwise: "Start a game" and "Enter a code".
2. **Start a game.** Choose the club (or none), stakes and bots. The table opens with its invite ready to share.
3. **Invite.** The link `/t/CODE` shows who is playing and the stakes. Pick a name and avatar, then "Take a seat" or "Just watch".
4. **Table.** Play, rebuy, chat, react.
5. **Recap.** The host ends the night, or it ends by itself. Shows results, best hand and biggest pot, with "Play again" and, for guests, "Keep my results".
6. **Club.** Members, nights, leaderboard, and "Start tonight's game".

The public lobby becomes a side page, "Open tables". New tables are private unless the host opens them.

## Behaviour

### Identity
- Sign-in lasts 30 days. Today it lasts 1 hour, which signs everyone out mid-night and costs guests their seat.
- Guests choose a name (2 to 16 characters) and one of 12 avatars. Both travel in the guest token, so there is still no user record. Two people with the same name at a table: the second gets a number.
- Bots get names from a fixed list and keep the BOT mark.
- "Keep my results": when a guest signs in with Google, the guest token is sent along and that guest's seat, results and memberships move to the account. Both tokens are verified, and a guest can be claimed once.

### Private tables
- Every table has a 6-character code without look-alike characters. Looking up a code is rate limited per IP.
- Private tables never appear in the open list. Opening a link no longer takes a seat by itself.
- Watchers see only what the table sees: no hole cards before showdown.

### Host
- The host is whoever created the table. If they leave, it passes to the person seated longest; never to a bot.
- The host can start, pause (after the current hand), change blinds (from the next hand), add or remove bots, remove a person, open the table to the public, and end the night. A removed person cannot rejoin that night.

### Chips
- Everyone buys in for 10,000 at any stakes, so results compare across nights.
- When you cannot cover the big blind you keep your seat and are offered a rebuy of 10,000. Rebuys are unlimited. No rebuy means you sit out.
- Leaving keeps your chips on the night's ledger. Coming back the same night returns the same chips, so leaving is not a free reset.
- Net result = final chips - all buy-ins.

### Auto options
Set before your turn and visible only to you. They run on the server, so a locked phone does not matter.

| Option | What it does | Cleared |
|---|---|---|
| Check / Fold | Checks if free, otherwise folds | After use or at hand end |
| Check | Checks if free, otherwise waits for you | When someone bets |
| Call N | Calls exactly N | When someone raises |
| Call any | Calls any amount, all-in included | After use or at hand end |
| Auto rebuy | Buys back in when you are out of chips | Stays until switched off |
| Sit out next hand | Finishes this hand, then sits out | When you return |

### Time and idle players
- 30 seconds a turn, then your time bank: 60 seconds a night, plus 10 every 10 hands, shown counting down.
- After two timeouts in a row you sit out. After 15 minutes sitting out your seat opens up and your chips stay on the ledger.

### Table life
- Six quick reactions, limited to one every 2 seconds.
- Winning because everyone folded: 5 seconds to show or hide your cards.
- Hand history: board, actions and result of every hand tonight. You see your own cards and any that were shown, never cards that were folded or mucked.

### Nights
- A night ends when the host ends it, when nobody is seated, or after 30 minutes without a hand. A hand in progress finishes first.
- The recap keeps start and end, hands, biggest pot, best hand, and per person: buy-ins, final chips, net, hands played and won.
- A night with fewer than two people is not saved to the club.

### Clubs
- Creating or joining a club as a member needs Google sign-in. Guests can play in its games and appear in that night's recap.
- After a night without a club, a signed-in host can "Save this group as a club", which adds that night and the signed-in players.
- Each club has a join link, which the owner can replace. The owner can rename the club, remove members, hand over ownership and delete the club. Members can leave.
- Leaderboard: total net, nights played, and best night; for all time or the last 30 days. Bots and unclaimed guests are left out.
- Only members can see a club's nights.
- Limits: 50 members a club, 10 clubs a person.

## How it is built (builder's calls)

- **Game** gains: code, clubId, hostUsername, visibility, paused, next blinds, ledger, removed usernames. The night is the life of one Game document.
- **New collections:** `clubs`, `nights` (one per finished game, unique by game id so ending twice is harmless), `hands` (kept 90 days, removed by a TTL index).
- Private data (auto options, hole cards) is stripped in the existing `publicCopy` / `getGameForPlayer` path; auto options reach only their owner.
- Every host and club action checks the caller on the server. Anything that changes a game runs under the existing per-game lock.
- The current idle clean-up and the "only bots left" close go through the same "end the night" step, so results are never dropped.
- Existing open tables are closed at release: they have no code, host or ledger.
- Backend first with tests, extending the random-hand test with rebuys, leaving, returning and auto options: chips on the table plus the ledger must always equal the buy-ins.

## Order

1. **Long nights:** 30-day sign-in, names and avatars, private codes, host controls, ledger, rebuy, idle players, time bank, auto options.
2. **Club:** nights and recap, clubs, leaderboard, keeping guest results.
3. **Table life:** watching, reactions, show or hide, hand history.

Each part is released on its own. The API lands first; the final screens arrive with the redesign. Part 1 also gets plain controls on today's table, so your group can use it straight away.

## Done when

- Two phones and a laptop play a private night of over an hour through the invite link, with a reload, a lost connection, a rebuy and someone leaving and coming back.
- The recap numbers match the ledger, and the club leaderboard matches its nights.
- A non-member, a watcher and a removed player are each refused what they should not see or do.
