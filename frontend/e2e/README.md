# Browser stories

Real browsers playing whole evenings against a real backend. Needs Python with `playwright`, `pyjwt` and `cryptography`.

| Story | What it plays |
|---|---|
| `life.py` | Invite, watch, show cards, reactions, hand history, remove a friend, recap |
| `night.py` | Plans made before your turn, raise, all in, rebuy, blinds change, pause, leave and return |
| `club.py` | Google sign-in, a club, its night, keeping a guest's results, play again |
| `keys.py` | Keyboard only, reduced motion, and how fast a move answers on a slow processor. Run it on a production build, `vite preview --port 3000` |
| `sounds.py` | What each player hears, mute, and how loud every sound is. Needs the dev server, not a build |
| `liveclub.py` | A short night and play again, safe to run on the live site |

Against the live site: `python3 life.py https://betrix-b3c24.web.app`. The same for `liveclub.py`.

On this machine:

```bash
(cd ../../backend && ./gradlew bootJar)
docker run -d --rm --name betrix-e2e-mongo -p 127.0.0.1:28017:27017 mongo:8.0
python3 google.py &   # stands in for Google's keys; writes throwaway keys to .tmp/
bash be.sh            # its pid is in .tmp/be.pid
(cd .. && VITE_GOOGLE_CLIENT_ID=e2e VITE_SERVER_HOST=http://localhost VITE_SERVER_PORT=18083 npx vite --port 5173 --strictPort) &
python3 life.py && python3 night.py && python3 club.py
```

Screenshots land in `.tmp/`. Set `CHROMIUM` to use a browser other than Playwright's own.
