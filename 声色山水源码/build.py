from pathlib import Path
import subprocess,base64,os,hashlib,json
os.chdir(Path(__file__).resolve().parent)
def read(n):return Path(n).read_text(encoding='utf-8-sig')
deps=Path('node_modules')
if not deps.exists():deps=Path('../.build/quality/node_modules')
env=dict(os.environ,NODE_PATH=str(deps.resolve()))
js=read('controls.js')+'\n'+read('engine.js')
bundle=subprocess.run(['node',str(deps/'esbuild/bin/esbuild'),'--bundle','--minify','--loader=js'],input=js.encode(),env=env,stdout=subprocess.PIPE,check=True).stdout.decode()
web_js=bundle
bundle=bundle.replace('!M!',base64.b64encode(Path('lake.glb.gz').read_bytes()).decode())
bundle=bundle.replace('!VOL!',base64.b64encode(Path('lighting.gz').read_bytes()).decode())
for p in Path('.').glob('loop-*.mp3'):
 bundle=bundle.replace('@'+p.stem+'@',base64.b64encode(p.read_bytes()).decode())
html=read('layout.html').replace('</style>',read('panel.css')+read('tour.css')+'</style>')+read('tour.html')+'<!--'+read(deps/'three/LICENSE')+'--><script>'+bundle.replace('</script','<\\/script')+'</script></html>'
Path('../烟雨呈坎_声色山水.html').write_text(html,encoding='utf8')

if os.environ.get("PAGES_BUILD")=="1":
 pages=Path('../docs')
 pages.mkdir(exist_ok=True)
 def publish(name,data,suffix):
  key=hashlib.sha256(data).hexdigest()[:12]
  filename=f'{name}-{key}.{suffix}'
  (pages/filename).write_bytes(data)
  return filename
 manifest={}
 def parts(name,path):
  data=Path(path).read_bytes()
  return [[publish(name,chunk,'bin'),len(chunk)] for chunk in (data[i:i+1500000] for i in range(0,len(data),1500000))]
 manifest['!M!']=parts('lake','lake.glb.gz')
 manifest['!VOL!']=parts('light','lighting.gz')
 for audio in sorted(Path('.').glob('loop-*.mp3')):
  manifest['@'+audio.stem+'@']=parts(audio.stem,audio)
 app=publish('scene',web_js.encode('utf8'),'js')
 shell=html.split('<script>',1)[0]+read('loader.html')
 shell+='<script>window.villageFiles='+json.dumps(manifest,separators=(',',':'))+'</script>'
 shell+=f'''<script src="{app}" onerror="villageLoader.fail('三维程序下载失败，请检查网络并重试。')"></script></html>'''
 (pages/'index.html').write_text(shell,encoding='utf8')
 (pages/'.nojekyll').touch()
