import re
from common import SITE, B, code, gql, story, turn


def play(person, shot):
    h=person('host'); f=person('friend',1440,900); w=person('watcher')
    h.goto(SITE); h.get_by_label('Your name').fill('Asha'); B(h,'Play as guest').click(); h.wait_for_url('**/lobby')
    B(h,'Create table').last.click(); h.get_by_text('50/100').click(); B(h,'Create Table',exact=True).last.click(); h.wait_for_url('**/game/**'); CODE=code(h); gid=h.url.split('/')[-1]
    f.goto(SITE+'/t/'+CODE); f.get_by_label('Your name').fill('Ravi'); B(f,'Take a seat').click(); f.wait_for_url('**/game/**')
    w.goto(SITE+'/t/'+CODE); w.get_by_label('Your name').fill('Mina'); shot(w,'l-invite'); B(w,'Just watch').click(); w.wait_for_url('**/game/**'); w.get_by_text('You are watching').wait_for(); print('1 watching')
    B(h,'Start hand').click(); x=turn(h,f); y=f if x is h else h; w.wait_for_timeout(600); shot(w,'l-watch')
    G='query($g:ID!){game(id:$g){players{name hand{rank}} } }'
    print('2 watcher sees cards:',[len(q['hand']) for q in gql(w,G,{'g':gid})['data']['game']['players']],'seat view:',gql(w,'query($g:ID!){gameForPlayer(gameId:$g){id}}',{'g':gid})['errors'][0]['message'])
    B(x,re.compile('^Call')).click(); B(turn(y),'Check',exact=True).click(); B(turn(h,f),'Check',exact=True).click(); z=turn(h,f); win=f if z is h else h; B(z,'Fold',exact=True).click()
    B(win,'Show your cards').wait_for(); shot(win,'l-show'); print('3 loser offered:',B(z,'Show your cards').is_visible())
    H='query($g:ID!){hands(gameId:$g){number players{name isYou shown cards{rank suit}} actions{name action amount street}}}'
    before=[(q['name'],q['shown'],len(q['cards'])) for q in gql(w,H,{'g':gid})['data']['hands'][0]['players']]
    B(win,'Show your cards').click(); w.wait_for_timeout(600); shot(w,'l-shown'); print('  before',before,'after',[(q['name'],q['shown'],len(q['cards'])) for q in gql(w,H,{'g':gid})['data']['hands'][0]['players']],'button gone',not B(win,'Show your cards').is_visible()); w.wait_for_timeout(1000)
    B(f,'Nice hand').click(); h.get_by_text('Nice hand').first.wait_for(); w.get_by_text('Nice hand').first.wait_for(); h.wait_for_timeout(500); shot(h,'l-react'); print('4 reaction, resting',B(f,'Wow').is_disabled())
    f.get_by_role('tab',name='Hands').click(); f.get_by_text('Hand 1',exact=True).click(); f.wait_for_timeout(400); shot(f,'l-hands'); print('5 hand open',f.get_by_text('Before the flop').is_visible())
    B(w,'Take a seat').click(); B(w,re.compile('Sit out|Invite friends|Auto rebuy')).first.wait_for(); print('6 watcher sat down')
    B(h,'Run the table').click(); h.wait_for_timeout(400); B(h,'Remove Mina').click(); B(h,'Tap again to remove Mina').click()
    w.wait_for_url('**/lobby',timeout=4000); h.keyboard.press('Escape'); print('7 removed'); w.goto(SITE+'/t/'+CODE); B(w,re.compile('Back to your seat|Take a seat')).click(); w.wait_for_url('**/game/**'); w.wait_for_url('**/lobby'); w.wait_for_timeout(300); print('  no way back:',[x.strip() for x in w.locator('[data-sonner-toast]').all_inner_texts()]); B(turn(h,f),'Fold',exact=True).click() if not h.keyboard.press('Escape') else 0; w.wait_for_timeout(1500); w.goto(SITE+'/t/'+CODE); B(w,'Just watch').click(); w.get_by_text('You cannot watch').wait_for(); print('  cannot watch', gql(w,H,{'g':gid})['errors'][0]['message'])
    h.wait_for_timeout(300); B(h,'Run the table').click(); B(h,'End the night').click(); B(h,'Tap again to end the night').click()
    try: h.wait_for_url('**/night/**',timeout=2500)
    except Exception: h.keyboard.press('Escape'); B(turn(h,f),'Fold',exact=True).click(); h.wait_for_url('**/night/**',timeout=15000)
    B(h,re.compile('every hand')).click(); h.get_by_text('Hand 1',exact=True).click(); h.wait_for_timeout(400); shot(h,'l-recap',full_page=True); print('8 recap hands')


story(play)
