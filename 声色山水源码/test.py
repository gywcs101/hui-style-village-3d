"""Browser interaction tests using production input, sky state and guide, without GPU rendering."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,subprocess
os.chdir(Path(__file__).resolve().parent)
def read(f):return Path(f).read_text(encoding='utf-8-sig')
deps=Path('node_modules')
if not deps.exists():deps=Path('../.build/quality/node_modules')
src=read('controls.js')+"""
import {common} from './sky.js'
import {tick} from './weather.js'
ready=true; update()
window.poseNow=()=>[...eye,az,el,f];window.advance=(n=4)=>{for(let j=0;j<n;j++){fly(.06);visit()}}
window.finishChange=()=>{tick(performance.now()+6500);visit()}
"""
js=subprocess.check_output(['node',str(deps/'esbuild/bin/esbuild'),'--bundle','--loader=js'],input=src.encode(),env=dict(os.environ,NODE_PATH=str(deps.resolve()))).decode()
html=read('layout.html').replace('</style>',read('panel.css')+read('tour.css')+'</style>')+read('tour.html')+'<script>'+js+'</script>'
with sync_playwright() as w:
 b=w.chromium.launch(args=['--enable-unsafe-swiftshader'])
 for touch in [False,True]:
  p=b.new_page(viewport=dict(width=390,height=844) if touch else dict(width=1100,height=740),has_touch=touch,is_mobile=touch,offline=True)
  p.set_default_timeout(3000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(e.message))
  p.set_content(html)
  ev=p.evaluate
  def blocked():return ev('next.disabled')
  def double():
   if touch:
    for _ in range(2):p.touchscreen.tap(374,264)
   else:p.mouse.dblclick(520,275)
  def step():
   assert not blocked(),ev('tip.textContent')
   p.click('#next')
  def press(k):
   p.keyboard.down(k);ev('advance()');p.keyboard.up(k);ev('advance()')
  assert not p.is_checked('#skip')
  p.click('#quiet')
  assert blocked()
  p.keyboard.press('F3');assert p.is_visible('#stats')
  p.keyboard.press('F3');assert not p.is_visible('#stats')
  assert ev('sensitivity.value')=='65'
  before=ev('poseNow()[3]')
  p.mouse.move(200,420);p.mouse.down();p.mouse.move(320,420);p.mouse.up()
  assert ev('poseNow()[3]')==before
  ev('advance(5)')
  assert abs(ev('poseNow()[3]')-before)>.23
  step()
  press('Shift');assert blocked()
  if touch:
   for x,y in [(0,-35),(-35,0),(0,35),(35,0),(0,0),(0,0)]:
    target='#pad' if x or y else ('#E' if ev("document.querySelectorAll('#tasks .ok').length")==5 else '#Q')
    a=p.locator(target).bounding_box()
    p.mouse.move(a['x']+a['width']/2+x,a['y']+a['height']/2+y);p.mouse.down();ev('advance()');p.mouse.up();p.mouse.move(5,150);ev('advance()')
  else:
   for k in 'wasdqe':
    press(k);assert blocked()
   p.keyboard.down('Shift');press('w');p.keyboard.up('Shift')
  step()
  def both(on=True):
   assert p.locator('nav').is_visible()==on and p.locator('#wx').is_visible()==on
  both(False)
  double();both()
  for el in ['range1','vol0']:
   p.focus('#'+el);p.keyboard.press('ArrowLeft')
  double();both(False);assert blocked()
  double();both();step()
  for n in range(1,7):
   assert blocked()
   p.click('nav button:nth-child(%s)'%n)
   ev('advance(80)');both()
  step();step()
  for v,j in [(1,2),(5,5),(4,8),(6,6)]:
   assert blocked()
   both()
   a=ev('poseNow()')
   p.click('nav button:nth-child(%s)'%v)
   assert ev('poseNow()')==a
   ev('advance(12)')
   mid=ev('poseNow()')
   ev('advance(80)')
   assert mid!=a and mid!=ev('poseNow()')
   p.click('.poems button:nth-child(%s)'%j)
   both();assert blocked()
   ev('finishChange()')
   both()
   step()
  def clean():
   if not touch:p.keyboard.press('h');return
   p.evaluate("document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}))")
   p.wait_for_timeout(740)
  assert blocked()
  clean();both(False)
  clean();both()
  step()
  assert ev('tour.hidden') and not errors,errors
  both()
  p.keyboard.press('1');ev('advance(10)')
  a=ev('poseNow()')
  p.keyboard.press('4')
  assert ev('poseNow()')==a
  ev('advance(4)')
  press('w')
  a=ev('poseNow()')
  ev('advance(100)')
  assert abs(ev('poseNow()')[3]-a[3])<.001
  double();both(False)
  print('OK',touch,flush=True)
  p.close()
 b.close()
