import re, time, urllib.parse as u
from common import SITE, B, code, gql, raise_, story, turn
from google import token


def google(sub, name):
    """Answers the trip to Google with a token for this person."""
    def setup(context):
        context.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")

        def back(route):
            q = dict(u.parse_qsl(u.urlparse(route.request.url).query))
            route.fulfill(status=302, headers={'location': q['redirect_uri'] + '#' + u.urlencode(
                {'id_token': token(sub, name, q['nonce']), 'state': q['state']})})
        context.route('https://accounts.google.com/**', back)
    return setup


def play(person, shot):
    t=str(int(time.time()))
    h=person('host',setup=google('a'+t,'Asha Rao')); f=person('friend',1440,900,google('r'+t,'Ravi Menon'))
    h.goto(SITE); B(h,'Continue with Google').click(); h.wait_for_url('**/lobby'); print('1 signed in')
    B(h,'Start a club').click(); h.get_by_label('Club name').fill('Thursday Club'); B(h,'Start club').click(); h.wait_for_url('**/club/*'); cid=h.url.split('/')[-1]
    h.get_by_role('heading',name='Thursday Club').wait_for(); shot(h,'c-new')
    B(h,re.compile('Start tonight')).click(); h.wait_for_timeout(300); shot(h,'c-create'); print('2 club preset',h.locator('#club').input_value()==cid); h.get_by_text('50/100').click(); B(h,'Create Table',exact=True).last.click(); h.wait_for_url('**/game/**'); g1=h.url.split('/')[-1]
    CODE=code(h)
    f.goto(SITE+'/t/'+CODE); f.get_by_label('Your name').fill('Ravi'); B(f,'Take a seat').click(); f.wait_for_url('**/game/**')
    B(h,'Start hand').click(); x=turn(h,f); y=f if x is h else h
    B(x,re.compile('^Call')).click(); y.wait_for_timeout(500); raise_(y,'All in'); turn(x); x.wait_for_timeout(300); B(x,re.compile('^(Call|All)')).first.click()
    h.wait_for_timeout(9500)
    for g in (h,f):
        if B(g,re.compile('^Rebuy')).is_visible(): B(g,re.compile('^Rebuy')).click(); print('  rebuy',g is h)
    turn(h,f)
    B(h,'Run the table').click(); B(h,'End the night').click(); B(h,'Tap again to end the night').click(); h.keyboard.press('Escape'); h.wait_for_timeout(400)
    B(turn(h,f),'Fold',exact=True).click()
    for g in (h,f): g.wait_for_url('**/night/'+g1,timeout=15000); g.get_by_role('list',name='Results').wait_for()
    print('3 recap', [g.get_by_role('heading',level=1).last.inner_text() for g in (h,f)]); h.wait_for_timeout(500); shot(h,'c-night-h',full_page=True); shot(f,'c-night-f',full_page=True)
    f.goto(SITE+'/club/'+cid); f.get_by_text('You are not in this club').wait_for(); print('4 guest kept out of club')
    f.goto(SITE+'/night/'+g1); was=f.get_by_role('heading',level=1).last.inner_text(); B(f,'Continue with Google').click(); f.wait_for_url('**/night/'+g1); f.get_by_role('list',name='Results').wait_for(); f.wait_for_timeout(1200)
    print('5 kept',f.get_by_role('heading',level=1).last.inner_text()==was,'you' in f.locator('ol').inner_text(),'offer gone',f.get_by_text('keep your results').count()==0,f.locator('ol').inner_text().split('\n')[:3])
    h.goto(SITE+'/club/'+cid); link=gql(h,'query($i:ID!){club(id:$i){joinCode}}',{'i':cid})['data']['club']['joinCode']
    f.goto(SITE+'/c/'+link); shot(f,'c-join'); B(f,'Join the club').click(); f.wait_for_url('**/club/'+cid); f.get_by_text('1 night, best').first.wait_for(); shot(f,'c-club-f',full_page=True); print('6 joined, rows',f.get_by_text('1 night, best').count())
    B(f,'Last 30 days').click(); f.wait_for_timeout(600); print('  30 days rows',f.get_by_text('1 night, best').count())
    h.goto(SITE+'/night/'+g1); B(h,'Play again').click(); h.wait_for_url('**/game/**'); g2=h.url.split('/')[-1]; B(h,'Run the table').wait_for()
    f.goto(SITE+'/lobby'); f.get_by_text('Asha Rao’s table is open').wait_for(); f.wait_for_timeout(300); shot(f,'c-lobby-f',full_page=True)
    f.goto(SITE+'/night/'+g1); B(f,'Play again').click(); f.wait_for_url('**/game/**'); print('7 same table',f.url.split('/')[-1]==g2!=g1)
    B(h,'Start hand').click(); B(turn(h,f),'Fold',exact=True).click(); h.wait_for_timeout(1000)
    for g in (f,h): B(g,'Leave table').click(); B(g,'Leave',exact=True).click(); g.wait_for_url(re.compile('/lobby|/night/')); print('8 left to',g.url[len(SITE):]); g.wait_for_timeout(800)
    h.goto(SITE+'/club/'+cid); B(h,'Manage').click(); h.wait_for_timeout(300); shot(h,'c-club-h',full_page=True); B(h,'Remove Ravi Menon').click(); B(h,'Remove Ravi Menon').click(); h.get_by_text('The club link has changed').wait_for(); h.get_by_label('Make Ravi').wait_for(state='detached')
    f.goto(SITE+'/club/'+cid); f.get_by_text('You are not in this club').wait_for(); f.goto(SITE+'/c/'+link); f.get_by_text('Club not found').wait_for(); print('9 removed, old link dead')
    # a normal table becomes a club
    h.goto(SITE+'/lobby'); h.wait_for_timeout(500); shot(h,'c-lobby-h',full_page=True); B(h,'Create table').last.click(); print('  no club by default',h.locator('#club').input_value()==''); h.get_by_text('50/100').click(); B(h,'Create Table',exact=True).last.click(); h.wait_for_url('**/game/**'); g3=h.url.split('/')[-1]; CODE=code(h)
    f.goto(SITE+'/t/'+CODE); B(f,'Take a seat').click(); f.wait_for_url('**/game/**'); B(h,'Start hand').click(); B(turn(h,f),'Fold',exact=True).click(); h.wait_for_timeout(700)
    B(h,'Run the table').click(); B(h,'End the night').click(); B(h,'Tap again to end the night').click(); h.wait_for_url('**/night/'+g3,timeout=20000)
    h.get_by_label('Club name').fill('Friday Club'); shot(h,'c-save',full_page=True); B(h,'Save club').click(); h.wait_for_url('**/club/*'); h.get_by_text('1 night, best').first.wait_for(); print('10 saved as club, members', 'Ravi Menon' in h.locator('body').inner_text())


story(play)
