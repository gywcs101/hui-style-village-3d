import {audioBytes} from './assets.js'
import {settled} from './weather.js'
const $=id=>document.getElementById(id), clip=x=>Math.min(1,Math.max(0,x))
const data={rain:'@loop-rain@',lake:'@loop-lake@',wind:'@loop-wind@',birds:'@loop-birds@',night:'@loop-summer-night@',roof:'@loop-roof@',drip:'@loop-drip@',storm:'@loop-roof2@',flow:'@loop-stream@',roll:'@loop-roll@'}
let ctx,master,muted=true,tracks={},last=-1e6,tail=0,lastStrike=-1e6,thunder
const level=i=>+$('vol'+i).value/100
function volume(){
 if(master)master.gain.setTargetAtTime(muted||document.hidden?0:level(0)*.77,ctx.currentTime,.085)
 $('mute').textContent=muted?'开启声音 · M':'静音 · M'

}
async function start(){
 if(!ctx){
 ctx=new AudioContext()
 master=ctx.createGain();master.gain.value=0
 const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-13;limiter.ratio.value=6
 master.connect(limiter).connect(ctx.destination)
 for(const [id,encoded] of Object.entries(data)){
 audioBytes(encoded).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
 const gain=ctx.createGain(),pan=ctx.createStereoPanner()
 gain.gain.value=0;gain.connect(pan).connect(master)
 tracks[id]={gain,pan,buffer}
 if(id==='roll')return
 const src=ctx.createBufferSource();src.buffer=buffer;src.loop=true;src.connect(gain);src.start()
 }).catch(e=>console.warn(id,e))
 }
 }
 await ctx.resume();muted=false;volume()
}
export function listen(w,[x,y,z],az,now){
 if(!ctx||now-last<60)return
 const dt=Math.min(1,(now-last)/1000);last=now
 const {rain:r,wind,night,daylight,h,strike}=w
 const line=-23+1.6*clip((x+13.5)/3.6)+1.4*clip((x+9.9)/3.6)+2.15*clip((x-4.5)/3.6)+1.95*clip((x-8.1)/3.6)
 let dy=line-y,near=clip((21-Math.abs(x-.9))/4)*clip((9-z)/3),roof=near*clip((4.7-Math.abs(dy))/2.1)
 let low=1/(1+z*.1),shore=clip(1-Math.abs(14-y)/33)
 tail=r>tail?r:tail*Math.exp(-dt/7)
 let spatial=$('space').checked
 function set(id,v,dx=0,ddy=0,speed=.37){
 let t=tracks[id];if(!t)return
 t.gain.gain.setTargetAtTime(v,ctx.currentTime,speed)
 t.pan.pan.setTargetAtTime(spatial?.78*(dx*Math.cos(az)+ddy*Math.sin(az))/Math.max(3,Math.hypot(dx,ddy)):0,ctx.currentTime,.18)
 }
 let rain=level(1),nature=level(2),wild=nature*(1-r)**2*(1-.63*wind)*low
 set('rain',rain*r*1.65*(1-.62*roof))
 set('lake',nature*low*(.49+.53*wind)*(1-.64*r),-x,-26-y)
 set('wind',level(3)*(.036+wind**1.65*.88)*(1-.58*roof),-6,2)
 set('birds',wild*daylight*(.13+.32*Math.exp(-((h-7)**2)/6))*(.4+shore),-11-x,12-y)
 set('night',wild*night*(.1+.21*shore),8-x,9-y)
 set('roof',rain*roof*r*.83,0,dy)
 set('drip',rain*tail*near*clip(1-Math.abs(dy+3)/9)*.57,0,dy+3)
 set('flow',rain*tail**3*near*clip(1-Math.abs(dy-3)/9)*.89,0,dy-3)
 set('storm',rain*clip((r-.46)/.54)**1.5*1.16)
 set('roll',$('rumble').checked?level(4)*clip((r-.55)*3):0,14,40,.12)
 if(tracks.roll&&strike>lastStrike&&now-strike>1900){
 lastStrike=strike
 if(!muted&&$('rumble').checked&&r>.75&&now-strike<6000&&!thunder){
 thunder=ctx.createBufferSource();thunder.buffer=tracks.roll.buffer;thunder.connect(tracks.roll.gain);thunder.onended=()=>thunder=null;thunder.start()
 }
 }
}
export function guide(read){
 const entry=$('entry'),tour=$('tour'),wx=$('wx'),sound=$('sound')
 $('levels').innerHTML=['总音量','雨水','自然','风声','雷声'].map((v,i)=>'<label>'+v+'<input type="range" id="vol'+i+'" value="'+[72,86,66,49,47][i]+'"><output></output></label>').join('')
 const save=()=>{try{localStorage.setItem('ckAudio',JSON.stringify([...sound.querySelectorAll('input:not(#sensitivity)')].map(e=>e.type==='range'?e.value:e.checked)))}catch{}}
 let pref=[]
 try{pref=JSON.parse(localStorage.getItem('ckAudio')||'[]')}catch{}
 sound.querySelectorAll('input:not(#sensitivity)').forEach((e,i)=>{
 if(e.type==='range'){
 e.value=pref[i]??e.value
 e.oninput=()=>{e.nextSibling.value=e.value+'%';volume()};e.oninput()
 }else e.checked=pref[i]??e.checked
 e.onchange=save
 })
 $('mute').onclick=()=>{if(muted)start();else{muted=true;volume()}}
 document.addEventListener('visibilitychange',volume)
 wx.append(sound);sound.hidden=false
 const touch=matchMedia('(pointer:coarse)').matches
 const canvas=document.querySelector('canvas'),nav=[...document.querySelectorAll('nav button')],poems=[...wx.querySelectorAll('.poems button')]
 const pairs=[
 [0,1,'从马头墙上方看晨光穿过山雾。'],
 [4,4,'面向开阔湖面，看霞光在波纹中碎成金色。'],
 [3,7,'沿木廊看宫灯亮起，听雨落在屋顶。'],
 [5,5,'从水面回望曲廊，对比蓝紫暮色和暖灯。']]
 const views=['隔着荷塘找石拱桥，远处是徽派民居。','贴近石桥，看看拱洞与水中倒影。','从上空看村落、荷塘和廊桥的位置。','顺着廊柱望去，两侧宫灯随风摇动。','转向开阔湖面，这里适合看落日。','回望水上的廊桥，留意屋脊的起伏。']
 const titles=['环顾四周','自在漫游','天象与声音','六处取景','认识诗境',...pairs.map((_,j)=>'诗境选游 · '+(j+1)+'/4'),'沉浸净览']
 const actions=touch?['向前','向左','向后','向右','下降 ↓','上升 ↑']:['W 前进','A 左移','S 后退','D 右移','Q 下降','E 上升','Shift 加速']
 const tasks=$('tasks'),tip=$('tip'),next=$('next'),back=$('back')
 let pendingPoem=-1,travelling=false,feedback="",i=-1,angle=0,stage=0,dist=[],seen=new Set,adjusted=new Set,done=false,selected=-1
 const pair=()=>pairs[i-5]
 function clear(){document.querySelectorAll('.mark').forEach(e=>e.classList.remove('mark'))}
 function focus(node){node.classList.add('mark');if(wx.contains(node))node.scrollIntoView({block:'center'})}
 function panel(open){
 wx.hidden=!open
 if(open){document.body.classList.remove('clean');wx.scrollTop=0}
 }
 function paint(){
 if(i<0)return
 clear();tasks.replaceChildren()
 let text='',items=[],passed=()=>false
 done=false
 if(i===0){
 text=touch?'在空白处滑动，转头看看两岸。':'按住鼠标拖动画面，转头看看两岸。'
 done=angle>.23
 if(done)text='已学会环视。准备试试沿廊桥移动。'
 }else if(i===1){
 items=actions;passed=j=>dist[j]>=.36
 done=items.every((_,j)=>passed(j))
 text=touch?'把左摇杆依次推向四方，再分别按住右侧 ↓ 和 ↑。':'依次按住各键移动到打勾。Shift 要和方向键一起按，感受加速。'
 if(feedback&&!done)text=feedback+(touch?' 继续尝试未勾选的方向。':' 继续完成其余按键，Shift 配合方向键加速。')
 if(done)text='移动练习完成。'+(touch?'松开摇杆即可停下。':'滚轮也能推近或退远。')
 }else if(i===3){
 items=nav.map((b,j)=>(j+1)+' '+b.textContent)
 passed=j=>seen.has(j);done=seen.size===6
 text=done?'六个机位都看过了。复位可以随时回到第一景。':'逐一点击底部六个机位，或逐个按 1–6。当前机位也请主动选一次。'
 if(seen.size)text=views[selected]+' '+(done?'已看完六景。':'请继续选取未勾选的机位。')
 if(!done)focus(nav[items.findIndex((_,j)=>!passed(j))])
 }else if(i===2){
 items=['双击展开','调整降雨','调整音量','双击收起','再次展开']
 passed=j=>adjusted.has(j);done=adjusted.size===5&&!wx.hidden
 text=done?'已学会调节。T 也能切换面板，M 切换静音。':wx.hidden?(passed(3)?'再次双击画面，同时展开天象与底部机位。':'双击画面空白处，打开天象与机位。'):!passed(1)?'拖动降雨滑块。时间轴和时间模式可以改变昼夜。':!passed(2)?'向下滚动到山水之声，拖动总音量。静音时也能预设音量。':'再双击面板外的画面，收起调节项。'
 if(!wx.hidden&&!passed(2))focus($(passed(1)?'vol0':'range1'))
 }else if(i===4){
 text='诗境把时间、云雨、雾气、风力、湿润度和霞光组合成八套预设。换诗境保留机位，换机位保留天象。接下来亲手搭配四组。'
 done=true
 }else if(pair()){
 const [v,p,note]=pair()
 items=[nav[v].textContent,poems[p].textContent,'赏景']
 passed=j=>stage>j;done=stage===3
 if(stage===0){
 text=!wx.hidden?'先点底部「'+nav[v].textContent+'」，再体验「'+poems[p].textContent+'」。':'双击画面展开面板，先选「'+nav[v].textContent+'」。'
 if(!wx.hidden)focus(nav[v])
 }else if(stage===1){
 text=wx.hidden?'双击画面，再点诗境「'+poems[p].textContent+'」。':'在诗境中点「'+poems[p].textContent+'」。'
 if(!wx.hidden)focus(poems[p])
 }else text=(done?'':'天象渐变中… ')+note
 }else{
 const action=touch?'长按空白画面':'按 H'
 items=['进入净览','恢复界面'];passed=j=>stage>j
 done=stage===2
 text=done?'已恢复天象和机位。随时可以重新进入净览。':action+' 隐藏所有界面，静静看一会儿。再'+action+' 恢复，完成练习。'
 }
 if((i===3||pair())&&wx.hidden)text='双击画面，同时展开天象和机位。'
 if(travelling&&(i===3||pair())){text='正在移向新机位… 到达后再继续。';done=false}
 tip.textContent=text
 $('step').textContent=String(i+1).padStart(2,'0')+' / '+titles.length+'　'+titles[i]
 items.forEach((s,j)=>{let a=document.createElement('span');a.className=passed(j)?'ok':'';a.textContent=(passed(j)?'✓ ':'')+s;tasks.append(a)})
 next.disabled=!done;next.textContent=done?(i===9?'畅游':'下一步'):'练习中'
 back.disabled=i===0
 }
 function end(){
 clear();tour.hidden=true;i=-1
 $('skip').checked=false
 }
 function show(k){
 if(k>=titles.length){end();return}
 document.body.classList.remove('clean')
 i=k;feedback="";stage=0;angle=0;seen.clear();adjusted.clear();dist=Array(7).fill(0)
 pendingPoem=-1;if(k<3)panel(false);else if(wx.hidden)panel(true);tour.hidden=false;paint()
 }
 next.onclick=()=>{if(done)show(i+1)}
 back.onclick=()=>{if(i>0)show(i-1)}
 $('end').onclick=end;$('help').onclick=()=>show(0)
 function clean(){
 const hidden=document.body.classList.toggle('clean')
 if(i===9){stage=hidden?1:stage===1?2:0;paint()}
 }
 function toggle(gesture=false){
 if(document.body.classList.contains('clean')){clean();return}

 panel(wx.hidden)
 if(i===2&&gesture){
 if(!wx.hidden)adjusted.add(adjusted.has(3)?4:0)
 else if(adjusted.has(1)&&adjusted.has(2))adjusted.add(3)
 }
 
 paint()
 }
 let tap,down,hold
 canvas.addEventListener('dblclick',e=>{if(!e.sourceCapabilities?.firesTouchEvents&&performance.now()-lastTouch>500)toggle(true)})
 let lastTouch=-1000
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'){
 down=e;clearTimeout(hold)
 hold=setTimeout(()=>{down=tap=null;clean()},660)
 }})
 canvas.addEventListener('contextmenu',e=>e.preventDefault())
 canvas.addEventListener('pointermove',e=>{if(down&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>12)clearTimeout(hold)})
 canvas.addEventListener('pointercancel',()=>{clearTimeout(hold);down=tap=null})
 canvas.addEventListener('pointerup',e=>{
 clearTimeout(hold)
 if(e.pointerType==='mouse'||!down)return
 lastTouch=performance.now()
 const close=a=>a&&Math.hypot(a.clientX-e.clientX,a.clientY-e.clientY)<22&&e.timeStamp-a.timeStamp<360
 if(close(down)&&close(tap)){toggle(true);tap=null}else tap=close(down)?e:null
 down=null
 })
 for(const [id,n] of [['range1',1],['vol0',2]])$(id).addEventListener('change',()=>{
 if(i!==2||!adjusted.has(n-1))return
 adjusted.add(n);paint()
 })
 poems.forEach((b,j)=>b.addEventListener('click',()=>{
 if(!pair())return
 if(travelling){pendingPoem=j;return}
 if(!stage)return
 if(j!==pair()[1])stage=1
 else stage=2
 paint()
 }))
 wx.addEventListener('input',event=>{if(!sound.contains(event.target))pendingPoem=-1;if(pair()&&stage>=2&& !sound.contains(event.target)){stage=1;paint()}})
 $('restore').addEventListener('click',()=>{pendingPoem=-1;if(pair()&&stage>=2){stage=1;paint()}})
 addEventListener('keydown',e=>{if(e.key==='Escape'){if(document.body.classList.contains('clean'))clean();else{panel(false);paint()}}})
 function enter(audio){
 entry.close();if(audio)start()
 if(!$('skip').checked)show(0);else end()
 }
 $('enter').onclick=()=>enter(true);$('quiet').onclick=()=>enter(false)
 $('skip').checked=false
 entry.oncancel=()=>end(); if(!window.villageLoader)entry.showModal()
 function visit(){
 if(pair()&&stage===2&&selected===pair()[0]&&settled(pair()[1])){stage=3;paint()}
 }
 visit.toggle=toggle
 visit.clean=clean
 visit.begin=()=>{travelling=true;pendingPoem=-1;if(pair())stage=0;paint()}
 visit.cancel=()=>{travelling=false;paint()}
 visit.turn=d=>{if(i===0&&!done&&read()){angle+=d;if(angle>.23)paint()}}
 visit.motion=(x,y,z,dx,dy,dz,boost,dt)=>{
 if(i!==1||done||!read())return
 const speed=Math.hypot(dx,dy,dz)/Math.max(dt,.001)
 const delta=[y>.35?dy:0,x<-.35?-dx:0,y<-.35?-dy:0,x>.35?dx:0,z<0?-dz:0,z>0?dz:0,boost&&speed>4.3?speed*dt:0]
 let changed=false
 delta.forEach((v,j)=>{if(dist[j]<.36&&v>0){dist[j]+=v;if(dist[j]>=.36){changed=true;feedback=['向前靠近眼前的景物。','向左平移，朝向不变。','向后退，视野更开阔。','向右平移，朝向不变。','下降靠近水面。','升高俯瞰村落。','已加速，松开 Shift 恢复常速。'][j]}}})
 if(changed)paint()
 }
 visit.reset=()=>{travelling=false;selected=0;if(pair()){stage=0;paint()}}
 visit.view=j=>{
 travelling=false
 if(!read())return
 selected=j
 if(i===3){seen.add(j);paint()}
 if(pair()){stage=j===pair()[0]?(pendingPoem===pair()[1]?2:1):0;pendingPoem=-1;paint()}
 }
 return visit
}
