"""Shared by the browser stories. See README.md."""
import os, re, sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(HERE, '.tmp', '')  # screenshots, throwaway keys, logs; not in git
os.makedirs(TMP, exist_ok=True)
SITE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:5173'
HOME = re.compile(r'^https?://[^/]+/$')
API = 'http://localhost:18083' if 'localhost' in SITE else 'https://betrix.161.118.167.148.nip.io'
CHROMIUM = os.environ.get('CHROMIUM')  # unset: the one Playwright installed


def B(page, name, **kw):
    return page.get_by_role('button', name=name, **kw)


def turn(*pages):
    """The page whose turn it is."""
    pages[0].wait_for_timeout(700)
    for _ in range(75):
        for page in pages:
            if B(page, 'Fold', exact=True).is_visible():
                return page
        pages[0].wait_for_timeout(200)
    raise Exception('nobody on turn')


def raise_(page, preset=None):
    """Raise, or bet, by a preset amount or the smallest."""
    if preset:
        B(page, preset, exact=True).click()
    B(page, re.compile(r'^(Raise to|Bet|All in) \d')).click()


def code(page):
    B(page, 'Run the table').wait_for()
    page.wait_for_timeout(500)
    return re.search(r'\b[A-Z2-9]{6}\b', page.locator('body').inner_text()).group(0)


def gql(page, query, variables={}):
    return page.evaluate("""async ([api, query, variables]) => (await (await fetch(api + '/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.token },
        body: JSON.stringify({ query, variables }) })).json())""", [API, query, variables])


def story(play):
    """Run play(person, shot); a failure leaves a picture of every page and exit code 1."""
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROMIUM)
        pages, errors = {}, set()

        def person(name, width=390, height=844, setup=None):
            context = browser.new_context(viewport={'width': width, 'height': height})
            if setup:
                setup(context)
            page = context.new_page()
            page.set_default_timeout(10000)
            page.on('console', lambda m: errors.add(f'{name}: {m.text[:250]}') if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.add(f'{name} PAGE: {str(e)[:250]}'))
            pages[name] = page
            return page

        def shot(page, name, **kw):
            page.screenshot(path=f'{TMP}{name}.png', **kw)

        failed = None
        try:
            play(person, shot)
        except Exception as e:
            failed = e
            for name, page in pages.items():
                shot(page, 'fail-' + name)
                print(name, page.url)
        print('console errors', errors or 'none')
        browser.close()
    if failed:
        sys.exit(f'FAIL {str(failed)[:500]}')
