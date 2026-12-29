# Table Life Implementation Plan (part 3 of the friends club)

> **For agentic workers:** use superpowers:executing-plans. The tasks share files, so run them in order, in one checkout.

**Goal:** friends can watch, react, show a winning bluff, and look back at every hand.
**Architecture:** `Game.handLog` collects the actions of the current hand. `HandHistoryService` listens for `GameEndedEvent` and saves one `Hand` per hand with everyone's cards; what a reader may see is decided when it is read. Watching uses the existing public view (`game(id)` and the public stream) without a seat.
**Tech Stack:** as part 1. No new dependencies.
**Spec:** `docs/superpowers/specs/2026-12-29-friends-club-design.md`

## Global Constraints
- Hands are kept 90 days (TTL index).
- You see your own cards and any that were shown, never cards that were folded or mucked.
- Six quick reactions, one every 2 seconds.
- Watchers see only what the table sees. Someone the host removed cannot watch.
- Usernames never leave the server in a hand.

## Builder's calls
- Show or hide: hidden unless the winner taps "Show your cards". The offer ends when the next hand starts, which is five seconds later unless the host has paused.
- Reactions are short words rather than emoji. Only seated players chat and react.
- Watching needs a name, like sitting down, so the table is never open to the anonymous.
- History pages by 20 hands. During the night: everyone at the table or watching. Afterwards: whoever can open the recap.

## Review Focus
- A winner who did not show must not leak through history, a watcher's view or the stored event (task 1).
- A second tap, someone else's tap, or a tap after the next deal shows nothing (task 1).
- A failed history write must not stop the pot from being paid (task 1).
- A guest who signs in keeps seeing their own cards in old hands (task 1).
- A removed player cannot watch or read hands during that night (task 2).

## Found on the way
- Someone removed during a hand could reload and stay: `joinGame` cleared "leaving" before it looked at the removed list. Fixed, and their screen now leaves at once.

## Tasks
- [x] 1. Hand history and showing cards: `HandAction`, `HandPlayer`, `Hand`, `HandRepository`, `HandHistoryService`; `HandHistoryTest`.
- [x] 2. API: `hands(gameId, before)`, `showCards(gameId)`, `react(gameId, reaction)`, removed people refused in `game` and `gameUpdated`; `TableLifeResolverTest`.
- [x] 3. Plain screens: "Just watch" on the invite, a watcher's table, reactions, "Show your cards", the hand list at the table and on the recap.
