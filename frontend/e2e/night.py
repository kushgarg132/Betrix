import re
from common import SITE, B, code, raise_, story, turn


def play(person, shot):
    h=person('host'); f=person('friend',1440,900)
    h.goto(SITE); shot(h,'n-home')
    h.get_by_label('Your name').fill('Asha'); h.locator('label:has(input[aria-label="Picture 3"])').click(); B(h,'Play as guest').click(); h.wait_for_url('**/lobby')
    shot(h,'n-lobby')
    B(h,'Create table').last.click(); h.get_by_text('50/100').click(); h.wait_for_timeout(400); shot(h,'n-create'); B(h,'Create Table',exact=True).last.click(); h.wait_for_url('**/game/**')
    CODE=code(h); shot(h,'n-wait'); print('code',CODE); h.set_viewport_size({'width':360,'height':640}); h.wait_for_timeout(300); shot(h,'n-wait-small'); h.set_viewport_size({'width':375,'height':812})
    f.goto(SITE+'/t/'+CODE.lower()); f.get_by_label('Your name').fill('asha'); shot(f,'n-invite'); B(f,'Take a seat').click(); f.wait_for_url('**/game/**')
    f.get_by_text('Waiting for Asha to start').wait_for(); print('second asha:', h.get_by_text('asha 2').first.is_visible())
    h.wait_for_timeout(9000); print('still waiting:',B(h,'Start hand').is_visible())
    B(h,'Start hand').click(); turn(h,f)
    act,wait=(h,f) if B(h,'Fold',exact=True).is_visible() else (f,h)
    shot(wait,'n-plan')
    B(wait,'Check',exact=True).click(); wait.wait_for_timeout(400); print('pressed',B(wait,'Check',exact=True).get_attribute('aria-pressed'))
    shot(wait,'n-plan2'); act.reload(); B(act,'Fold',exact=True).wait_for(); print('reload keeps seat')
    B(act,re.compile('^Call')).click(); act.wait_for_timeout(2200); print('auto check played: my turn or theirs again', turn(h,f) is not None)
    shot(act,'n-flop')
    x=turn(h,f); shot(x,'n-raise'); raise_(x)
    h.set_viewport_size({'width':360,'height':640}); h.wait_for_timeout(300); shot(h,'n-small'); h.set_viewport_size({'width':375,'height':812})
    # next move Call any versus an all-in
    A,W=(h,f) if B(h,'Fold',exact=True).is_visible() else (f,h)
    B(W,'Call any').click(); W.wait_for_timeout(400); raise_(A,'All in')
    h.wait_for_timeout(9500)
    print('after all-in: rebuy h/f',B(h,re.compile('^Rebuy')).is_visible(),B(f,re.compile('^Rebuy')).is_visible())
    for g in (h,f):
        if B(g,re.compile('^Rebuy')).is_visible(): shot(g,'n-broke'); B(g,re.compile('^Rebuy')).click()
    turn(h,f); print('plays on after rebuy')
    B(h,'Run the table').click(); h.wait_for_timeout(400); shot(h,'n-host'); B(h,'100/200').click(); B(h,'Pause after this hand').click(); h.wait_for_timeout(500); h.keyboard.press('Escape')
    f.wait_for_timeout(500); print('notice',f.get_by_text('pauses the game').is_visible())
    # friend leaves and returns
    B(f,'Leave table').click(); B(f,'Leave',exact=True).click(); f.wait_for_url('**/lobby'); f.wait_for_timeout(500); print('lobby private for others:', f.get_by_test_id('seat-dot').count())
    f.goto(SITE+'/t/'+CODE); B(f,re.compile('Take a seat|Back to')).click(); f.wait_for_url('**/game/**'); f.wait_for_timeout(1200); shot(f,'n-back')
    B(h,'Start hand').click(); turn(h,f); print('blinds now','100/200' in f.locator('body').inner_text())
    B(h,'Run the table').click(); B(h,'End the night').click(); B(h,'Tap again to end the night').click()
    f.get_by_text('Last hand of the night').wait_for(); print('hand goes on:', '/game/' in f.url)
    B(turn(h,f),'Fold',exact=True).click()
    f.wait_for_url('**/night/**',timeout=15000); h.wait_for_url('**/night/**',timeout=15000); print('closed, both on the recap')
    f.goto(SITE+'/t/'+CODE); f.get_by_text('No table has this code').wait_for(); shot(f,'n-gone')


story(play)
