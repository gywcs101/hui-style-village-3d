import * as T from 'three';
const $=id=>document.getElementById(id);
const list=[
 ['烟雨江南',930,95,45,55,25,90,0],['晨光熹微',390,35,0,40,12,65,70],
 ['空山新雨',990,50,0,30,18,95,35],['山雨欲来',960,100,15,45,75,55,0],
 ['落霞映水',1095,45,0,15,15,60,100],['暮色四合',1130,35,0,22,18,50,80],
 ['月满西楼',1320,12,0,15,8,35,0],['灯火阑珊',1230,85,35,38,20,85,0]];
const labels=['云量','降雨','雾气','风力','湿润度','霞光'];
const fmt=n=>String(n).padStart(2,'0');
const smooth=(a,b,x)=>{let t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const panel=$('wx');
panel.innerHTML=`<div class="row"><strong>四时天象</strong><small>双击画面收起</small></div>
<div class="row"><span id="name"></span><output id="hour"></output></div>
<input type="range" aria-label="时间" max="1439" id="minute">
<div class="row marks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
<div class="row"><label for="flow">时间模式</label><select id="flow"><option>手动</option><option>自动昼夜</option><option>本地同步</option></select></div>
<div class="row" id="rate" hidden><label for="speed">一天时长</label><select id="speed">${[3,6,12,24,60].map(x=>'<option value="'+x+'">'+x+' 分钟</option>').join('')}</select></div>
<section>${labels.map((x,i)=>'<label>'+x+'<input type="range" max="100" id="range'+i+'"><output id="v'+i+'"></output></label>').join('')}</section>
<div class="row"><span>诗 境</span><select id="quality" aria-label="画质"><option>流畅</option><option>标准</option><option>精致</option></select></div>
<div class="poems">${list.map(x=>'<button>'+x[0]+'</button>').join('')}</div>
<button id="restore">恢复默认天象</button>`;
$('speed').value='12';$('quality').selectedIndex=1;
const choices=[...panel.querySelectorAll('.poems button')];
let state=list[0].slice(1),active=0,transition,prev=performance.now(),dryAt=prev+12000;
function redraw(){
 let m=Math.floor(state[0])%1440;
 $('hour').value=fmt(Math.floor(m/60))+':'+fmt(m%60);$('minute').value=m;
 $('name').textContent=active<0?'自定天象':list[active][0];
 choices.forEach((b,i)=>b.classList.toggle('on',i===active));
 labels.forEach((x,i)=>{let n=Math.round(state[i+1]);$('range'+i).value=n;$('v'+i).value=n+'%'});
 $('rate').hidden=$('flow').selectedIndex!==1;
}
function choose(i){
 $('flow').selectedIndex=0;active=i;
 transition={a:state.slice(),b:list[i].slice(1),start:performance.now()};
 transition.b[0]=state[0]+((transition.b[0]-state[0]+2160)%1440)-720;
 dryAt=transition.start+18000;redraw();
}
choices.forEach((b,i)=>b.onclick=()=>choose(i));$('restore').onclick=()=>choose(0);
export const settled=i=>active===i&&!transition;
$('flow').onchange=()=>{active=-1;transition=null;prev=performance.now();redraw()};
['minute',...labels.map((_,i)=>'range'+i)].forEach((id,i)=>$(id).oninput=e=>{
 transition=null;active=-1;if(!i)$('flow').selectedIndex=0;state[i]=+e.target.value;
 if(i===5)dryAt=performance.now()+10000;if(i===2)dryAt=0;redraw();
});
redraw();
function track(h,keys){
 let i=1;while(h>keys[i][0])i++;
 const [a,b]=keys[i-1],[c,d]=keys[i];return b+(d-b)*(h-a)/(c-a)
}
export const U=Object.fromEntries('sunDir moonDir air daylight cloud rain foggy wind moisture glow lamps night blue tier drift storm flash'.split(' ').map(k=>[k,{value:0}]));
for(let k of ['sunDir','moonDir','air'])U[k].value=new T.Vector3();
let strike=-1e6,next=0;
export function tick(now){
 const dt=Math.max(0,(now-prev)/1000);prev=now;
 if(transition){
 const {start,a,b}=transition,t=smooth(0,6000,now-start);
 state=b.map((v,i)=>a[i]+(v-a[i])*t);state[0]=(state[0]+1440)%1440;
 if(t===1)transition=null;
 }else{
 if($('flow').selectedIndex===1)state[0]=(state[0]+dt*24/+$('speed').value)%1440;
 if($('flow').selectedIndex===2){const d=new Date;state[0]=d.getHours()*60+d.getMinutes()+d.getSeconds()/60}
 if(now>dryAt)state[5]=state[2]>0?Math.min(100,state[5]+Math.min(.5,dt)*state[2]*.027):Math.max(0,state[5]-Math.min(.5,dt)*.31);
 }
 if(!panel.hidden)redraw();
 const h=state[0]/60,[,cloud,rain,foggy,wind,moisture,tint]=state.map(x=>x*.01);
 const alt=track(h,[[0,-1],[5,-.22],[6,.075],[6.5,.208],[9,.79],[12.4,1.28],[16,.8],[17.5,.48],[18.25,.321],[18.84,-.035],[20,-.41],[24,-1]]);
 const a=(h-6.5)*Math.PI/11.75-Math.max(0,h-20)*Math.PI/94;
 U.sunDir.value.set(Math.sin(a+.10)*Math.cos(alt),Math.cos(a+.10)*Math.cos(alt),Math.sin(alt));
 let ma=(h-22)*Math.PI/12,me=.36*Math.cos(ma)-.03;
 U.moonDir.value.set(Math.sin(ma+.18)*Math.cos(me),-Math.cos(ma+.18)*Math.cos(me),Math.sin(me));
 let daylight=smooth(4.75,7.45,h)*(1-smooth(17.33,19.7,h));
 let night=1-smooth(4.5,6,h)+smooth(18.6,20.15,h);
 let lamps=1-smooth(5,6,h)+smooth(18.42,19.25,h);
 let glow=tint*(1-smooth(.31,.82,Math.abs(alt)))*smooth(-.24,.04,alt)*(1-cloud**5)*(1-rain);
 let blue=Math.max(0,1-daylight-night);
 let storm=Math.min(1,Math.pow(cloud,4)*.88+rain*.59);
 let air=U.air.value.set(.38,.57,.72).lerp(new T.Vector3(.25,.36,.33),storm);
 air.lerp(new T.Vector3(.76,.29,.13),glow*.64).multiplyScalar(daylight).add(new T.Vector3(.107,.122,.27).multiplyScalar(blue)).add(new T.Vector3(.014,.03,.069).multiplyScalar(night));
 for(let [k,v] of Object.entries({daylight,cloud,rain,foggy,wind,moisture,glow,lamps,night,blue,storm,tier:$('quality').selectedIndex}))U[k].value=v;
 U.drift.value+=Math.min(.25,dt)*(.2+wind*3.2+wind**4*5)
 const bolts=$('bolts').checked;
 if(rain>.82&&cloud>.65&&now>next){strike=now;next=now+10500+Math.random()*19000}
 const flash=U.flash.value=bolts?smooth(.81,1,rain)*Math.exp(-Math.max(0,now-strike)/310)*.52:0;
 air.addScalar(flash*.4);
 return {flash,strike,h,daylight,cloud,rain,wind,glow,lamps,night,blue,storm,tier:U.tier.value};
}
