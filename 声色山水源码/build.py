from pathlib import Path
import subprocess,base64,os
os.chdir(Path(__file__).resolve().parent)
def read(n):return Path(n).read_text(encoding='utf-8-sig')
deps=Path('node_modules')
if not deps.exists():deps=Path('../.build/quality/node_modules')
env=dict(os.environ,NODE_PATH=str(deps.resolve()))
js=read('controls.js')+'\n'+read('engine.js')
bundle=subprocess.run(['node',str(deps/'esbuild/bin/esbuild'),'--bundle','--minify','--loader=js'],input=js.encode(),env=env,stdout=subprocess.PIPE,check=True).stdout.decode()
bundle=bundle.replace('!M!',base64.b64encode(Path('lake.glb.gz').read_bytes()).decode())
bundle=bundle.replace('!VOL!',base64.b64encode(Path('lighting.gz').read_bytes()).decode())
for p in Path('.').glob('loop-*.mp3'):
 bundle=bundle.replace('@'+p.stem+'@',base64.b64encode(p.read_bytes()).decode())
html=read('layout.html').replace('</style>',read('panel.css')+read('tour.css')+'</style>')+read('tour.html')+'<!--'+read(deps/'three/LICENSE')+'--><script>'+bundle.replace('</script','<\\/script')+'</script></html>'
Path('../烟雨呈坎_声色山水.html').write_text(html,encoding='utf8')

if os.environ.get("PAGES_BUILD")=="1":
 pages=Path('../docs')
 pages.mkdir(exist_ok=True)
 (pages/'index.html').write_text(html,encoding='utf8')
 (pages/'.nojekyll').touch()
