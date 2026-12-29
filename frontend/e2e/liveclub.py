import re
from common import SITE, B, code, story, turn


def play(person, shot):
    h=person('host'); f=person('friend',1440,900)
    h.goto(SITE); h.get_by_label('Your name').fill('Test one'); B(h,'Play as guest').click(); h.wait_for_url('**/lobby'); print('guest sees no clubs',h.get_by_text('Your clubs').count()==0)
    B(h,'Create table').last.click(); h.get_by_text('50/100').click(); B(h,'Create Table',exact=True).last.click(); h.wait_for_url('**/game/**'); CODE=code(h)
    f.goto(SITE+'/t/'+CODE); f.get_by_label('Your name').fill('Test two'); B(f,'Take a seat').click(); f.wait_for_url('**/game/**'); B(h,'Start hand').click(); B(turn(h,f),'Fold',exact=True).click(); h.wait_for_timeout(500)
    B(h,'Run the table').click(); B(h,'End the night').click(); B(h,'Tap again to end the night').click()
    for g in (h,f): g.wait_for_url('**/night/**',timeout=20000); g.get_by_role('list',name='Results').wait_for()
    print([g.get_by_role('heading',level=1).last.inner_text() for g in (h,f)],'keep offer',f.get_by_text('keep your results').is_visible()); f.wait_for_timeout(2500); shot(f,'live-night')
    B(h,'Play again').click(); h.wait_for_url('**/game/**'); B(f,'Play again').click(); f.wait_for_url('**/game/**'); print('same table',h.url==f.url)
    for g in (h,f): B(g,'Leave table').click(); B(g,'Leave',exact=True).click(); g.wait_for_url('**/lobby')
    h.goto(SITE+'/c/ZZZZ2222'); h.get_by_text('Club not found').wait_for(); 

story(play)
