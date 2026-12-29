"""What two people hear during a hand, and how loud each sound is. Needs the dev server, not a build."""
from common import B, SITE, code, story, turn

# writes down when each note is really started
LISTEN = """const start = AudioScheduledSourceNode.prototype.start; window.notes = 0;
    AudioScheduledSourceNode.prototype.start = function (...a) { if (!(this.context instanceof OfflineAudioContext)) notes += 1; return start.apply(this, a); };"""
MEASURE = """async () => { const { renderSound } = await import('/src/lib/sounds.js'); const all = [];
    for (const [name, n] of [['cards', 1], ['cards', 4], ['check'], ['chips'], ['allIn'], ['fold'], ['pot'], ['win'], ['turn'], ['hurry']]) {
        const data = (await renderSound(name, n)).getChannelData(0); let peak = 0, sum = 0, last = 0;
        data.forEach((v, i) => { peak = Math.max(peak, Math.abs(v)); sum += v * v; if (Math.abs(v) > 0.003) last = i; });
        all.push([name, n ?? 1, +peak.toFixed(2), +Math.sqrt(sum / last).toFixed(3), Math.round(last / 44.1)]); }
    return all; }"""


def play(person, shot):
    listen = lambda context: context.add_init_script(LISTEN)
    h, f = person('host', 390, 844, listen), person('friend', 1440, 900, listen)
    h.goto(SITE); h.get_by_label('Your name').fill('Asha'); B(h, 'Start a night').click(); B(h, 'Open the table').click()
    f.goto(f'{SITE}/t/{code(h)}'); f.get_by_label('Your name').fill('Ravi'); B(f, 'Take a seat').click()
    B(f, 'Mute').wait_for(); h.wait_for_timeout(700)

    def notes(what, act):
        before = [p.evaluate('notes') for p in (h, f)]
        act(); h.wait_for_timeout(900)
        got = [p.evaluate('notes') - b for p, b in zip((h, f), before)]
        print(what, got)
        return got

    assert min(notes('1 deal', lambda: B(h, 'Start hand').click())) > 0
    first = turn(h, f); second = f if first is h else h
    assert min(notes('2 call', lambda: B(first, 'Call').click())) > 0
    turn(second); assert min(notes('3 check, then the flop', lambda: B(second, 'Check', exact=False).last.click())) > 0
    shot(h, 's-390'); shot(f, 's-1440'); h.set_viewport_size({'width': 320, 'height': 640}); shot(h, 's-320')
    B(h, 'Mute').click()
    on = turn(h, f)
    muted, loud = notes('4 fold, with the host muted', lambda: B(on, 'Fold', exact=True).click())
    assert muted == 0 and loud > 0
    h.reload(); B(h, 'Unmute').wait_for(); print('5 still muted after a reload')
    for name, n, peak, rms, ms in f.evaluate(MEASURE):
        print(f'  {name:6}{n:2}  peak {peak:.2f}  rms {rms:.3f}  {ms} ms')
        assert 0.05 < peak < 0.95, name


story(play)
