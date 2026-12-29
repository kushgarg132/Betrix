# Lamplight Redesign Implementation Plan

> **For agentic workers:** use superpowers:executing-plans. The tasks share styles and components, so run them in order, in one checkout.

**Goal:** every Betrix screen, on phones and computers, in the Lamplight look Kush approved.
**Architecture:** frontend only. The colour, type and shape tokens in `index.css` change first, so no screen is ever left in the old neon look; then each screen is rebuilt on them. `useGame`, `gameReducer` and all queries and mutations keep their behaviour. The lobby goes away: Home takes over what it did.
**Tech Stack:** what is installed now (React 18, Tailwind 4, framer-motion 12, Radix). No new dependencies.
**Spec:** the approved drawings in `docs/redesign/lamplight/` (made-up names and numbers), and `docs/superpowers/specs/2026-12-29-friends-club-design.md` for behaviour.

## Global Constraints

- Colours: ground `#0b0605`, side panel `#140d0b`, raised `#1a1210`, avatar `#241814`, warm panel `#2a1710`, cream `#f5ebdc`, muted `#b3a294`, rule `rgb(245 235 220 / .14)`, ember `#ff6b1a` with `#1a0b04` on it, oxblood `#c2321c`, card face `#f7f2e6`, card red `#b3261e`, card black `#17150f`.
- Ember is a fill, a line or a ring, never text. One ember button per screen. Nothing glows, pulses or flickers.
- Wins are cream with a plus sign and losses are muted with a minus sign. No green or red for results.
- Type: Gloock for headings and figures that matter, Geist for everything else, both from Google Fonts. Lining, tabular numbers.
- Shapes: buttons are pills, at least 44px high and 52px at the table; inputs radius 16; panels radius 20.
- Play money: no `$`, no casino words. Text is at least 12px and body text at least 14px. Contrast is at least 4.5:1.
- `prefers-reduced-motion` removes all movement. State must be clear without it and without colour.
- Works at 360x640, 390x844, 768x1024, 1024x768, 1440x900 and 844x390 (phone on its side), with no sideways scrolling.
- Leave `lib/googleRedirect.js` and `GoogleSignInButton.jsx` logic alone. Google returns to `/`, so Home must keep handling that.

## Builder's calls

- **React stays at 18, and Astryx is not added.** Astryx needs React 19. Kush's rules say to ask first, and this redesign does not need it.
- **Gloock, not Boska.** The approved drawings use Gloock.
- **Home replaces the lobby.** `/lobby` redirects to `/`. The menu is Home, Clubs, Profile, plus Admin for admins. `/clubs` is new: your clubs and "Start a club". Open tables become a section on Home, shown only when there are any.
- **Signed out, Home starts a night directly:** name, picture, "Start a night" signs you in as a guest and opens the blinds choice. Google sign-in stays below it.
- **"Pot" and "All in" only set the amount.** Only "Raise to N" sends it, so going all in takes two presses. On a computer, R moves to the slider and Enter there raises.
- **Your hand is named in the browser** (`lib/handName.js`). It is a label; the server still decides who wins.
- **You have no seat circle of your own.** Your cards sit at the near edge, and your chips are in the action panel, as drawn.
- **Reactions on phones** open from a button beside your cards as a small row over the table's lower edge, without opening the chat. On computers they are always visible in the side panel.
- **The admin page** gets the new colours and controls but no new layout.

## Review Focus

- Nine-letter names, 16-letter names and seven-figure chip counts at a full table on a 360px phone: nothing overlaps or is cut mid-number (task 3).
- You go all in for less than the call, or the smallest raise is your whole stack: labels and slider stay correct (task 4).
- Coming back from Google to `/` as a guest who is still signed in: the sign-in completes, and an error is shown rather than swallowed (task 5).
- An old `/lobby` link or home-screen shortcut still works (task 5).
- A club with no nights, a night where everyone broke even, and a night with no hand shown: no empty lamp, no zero-width bars, no division by zero (tasks 6 and 7).

## Tasks

### Task 1: Tokens and shared controls

**Files:** Modify `frontend/src/index.css`, `frontend/index.html`, `frontend/public/manifest.json`, `frontend/src/App.jsx` (toast style), every file in `components/ui/`, `components/layout/BottomSheet.jsx`, and every file that names a neon colour. Create `components/ui/figure.jsx`. Test: `components/ui/__tests__/theme.test.js`.

**Produces:**
- Colour names `background surface surface-elevated surface-warm text text-muted border ember ember-ink oxblood card-face card-red card-black`. `neon-*`, `chip-*`, `table-*`, `--glow-*`, `success` and `warning` are gone.
- `Button` variants: `default` (ember), `outline` (cream ring), `surface`, `ghost`, `danger` (oxblood fill, cream text), `link` (cream, underlined).
- `<Figure value={number} net />`: a number in Gloock; `net` adds the sign through `formatNet` and mutes losses.

- [ ] Write `theme.test.js`. It reads the files in `src/` and asserts that none outside the tests matches `/neon|glow|text-ember(?!-ink)/`, and it computes contrast from `index.css`: text and muted on all four surfaces, ember-ink on ember, cream on oxblood, each at least 4.5.
- [ ] Run `npx vitest run src/components/ui`. Expected: fails, listing the neon files.
- [ ] Change the tokens, fonts, `theme-color` and manifest colours (`#0b0605`), then the shared controls, then replace each old name where it is used. Active and selected states become a cream ring or underline.
- [ ] Run `npm test` and `npm run build`. Expected: both pass.
- [ ] Commit: `feat(ui): Lamplight colours, type and controls`.

### Task 2: Cards, and the name of your hand

**Files:** Create `lib/handName.js`; modify `components/poker/PokerCard.jsx`, `CommunityCards.jsx`, `lib/showdown.js`. Test: `lib/__tests__/handName.test.js`.

**Produces:**
- `handName(cards, board) -> string`: `''` without two cards. Before the flop it names a pair or the two ranks.
- `describeHand({ rank, highCards }) -> string`: the same wording for a server `HandResult`; `handName` ends in it.
- `<PokerCard card size="xs|sm|md|lg" faceDown fan />`: widths 32, 52, 84 and 110 (132 from `lg:`). `fan` puts the suit under the rank so it shows when cards overlap. `aria-label` is "Queen of spades".

- [ ] Write the tests with these exact results:

| Cards | Board | Name |
|---|---|---|
| Q♠ 9♠ | K♠ 10♥ 4♣ J♦ | Straight, king high |
| A♠ 2♥ | 3♣ 4♦ 5♠ K♠ K♥ | Straight, five high |
| K♠ K♥ | K♦ 4♣ 4♥ | Full house, kings over fours |
| K♠ K♥ | K♦ 4♣ 4♥ 4♠ 2♣ | Full house, kings over fours |
| A♥ 7♠ | A♣ 7♦ 6♠ 6♥ 2♣ | Two pair, aces and sevens |
| A♠ 2♠ | 5♠ 9♠ J♠ K♥ | Flush, ace high |
| 6♣ 6♦ | none | Pair of sixes |
| A♠ K♥ | none | Ace and king |
| A♠ K♥ | 2♣ 7♦ 9♠ | Ace high |

  Also royal flush, straight flush, four of a kind and three of a kind; and for five sample boards, the same result whatever the order of the cards.
- [ ] Run it. Expected: fails, module missing.
- [ ] Implement: count ranks over all cards, and find straights with the ace also low. Then rebuild the card.
- [ ] Run `npm test`. Commit: `feat(table): new cards, and your hand by name`.

### Task 3: The table

**Files:** Rewrite `TableScene.jsx`, `PlayerSeat.jsx`, `PotDisplay.jsx`, `ShowdownReveal.jsx`, `TurnRing.jsx`, `TableTopBar.jsx`; delete `PokerChip.jsx` if unused; modify `lib/seatLayout.js`, `pages/PokerTable.jsx`. Create `components/poker/HeroCards.jsx`, `lib/potHeat.js`. Test: `seatLayout.test.js`, `potHeat.test.js`, `TableScene.test.jsx`, `PokerTable.test.jsx`.

**Produces:**
- `seatLayout(seatCount, heroIndex, orientation)` still returns one entry per player index. The hero's entry is `null`; the others spread evenly from 104° left of the top to 104° right of it, clockwise from the hero. A watcher sees everyone on that arc.
- `potHeat(pot, bigBlind) -> 0..1`: `ln(1 + pot/bigBlind) / ln(101)`, capped at 1, and 0 when either is 0. The rim lights along the top half by that share, oxblood up to the top and ember after it.

- [ ] Write the tests: seats for 2 to 6 players and for a watcher, in order, inside the box, and none within 25% of the bottom centre; heat of 0, 1,450 at 100 (0.59) and 1,000,000 (1). In `TableScene`: the hero's cards appear once, a folded player reads "Folded", an all-in player "All in", an away player "Away", bots say "bot", and dealer and blinds have text labels.
- [ ] Run them. Expected: fail.
- [ ] Build from `phone-table.png` and `computer-table.png`: a round table on phones, an oval one from 1024px. Sizes come from the free space, so the table shrinks on short screens and the cards never slide under the panel.
- [ ] Showdown: the winner's name, the amount and `describeHand` replace the pot figure; the winning cards lift and the others dim. Your own win also warms the whole table. It stays 3 seconds or until tapped, as now.
- [ ] Movement: cards slide in from the top centre (250 ms), bets move to the pot at the end of a street (300 ms), the rim eases over 600 ms.
- [ ] Turn time: a ring around the player to act, and for you the line along the top of the action panel, with the seconds in words. Time bank says "Time bank".
- [ ] Run `npm test`, then check every size in Global Constraints with 2 and 6 players, 16-letter names and 1,250,000 chips.
- [ ] Commit: `feat(table): the lit table`.

### Task 4: Action panel, chat and host controls

**Files:** Rewrite `ActionBar.jsx`, `ChatDrawer.jsx`; restyle `HandHistory.jsx`, `HostPanel.jsx`, `AddBotButton.jsx`, `ConnectionPill.jsx`; create `components/poker/Reactions.jsx` (moved out of `ChatDrawer`, used by both). Test: `ActionBar.test.jsx`, `Reactions.test.jsx`.

- [ ] Move the browser stories (`life.py`, `night.py`, `club.py`, `liveclub.py`, the Google stand-in and `be.sh`) from the session scratch folder `/tmp/claude-1001/s/869664354729/scratchpad/betrix/` into `frontend/e2e/`, without keys or tokens, so they outlive the session.
- [ ] Write the tests: the slider and "Raise to N" are there as soon as it is your turn; "Half pot", "Pot" and "All in" change N and send nothing; "Raise to N" sends the difference to what you already bet; when N is your whole stack the button reads "All in N"; a short stack sees "Call all in N" and no raise; R focuses the slider, F and C act, and none of them act while typing. Keep every existing test for plans made before your turn, rebuy, sitting out and showing cards.
- [ ] Run them. Expected: the new ones fail.
- [ ] Build. The panel is part of the page flow, never an overlay. On phones: hand name and chips, Fold and Call, slider with the three amounts, Raise. From 1024px: one row, with F, C and R shown on the buttons.
- [ ] Side panel from 1024px: the last hand on top, then messages, reactions and the message box. On phones the same tabs open as a sheet.
- [ ] Run `npm test` and `npm run build`. Then play the local two-browser stories (`life.py`, `night.py`) against a real database.
- [ ] Commit: `feat(table): actions, chat and reactions in the new look`.
- [ ] **Release 1.** Deploy, then run `life.py` against the live site.

### Task 5: Home, menu, sign-in and invites

**Files:** Rewrite `pages/Home.jsx`, `Invite.jsx`, `JoinClub.jsx`, `NotFound.jsx`, `layout/TopBar.jsx`, `layout/BottomTabBar.jsx`, `auth/SignIn.jsx`, `lobby/CreateGameModal.jsx`, `lobby/GameCard.jsx`; create `components/ui/lamp.jsx`, `pages/Clubs.jsx`; delete `pages/GameLobby.jsx`, `lobby/EmptyLobbyState.jsx`; modify `App.jsx` and every `/lobby` link. Test: `Home.test.jsx` (takes over `GameLobby.test.jsx`), `Clubs.test.jsx`, `BottomTabBar.test.jsx`, `App.test.jsx`.

**Produces:** `<Lamp>{children}</Lamp>`: the lamp, its light and the lit surface, decorative (`aria-hidden`), with children standing in the light.

- [ ] Write the tests:
  - Signed out: a name enables "Start a night", which signs in as a guest and opens the blinds choice; a failed sign-in shows its message; there is a code box.
  - Signed in: live club tables first with "Join", your last night with its results, and open tables only when there are some.
  - Creating a table still opens it when the list refresh fails.
  - Returning from Google with a token while signed in as a guest signs in, and an error stays on screen.
  - `/lobby` lands on `/`. `/clubs` lists clubs, and offers Google sign-in to a guest.
- [ ] Run them. Expected: fail.
- [ ] Build from `phone-home.png` and `computer-home.png`. Start a night preselects 50/100, so it takes one more press. The invite shows who is at the table around a small lit table, then "Take a seat" and "Just watch".
- [ ] Run `npm test` and `npm run build`. Play `club.py` and an invite story locally.
- [ ] Commit: `feat(home): one home instead of a lobby`.

### Task 6: Club

**Files:** Rewrite `pages/Club.jsx`, `club/LiveTable.jsx`, `club/NightList.jsx`, `club/ClubNameForm.jsx`; create `components/club/Leaderboard.jsx`. Test: `Club.test.jsx`, `Leaderboard.test.jsx`.

**Produces:** `<Leaderboard rows />`: bars from a centre line, wins to the right in ember and losses to the left in brown, scaled to the largest result. Under 768px the bar sits under the name.

- [ ] Write the tests: the largest result fills its half; all zeros draws no bars; signs and "you" are in the text; a club with no nights explains what will appear. Keep the existing owner, member and confirm tests.
- [ ] Run them, build from `computer-club.png`, and run `npm test`. "Start tonight's game" is ember only when no table is open.
- [ ] Commit: `feat(club): leaderboard, nights and members in the new look`.

### Task 7: End of the night, profile and admin

**Files:** Rewrite `pages/Night.jsx`, `pages/Profile.jsx`, `auth/KeepResults.jsx`; restyle `pages/AdminPanel.jsx`. Test: `Night.test.jsx`, `Profile.test.jsx`.

- [ ] Write the tests: the best hand is named with `describeHand` and its cards are shown; with no best hand the lamp lights the winner's name instead; a new player's profile says what will appear rather than showing zeros. Keep the existing ones for "Play again", saving as a club and keeping a guest's results.
- [ ] Run them, build from `computer-night.png`, and run `npm test`. Your result comes first, then "Play again", at every size.
- [ ] Commit: `feat(night): the end of the night under the lamp`.
- [ ] **Release 2** (tasks 5 to 7). Deploy, then run `liveclub.py` and `life.py` against the live site.

### Task 8: Audit and finish

- [ ] Draw line illustrations with the hairline skill for: no clubs yet, no nights yet, table not found, page not found.
- [ ] Run the Unslop audit on every screen. Show Kush the findings, then fix spacing, colour, type, layout and copy, in that order. Run 21st `check` on the changed files.
- [ ] Check by keyboard only, with reduced motion, at 200% text size, and on 4x slowed-down CPU: an action at the table responds within 100 ms.
- [ ] Screenshots of every screen at 390, 768 and 1440 into `docs/redesign/after/`, replacing the neon ones.
- [ ] Rewrite `DESIGN.md` and the brand, platform and baseline parts of `PRODUCT.md`. Update the Betrix row in the host `CLAUDE.md`.
- [ ] Run all frontend tests and the build. Commit: `docs: Lamplight design system [skip ci]`.
- [ ] **Release 3.** Deploy, then run both live stories again.

## Each release

Run the tests and the build, push to `master` with `[skip ci]` in the last subject line, then deploy the frontend to Firebase from `frontend/`. The backend does not change. To undo a release, roll back to the previous version in Firebase Hosting.

## Done when

- Every screen matches its drawing, or the look it sets, at all six sizes.
- A signed-out visitor starts a night and has an invite link in under 30 seconds; someone with the link sits down in under 15.
- Both live stories pass with no console errors, and no old colour is left in the code.
