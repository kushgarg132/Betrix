---
name: Betrix
description: Play-money poker among friends, set as a dark room with one lamp over the table.
colors:
  background: "#0b0605"
  surface: "#140d0b"
  surface-elevated: "#1a1210"
  surface-warm: "#2a1710"
  seat: "#241814"
  border: "rgb(245 235 220 / 0.14)"
  border-strong: "rgb(245 235 220 / 0.24)"
  text: "#f5ebdc"
  text-muted: "#b3a294"
  ember: "#ff6b1a"
  ember-ink: "#1a0b04"
  oxblood: "#c2321c"
  loss: "#6a5449"
  card-face: "#f7f2e6"
  card-red: "#b3261e"
  card-black: "#17150f"
typography:
  display: { fontFamily: "Gloock, Georgia, serif", fontWeight: 400 }
  body: { fontFamily: "Geist, system-ui, sans-serif", fontWeight: "400 to 600" }
rounded: { control: "9999px", field: "1rem", panel: "1.25rem" }
spacing: { touch-min: "44px", action-min: "52px" }
---

# Design system: Lamplight

A dark room, one lamp, and the people you know round the table. The light falls on what is being played, and
everything else stays quiet. The tokens live in `frontend/src/index.css`; this file says how to use them.
Finished screens are in `docs/redesign/after/`, the approved drawings in `docs/redesign/lamplight/`.

## Colour

- **Warm blacks** step up for depth: `background`, `surface`, `surface-elevated`, `surface-warm`. A hairline
  (`border`, `border-strong`) marks an edge. There are no coloured shadows and no blurred backdrops.
- **Ember** is a fill, a line or a ring, never the colour of a letter. One filled ember button per screen: the
  thing you most likely came to do. A running game takes it over from "Start a night".
- **Cream** marks what is chosen: a ring round the selected blind, an underline under the open tab.
- **Oxblood** is for danger and errors: a filled button, or a bar beside cream text. On the table rim it is the
  first half of the heat line.
- **Loss** is the bar of someone who lost. Lost amounts are muted text, not red.
- Every pair of text and surface reaches 4.5 to 1. `components/ui/__tests__/theme.test.js` checks this, and fails
  on old colour names, catch-all transitions, blurred backdrops and heavy type.

## Logo

- The **mark** is the B of the wordmark with its lower half lit in ember, on `background`. `public/icon.svg` is the
  master for home screens (the B stays inside the round crop), `public/favicon.svg` the larger cut for browser tabs.
  The PNGs are made from these two with `rsvg-convert`.
- The **wordmark** is `<Wordmark>`: cream Gloock outlines with the dot of the i in ember. That dot is a light, the one
  place ember touches a word. Never retype the name in a header, add a glow, or put words such as "betting" beside it.

## Type

- **Gloock** (`font-display`) for names, headings and amounts. `.figure` adds lining, tabular numbers.
- **Geist** for everything you read or press, at weights 400, 500 and 600. Nothing under 12px.
- Gloock's plus and minus are hairlines, so `<Figure net>` sets the sign in Geist.
- The smallest cards, in the chat panel, set their letters in Geist because Gloock breaks up there.
- Sentence case everywhere. No full stop on a heading, label, button or notice of one sentence.
- Chips are plain numbers, in full below a million. Never a currency sign.

## The table

`TableScene` fills whatever box it is given. Positions are in percent of the box and sizes in em, so nothing slides
under the action panel. There are three shapes, chosen by the shape of the screen: `portrait`, `landscape`, and
`short` for a phone on its side.

- The **rim** shows how big the pot is: it fills with oxblood, then ember. When you win, the table lights up.
- Friends sit on an arc: picture, name, chips, and in words what they are doing. The bet stands under the chips on
  a phone and on the felt on a computer. It never covers a picture. On an upright phone the dealer and blind marks
  sit on the outer side of the picture.
  Six-figure bets are short there (125K), and long names take two lines. Someone watching a full upright table sees
  the fifth and sixth player below the board.
- When two people win different pots, the result says who won what. "Split" is for a shared pot only.
- Your turn is an ember line along the top of the action panel. Someone else's is a ring round their picture.
- The name of your hand is always in the panel. Winning cards rise with an ember ring and the rest go dim.

## The lamp and the drawings

- `<Lamp>` hangs over one thing per screen: the cards on Home, the best hand of a night, a club you may join.
- Empty and missing things get a line drawing (`components/ui/empty.jsx`): cream lines on black with one ember mark
  that says where to look. They are Hairline figures at rest, saved as plain SVG in `src/assets/`.

## Controls

- `Button`: `default` (ember), `surface` (quiet), `outline` (chosen), `ghost`, `danger`, `link`. 44px high, 52px for
  main actions. A press darkens it at once, before the server answers.
- A field is 52px high, the same as the button beside it.
- `Dialog` on a computer, `BottomSheet` on a phone. Both hold the keyboard and give it back when they close.
- Groups of buttons wrap instead of squeezing, so they still work at 200% text.
- Icons are lucide, 20px in the open and 16px in dense lists.

## Motion

Movement explains something: a card is dealt, a bet lands, a sheet comes up. It takes 150 to 300 ms, eases out and
never bounces. The lamp fades up once per page. With reduced motion set, everything stands still.
`frontend/e2e/keys.py` checks that, and that a move at the table answers within 100 ms on a slow processor.

## Sound

Only at the table, and only for what happened there: cards, chips, a knock for a check, a fold, your turn, the last
five seconds, a win. Made in code (`src/lib/sounds.js`), dry and quiet like the real things; two warm bells are the
only notes. On by default, with Mute in the bar above the table. A hidden tab only rings for your turn. Nothing is
told by sound alone.

## Layout

Content starts on the line under the wordmark, 20px from the edge on a phone and 64px on a computer. Lists are
rows between hairlines, not cards. Phones get the tab bar, computers the links at the top; the table has neither.

## The owner's page

`/admin` answers two questions: is Betrix being used, and is a table stuck. It counts, names tables and can close one;
it never shows anyone's cards. The API checks the admin role itself, hiding the link is not the protection.
