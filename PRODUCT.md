# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

On phones first, and on computers. It can be added to the home screen of a phone.

## Users

People who play poker with friends they already know, mostly on phones, some on a computer. Bots fill empty
seats. A night can last hours, so everything has to stay comfortable to read.

## Product Purpose

Betrix is a play-money Texas Hold'em table for a group of friends. One person starts a night and sends a link, the
others sit down in seconds, and at the end everyone sees who won. A club keeps every night of the same group and adds
the results up on a leaderboard. There is no real-money path: everyone sits down with the same chips, and chips have no
cash value.

## Positioning

A private poker night by link, with no account needed to sit down, that a group can come back to every week.

## Operating Context

- Sign-in: Google or guest. A guest needs a name and a picture. Their results move to their Google account the first
  time they sign in with it.
- Core loop: Home (start a night, or join one by link or code) → Table → Night (the recap, with "Play again") → Club
  (leaderboard, nights, members). Clubs need a Google account.
- Real-time updates arrive over a GraphQL WebSocket subscription
  (`GameUpdateType`: `PLAYER_JOINED, GAME_STARTED, CARDS_DEALT,
  ROUND_STARTED, COMMUNITY_CARDS, PLAYER_ACTION, GAME_ENDED, CHAT_MESSAGE`).
  Showdown data arrives inside `GAME_ENDED` (`{ game, winners, bestHand }`),
  not a separate update type.
- Admins get an extra panel for table/game moderation.

## Capabilities and Constraints

- Frontend: React 18 (Vite), Apollo Client 4 (GraphQL), Tailwind CSS 4,
  Framer Motion, Radix UI.
- Backend: Java 21 / Spring Boot 3.5, GraphQL-only API (no REST beyond
  actuator health), MongoDB, JWT auth.
- Dark theme only. Works from 360px up, on tablets and computers, and on a phone held sideways.
- Play money only: amounts must never be shown with a `$` sign; chip amounts
  are plain numbers, in full below a million.
- Minimum readable text size is 12px; no arbitrary sub-12px text anywhere.

## Brand Commitments

Name: Betrix. Look: Lamplight, a dark room with one lamp over the table (see `DESIGN.md`). Voice: plain and warm, the
way a friend who hosts would say it. No exclamation marks, no casino talk.

## Evidence on Hand

Screenshots of every screen at 390, 768 and 1440px are in `docs/redesign/after/`, the approved drawings in
`docs/redesign/lamplight/`, and the app before any redesign in `docs/redesign/before/`. Browser stories that play whole
nights with several people are in `frontend/e2e/`.

## Product Principles

1. Play money, always — no `$`, no real-money/casino-gambling cues, no
   cashier/wallet framing anywhere in copy or visuals.
2. Phone first. A computer gets its own layout, not a stretched phone.
3. The light is a signal. Ember marks the one thing to do, or what is live now; everything else stays quiet.
4. No fabricated trust signals — no fake stats, testimonials, or numbers not
   backed by real data.
5. Legible over loud. Contrast, 12px and up, and calm screens come before effect.

## Accessibility & Inclusion

WCAG AA (4.5:1) contrast is required for text tokens against surface
backgrounds. Touch targets at least 44px; table action buttons at least
48px tall. All motion/animation must be disabled under
`prefers-reduced-motion`.
