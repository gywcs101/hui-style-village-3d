
const $=x=>document.querySelector(x),c=$('canvas'),g=c.getContext('webgl2',{alpha:false,antialias:true}),buttons=[...document.querySelectorAll('nav button')],hint=$('#hint');
const mesh='!M!';
let index=0,ready=false,dirty=true,wet=true,time=0;
function update(){
 stop();$('#reset').disabled=!ready;
 hint.textContent=ready?'拖动环视　WASD 移动　Q/E 升降　Shift 加速　1–6 取景　H 净览':'正在载入山水…';
 buttons.forEach((b,i)=>b.classList.toggle('on',i===index));dirty=true;
}
const views=[[-.308,-20,3.4,0,10,3.22,39],[11,-3,3.1,4.6,17,2.8,40],[-7,-36,35,0,1,1,18],[-8,-20,3.58,10,-19.5,3.52,23],[0,-23.6,3.1,0,-60,3.9,24],[2,-34,4.75,13,-17.2,4.63,23]];
let az,el,f,eye,vel=[0,0,0],stick=[0,0],keys=new Set(),drag=null;
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
let pendingX=0,pendingY=0
const sensitivity=$('#sensitivity')
try{sensitivity.value=localStorage.getItem('ckLook')||'65'}catch{}
sensitivity.oninput=()=>{$('#sensValue').textContent=sensitivity.value+'%'}
sensitivity.onchange=()=>{try{localStorage.setItem('ckLook',sensitivity.value)}catch{}}
sensitivity.oninput()
function stop(){pendingX=pendingY=0;vel.fill(0);keys.clear();drag=null;stick=[0,0];$('#knob').style.transform='none'}
let flight=null
function pose(i){
 const [x,y,z,a,b,h,l]=views[i]
 return {at:[x,y,z],yaw:Math.atan2(x-a,b-y),pitch:Math.atan2(z-h,Math.hypot(x-a,b-y)),lens:l/18}
}
function select(i,instant=false,reset=false){
 index=i;update()
 const target=pose(i)
 if(instant){eye=target.at;az=target.yaw;el=target.pitch;f=target.lens;return}
 const diff=target.yaw-az,turn=Math.atan2(Math.sin(diff),Math.cos(diff))
 const dist=Math.hypot(...eye.map((v,k)=>v-target.at[k]))
 // Keep the path low until clear of the gallery when travelling to or from the aerial view.
 const arc=(from,to)=>from[2]<6&&to[2]>9&&from[1]<-14
 const out=arc(eye,target.at),into=arc(target.at,eye)
 const control=out||into?(out?eye:target.at).map((v,k)=>k===1?-32:k===2?3.65:v):null
 flight={from:eye,target,control,yaw:az,turn,pitch:el,lens:f,elapsed:0,
 duration:Math.min(4.3,1.55+dist*.041+Math.abs(turn)*.31),reset}
 if(dist<.02&&Math.abs(turn)<.01&&Math.abs(el-target.pitch)<.01&&Math.abs(f-target.lens)<.01)flight.duration=0
 visit.begin()
}
function cancelFlight(){
 if(!flight)return
 flight=null;buttons.forEach(b=>b.classList.remove('on'));visit.cancel()
}
function transit(dt){
 const m=flight
 m.elapsed+=dt
 const t=m.duration?Math.min(1,m.elapsed/m.duration):1
 const u=t*t*(3-2*t),v=1-u
 eye=m.from.map((x,k)=>m.control?v*v*x+2*v*u*m.control[k]+u*u*m.target.at[k]:v*x+u*m.target.at[k])
 az=m.yaw+m.turn*u;el=m.pitch*v+m.target.pitch*u;f=m.lens*v+m.target.lens*u
 dirty=true
 if(t===1){flight=null;if(m.reset)visit.reset();else visit.view(index)}
}
buttons.forEach((b,i)=>b.onclick=()=>select(i));$('#reset').onclick=()=>select(0,false,true);
onkeydown=e=>{
 if(!ready||document.querySelector('#entry').open)return;
 if(e.code==='F3'){e.preventDefault();if(!e.repeat)$('#stats').hidden=!$('#stats').hidden;return}
 if(e.key==='?'&&!e.repeat)$('#help').click();
 if(e.code==='KeyM'&&!e.repeat&&!e.ctrlKey)$('#mute').click();
 if(e.code==='KeyT'&&!e.repeat)visit.toggle();if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(/^[1-6]$/.test(e.key))buttons[+e.key-1].click();
 if(e.code==='KeyH'&&!e.repeat)visit.clean();
 if(e.code==='KeyR')$('#reset').click();

 keys.add(e.code)
};
onkeyup=e=>keys.delete(e.code);onblur=stop;document.onvisibilitychange=stop;
function move(dx,dy,dz){
 let x=eye[0],y=eye[1]-2,r=Math.hypot(x,y),out=x*dx+y*dy;
 if(r>40&&out>0){let k=out/r/r*clamp((r-40)/2,0,.98);dx-=x*k;dy-=y*k}
 x+=dx;y+=dy;let scale=42/Math.max(42,Math.hypot(x,y));
 let z=eye[2];dz*=clamp((dz>0?36-z:z-.35)/2,.02,1);
 eye=[x*scale,2+y*scale,clamp(z+dz,.35,36)];dirty=true;
}
function fly(dt){
 if(pendingX||pendingY){
 const k=1-Math.exp(-dt/.022)
 az+=pendingX*k;el=clamp(el+pendingY*k,-1.556,1.556)
 pendingX*=1-k;pendingY*=1-k
 if(Math.abs(pendingX)+Math.abs(pendingY)<.00012)pendingX=pendingY=0
 dirty=true
 }
 let key=k=>+keys.has('Key'+k),x=stick[0]+key('D')-key('A'),y=stick[1]+key('W')-key('S'),z=key('E')-key('Q');
 if(flight){if(x||y||z)cancelFlight();else{transit(dt);return}}
 let speed=(keys.has('ShiftLeft')||keys.has('ShiftRight')?11:3.8)/Math.max(1,Math.hypot(x,y,z));
 let a=Math.cos(az),b=Math.sin(az),goal=[a*x-b*y,b*x+a*y,z];
 vel=vel.map((v,i)=>v+(goal[i]*speed-v)*(1-Math.exp(-13*dt)));
 if(Math.hypot(...vel)>.002){
 const old=eye;move(...vel.map(v=>v*dt))
 const dx=eye[0]-old[0],dy=eye[1]-old[1]
 visit.motion(x,y,z,a*dx+b*dy,-b*dx+a*dy,eye[2]-old[2],speed>4,dt)
 }
}
c.onwheel=e=>{cancelFlight();e.preventDefault();let d=clamp(e.deltaY*.009,-2.4,2.4);move(d*Math.sin(az)*Math.cos(el),-d*Math.cos(az)*Math.cos(el),d*Math.sin(el))};
c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);drag=e};
c.onlostpointercapture=c.onpointercancel=c.onpointerup=()=>drag=null;
c.onpointermove=e=>{if(!drag||e.pointerId!==drag.pointerId)return;
 cancelFlight();let k=.031*Number(sensitivity.value)/Math.min(840,innerWidth);
 pendingX-=(e.clientX-drag.clientX)*k;pendingY+=(e.clientY-drag.clientY)*k;visit.turn(Math.hypot(e.clientX-drag.clientX,e.clientY-drag.clientY)*k);drag=e;dirty=true};
const pad=$('#pad');
function joy(e){let a=pad.getBoundingClientRect(),x=e.clientX-a.left-45,y=e.clientY-a.top-45,l=Math.max(32,Math.hypot(x,y));stick=[x/l,-y/l];$('#knob').style.transform='translate('+x/l*30+'px,'+y/l*30+'px)'}
pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);joy(e)};
pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))joy(e)};
pad.onlostpointercapture=()=>{stick=[0,0];$('#knob').style.transform='none'};
for(let k of ['E','Q']){let el=$('#'+k);el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add('Key'+k)};el.onlostpointercapture=()=>keys.delete('Key'+k)}
select(0,true);
import {listen,guide} from './visit.js';
const visit=guide(()=>ready);
const waterFragment=common+`varying vec3 p;uniform vec2 size;uniform float time,wet;uniform sampler2D refl,quickRefl;uniform mat4 reflectVP;uniform float detailMix;
float rand(vec2 p){vec3 h=fract(p.xyx*.1031);h+=dot(h,h.yzx+31.32);return fract((h.x+h.y)*h.z);}
float n(vec2 p){vec2 a=floor(p),q=smoothstep(0.,1.,fract(p));return mix(mix(rand(a),rand(a+vec2(1,0)),q.x),mix(rand(a+vec2(0,1)),rand(a+1.),q.x),q.y);}
void main(){
 vec2 uv=gl_FragCoord.xy/size,x=p.xy;
 vec2 grid=x*1.6;float phase=fract(time*1.45+rand(floor(grid)));float r=length(fract(grid)-.5-.36*(vec2(rand(floor(grid)+14.),rand(floor(grid)-31.))-.5));
 float ring=(abs(x.y-(-23.+1.6*clamp((x.x+13.5)/3.6,0.,1.)+1.4*clamp((x.x+9.9)/3.6,0.,1.)+2.15*clamp((x.x-4.5)/3.6,0.,1.)+1.95*clamp((x.x-8.1)/3.6,0.,1.)))<3.1&&abs(x.x-.9)<18.?0.:1.)*(1.-phase)*(1.-smoothstep(.002,.036,abs(r-.32*phase)))*wet;
 float a=n(x*vec2(4.,18.)+vec2(0,time*1.5))-.5,b=n(x*vec2(9.,47.)-time*1.1)-.5;
 float heavy=smoothstep(.48,1.,rain);
 float outside=step(.5,abs(x.y-(-23.+1.6*clamp((x.x+13.5)/3.6,0.,1.)+1.4*clamp((x.x+9.9)/3.6,0.,1.)+2.15*clamp((x.x-4.5)/3.6,0.,1.)+1.95*clamp((x.x-8.1)/3.6,0.,1.)))/6.3);
 outside=max(outside,step(18.,abs(x.x-.9)));
 vec2 cell=x*5.2;float life=fract(time*4.7+rand(floor(cell)));
 float rad=length(fract(cell)-.5-.56*(vec2(rand(floor(cell)+31.),rand(floor(cell)-17.))-.5));
 float splash=outside*heavy*(1.-life)*(1.-smoothstep(.012,.085,abs(rad-.265*life)))*(1.-smoothstep(6.,25.,distance(cameraPosition,p)));
 vec2 shift=vec2(.007*b,.025*a+.014*b+.015*ring)*clamp(8./max(1.,cameraPosition.z),.16,1.);
 float distanceToEye=distance(cameraPosition,p);
 float grazing=1.-abs(normalize(cameraPosition-p).z);
 float fresnel=.079+.36*pow(grazing,3.8);
 shift*=1.+wind*wind*1.6+.7*heavy;
 shift.y+=.027*splash;
 vec2 blur=(.45+2.2*wind)*shift*(.8+.35*n(x*9.));
 vec3 lake=vec3(0.);
 if(detailMix<1.){
  vec4 q=reflectVP*vec4(p,1.);
  vec2 mirrorUV=q.xy/max(.001,q.w)*.5+.5;
  lake=textureLod(quickRefl,mirrorUV+blur*.8,.55).rgb;
 }
 if(detailMix>0.){
  vec3 full=textureLod(refl,vec2(1.-uv.x,uv.y)+blur,1.62).rgb;
  lake=mix(lake,full,detailMix);
 }
 vec3 color=mix(vec3(.006,.018,.017),lake,fresnel);
 color+=vec3(.79,.96,.93)*(.007*a+.009*b+.017*ring);
 color+=vec3(.021,.03,.027)*smoothstep(22.,64.,distanceToEye);
  vec3 look=normalize(p-cameraPosition);
 float reach=1.-smoothstep(42.,100.,distanceToEye);
 float ribbon=pow(max(dot(normalize(look.xy),normalize(sunDir.xy)),0.),95.);
 float silver=pow(max(dot(normalize(look.xy),normalize(moonDir.xy)),0.),94.);
 float shimmer=smoothstep(.06,.46,a+.52*b)*reach*(1.-storm);
 color*=.32+.68*daylight+.23*blue;
 color+=lake*(.27*night+.18*blue+.31*glow);
 color+=shimmer*(vec3(1.,.48,.113)*glow*ribbon*1.06*smoothstep(.025,.238,sunDir.z)+vec3(.37,.61,.98)*night*silver*.47*smoothstep(.02,.258,moonDir.z));
 color=mix(color,air,.48*smoothstep(.36,1.,foggy)*smoothstep(4.,60.,distanceToEye));
 color+=vec3(.14,.19,.20)*splash*(.25+.75*daylight);
 color=mix(color,air,clamp((.65*heavy+.69*smoothstep(.6,1.,foggy))*smoothstep(5.,47.,distanceToEye),0.,.92));
 gl_FragColor=vec4(max(color,vec3(.001)),1.);
 #include <colorspace_fragment>
}`;
const rainV=`#version 300 es
uniform float time;uniform float wind,rain,night,density;uniform vec3 eye,rightV,upV,dir;uniform vec2 lens;out float opacity;
float rnd(float x){uint a=floatBitsToUint(x);a^=a>>16;a*=0x7feb352du;a^=a>>15;a*=0x846ca68bu;a^=a>>16;return float(a)/4294967296.;}
float pathY(float x){return -23.+1.6*clamp((x+13.5)/3.6,0.,1.)+1.4*clamp((x+9.9)/3.6,0.,1.)+2.15*clamp((x-4.5)/3.6,0.,1.)+1.95*clamp((x-8.1)/3.6,0.,1.);}
void main(){
 float i=float(gl_VertexID/2),u=float(gl_VertexID%2);
 float h=rnd(i+42.18),span=i<14100.?58.:18.;
 float z=mod(rnd(i+312.)*span-time*(7.4+2.*h)-eye.z+span*.5,span)-span*.5+eye.z;
 vec2 pos=mod(vec2(rnd(i+14.)*56.+(.049+.35*wind)*z,rnd(i+52.)*56.)-eye.xy+28.,56.)-28.+eye.xy;
 bool drip=mod(i,24.)<1.;
 if(drip){pos=vec2(mix(rnd(i),(floor(rnd(i)*122.)+.24*rnd(i+8.))/122.,smoothstep(.6,1.,rain))*36.-17.1,-20.+(h>.5?3.14:-3.14));pos.y+=20.+pathY(pos.x);z=mod(h*32.-time*5.,5.2);}
 vec3 p=vec3(pos,z);
 float mask=length(pos-eye.xy);
 opacity=(.018+.04*h)*(.36+.64*u)*(1.-smoothstep(19.,28.,mask))*smoothstep(.5,2.,distance(p,eye));
  float heavy=smoothstep(.47,1.,rain);
 opacity*=mix(.35,2.25,rain)*(1.+2.15*heavy)*(1.-(.6-.38*heavy)*night);
 if(drip)opacity*=1.-.55*heavy;
 else opacity*=smoothstep(.0,.3,z)*(1.-smoothstep(.38,.5,abs(z-eye.z)/span))*(1.-.09*heavy);
 if(i>=14100.)opacity*=smoothstep(.46,.95,rain);
 if(rnd(i+568.)>min(1.,rain*1.72)-.04*(1.-rain))opacity=0.;
 if(abs(p.x-.9)<18.25&&abs(p.y-pathY(p.x))<3.11&&p.z<7.15)opacity=0.;
 if(abs(p.x-22.18)<4.&&abs(p.y+15.9)<4.&&p.z<12.)opacity=0.;if(p.y>20.&&p.y<41.&&abs(p.x)<29.&&p.z<6.)opacity=0.;
 vec3 v=p-eye+vec3(drip?0.:.049+.35*wind,0.,1.)*u*(.079+h*.16)*(.65+rain+.45*heavy)*mix(.21,1.,smoothstep(2.,13.,mask));
 float d=dot(dir,v);
 gl_Position=vec4(lens*vec2(dot(v,rightV),dot(v,upV)),d*1.00024-.076,d);
}`,rainF=`#version 300 es
precision highp float;uniform float density;in float opacity;out vec4 col;void main(){col=vec4(.64,.76,.78,min(.49,opacity*density));}`;

