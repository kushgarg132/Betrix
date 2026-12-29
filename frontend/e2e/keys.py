"""A night by keyboard alone, with reduced motion, on a processor slowed down four times."""
from common import B, SITE, code, story


def focus(page, name):
    """Tab until the focus is on the control with this name, as someone without a mouse does."""
    for _ in range(40):
        page.keyboard.press('Tab')
        found = page.evaluate("""() => { const e = document.activeElement; if (!e.matches('button, input, a')) return ['']; const s = getComputedStyle(e);
            const text = [e.getAttribute('aria-label'), e.labels?.[0]?.innerText, e.innerText].filter(Boolean).join(' ');
            return [text, s.outlineStyle !== 'none' || s.boxShadow !== 'none' || !!e.closest('label:has(:focus-visible)') || s.borderColor === 'rgb(245, 235, 220)']; }""")
        if name in found[0]:
            assert found[1], f'no visible focus on {name}'
            return
    raise Exception(f'Tab never reaches {name}')


def play(person, shot):
    h = person('host', 1440, 900)
    h.emulate_media(reduced_motion='reduce')
    h.goto(SITE); B(h, 'Start a night').wait_for()
    focus(h, 'Your name'); h.keyboard.type('Asha'); h.keyboard.press('Enter')
    h.get_by_role('dialog').wait_for()
    focus(h, 'Open the table'); h.keyboard.press('Enter')
    f = person('friend')
    f.goto(f'{SITE}/t/{code(h)}'); f.get_by_label('Your name').fill('Ravi'); B(f, 'Take a seat').click()
    B(h, 'Start hand').wait_for(); h.wait_for_timeout(700)
    print('1 table opened by keyboard')

    for page in (h, f):
        page.context.new_cdp_session(page).send('Emulation.setCPUThrottlingRate', {'rate': 4})
        page.evaluate("""() => { window.slow = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => e.interactionId && slow.push([e.name, e.duration])))
            .observe({ type: 'event', durationThreshold: 16 }); }""")
    focus(h, 'Start hand'); h.keyboard.press('Enter')
    done = []
    for _ in range(12):
        h.wait_for_timeout(500)
        if len(done) >= 4: break
        for page in (h, f):
            if not B(page, 'Fold', exact=True).is_visible(): continue
            if page is h:
                page.keyboard.press('r'); page.keyboard.press('ArrowRight'); page.keyboard.press('Enter') if len(done) == 0 else page.keyboard.press('c')
            else: B(page, 'Call').or_(B(page, 'Check')).first.click()
            done.append(page is h); page.wait_for_timeout(400)
    assert True in done and False in done, done
    print('2 played', len(done), 'moves')
    presses = "slow.reduce((most, [, ms]) => Math.max(most, ms), 0)"
    worst = max(h.evaluate(presses), f.evaluate(presses))
    print('3 slowest answer to a move', worst, 'ms')
    B(f, 'Open chat').click(); f.wait_for_timeout(500)
    print('  opening the chat', f.evaluate(presses), 'ms')
    moving = h.evaluate("document.getAnimations().filter((a) => a.effect.getTiming().duration > 1).length")
    print('4 still moving with reduced motion', moving)
    shot(h, 'k-host')
    assert 0 < worst <= 100 and not moving


story(play)
