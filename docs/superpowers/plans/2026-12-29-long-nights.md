# Long Nights Implementation Plan (part 1 of the friends club)

> **For agentic workers:** use superpowers:executing-plans. The tasks share files, so run them in order, in one checkout.

**Goal:** a group of friends can play a private night of several hours without anyone losing a seat, a name or chips.
**Architecture:** the night is the life of one `Game` document. New state lives on `Game` and `Player`; every change runs under the per-game lock through `GameService`. Private player state never leaves in a broadcast.
**Tech Stack:** Java 21, Spring Boot 3.5 GraphQL, MongoDB; React 18, Apollo 4, Tailwind 4. No new dependencies.
**Spec:** `docs/superpowers/specs/2026-12-29-friends-club-design.md`

## Global Constraints
- Sign-in 30 days. Guest name 2 to 16 characters, 12 avatars. Code: 6 characters, no look-alikes, lookups rate limited.
- Buy-in 10,000 at any stakes, rebuy 10,000, unlimited. Net = chips - buy-ins.
- Turn 30 s; time bank 60 s a night, +10 s every 10 hands. Two timeouts in a row sit you out; seat opens after 15 minutes out.
- A night ends by host, when nobody is seated, or after 30 minutes without a hand.
- Host checks on the server. Host never passes to a bot. No `$`, no text under 12px, touch targets 44px.

## Review Focus
- Rebuy tapped twice: the second must be refused, not charged (task 2).
- Leaving mid-hand and returning before it ends: same seat, no second buy-in (task 2).
- Auto option set, then the bet changes before the turn: "Call N" and "Check" must wait for the player (task 4).
- Host leaves mid-hand: someone can still start the next hand (task 3).
- Reveal at showdown must not reveal auto options (task 4).

## Tasks

### 1. Identity
`JwtTokenProvider` (`app.jwt.expiration-days`, `generateGuestToken(username, GuestProfile)`, `guestProfile(token)`), `GuestProfile(String name, String avatar)` with validation, `guestLogin(name, avatar)`, `me` for guests, bot names, numbered duplicate names.
Tests: `GuestProfileTest`, `JwtTokenProviderTest`, join tests.

### 2. Ledger, rebuy, sitting out
`LedgerEntry {name, avatar, buyIns, chips}`; `Game.ledger` keyed by username; `Game.removePlayer` writes chips back; `GameLifecycleService.rebuy(gameId, playerId)`; sit out mid-hand applies to the next hand; `GameHandService.startNewHand` order: ending, paused, blinds, sit-outs, rebuys, expired seats, deal.
Tests: `NightTest`; the random-hand test gains rebuys, leaving and returning: seated chips + ledger chips = all buy-ins.

### 3. Private tables and host
`Game.code`, `hostUsername`, `publicTable`, `paused`, `ending`, `removedUsernames`; `GameHostService` with `start`, `setPaused`, `setBlinds`, `removePlayer`, `setPublic`, `endNight`, all taking the caller's username; `tableByCode(code): TablePreview`; `games` lists public tables plus the caller's own; `TABLE_CLOSED` update; idle close.
Tests: `GameHostServiceTest`, `TableCodeTest`.

### 4. Auto options
`AutoAction {NONE, CHECK_FOLD, CHECK, CALL, CALL_ANY}`; `AutoPlayService.setAction/setPreferences/onGameUpdate`; private `AUTO_OPTIONS` update.
Tests: `AutoPlayServiceTest`.

### 5. Time bank and idle players
`GameLifecycleService.useTimeBank` moves the deadline and announces it; the scheduler counts timeouts.
Tests: `GameSchedulerTimeoutTest`.

### 6. Plain controls on today's table
Guest name and avatar on Home, code entry, `/t/:code` invite page, share button, host menu, auto options and rebuy in the action bar, time bank label, table-closed message.
Tests: `ActionBar`, `Invite`, `gameReducer`. Then a browser run with two people, and release.
