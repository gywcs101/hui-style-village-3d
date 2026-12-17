import {U} from './weather.js';
import {common} from './sky.js';
import * as T from 'three';
export function physical(volume,clock,quickMirror){
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,flatShading:true});
 mat.onBeforeCompile=s=>{
 Object.assign(s.uniforms,U);s.uniforms.quickMirror=quickMirror;s.uniforms.lightField={value:volume};s.uniforms.clock=clock;
 s.vertexShader=common+'attribute vec4 _surface;varying vec4 attrib;varying vec3 pos; uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`
 vec3 transformed=position;
 attrib=_surface;
 if(attrib.x==8.)transformed.x+=(.002+.048*wind+.22*pow(wind,4.))*sin(clock*1.46+position.x*.72+position.z);
 if(attrib.x==12.&&position.z>2.)transformed.y+=(.004+.107*wind+.19*pow(wind,4.))*sin(clock+position.x)*clamp(4.92-position.z,0.,1.);
 vec4 localP=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 localP=instanceMatrix*localP;
 #endif
 pos=(modelMatrix*localP).xyz;
 `);
 s.fragmentShader=common+`uniform bool quickMirror;uniform vec3 lanternPos[14];varying vec4 attrib;varying vec3 pos;uniform highp sampler3D lightField;uniform float clock;
 float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(hash(i),hash(i+vec2(1,0)),q.x),mix(hash(i+vec2(0,1)),hash(i+1.),q.x),q.y);}
 `+s.fragmentShader.replace('#include <normal_fragment_maps>',`
 vec3 N=inverseTransformDirection(normal,viewMatrix);
 vec3 p=pos;
 if(p.z<-.01) discard;
 vec3 L=(p+.195*N+vec3(39.,30.,.4))/vec3(78.,76.,14.);
 float sky=texture(lightField,L).r;
 if(min(min(L.x,L.y),L.z)<0.||max(max(L.x,L.y),L.z)>1.)sky=1.;
 float light=pow(.13+.87*sky,1.46)*(.52+.48*attrib.z/127.);
 float val=attrib.y*.01;
 int m=int(attrib.x+.1);
 vec2 uv=abs(N.z)>.6?p.xy:vec2(abs(N.x)>.65?p.y:p.x,p.z);
 vec2 q=uv+vec2(.76,.32)*dot(p,floor(abs(N)+.5));
 float grain=quickMirror?.5:.14*n(q*69.)+.29*n(q*10.)+.39*n(q*3.3)+.18*n(q*23.);
 float bump=grain;
 float rough=.58;
 vec3 base=vec3(.008,.011,.012);
 if(m==0){
 vec2 wall=uv*vec2(3.5,.93);
 float pat=quickMirror?.47:.36*n(wall)+.28*n(wall*2.7)+.19*grain+.17*n(wall*6.1);
 float stain=smoothstep(.22,.53,pat);
 base=vec3(.84,.827,.75)*(.22+.81*stain)*(.49+.54*smoothstep(.44,1.65,p.z))*(.84+.3*grain);
 base*=mix(vec3(.64,.77,.46),vec3(1.),smoothstep(.33,.64,p.z*.35+pat*.52));rough=.77;
 }
 if(m==1||m==11||m==7||m==12||m==13){
 vec2 wood=uv;
 if(m==11&&abs(N.z)<.6)wood=uv.yx;
 float w=quickMirror?.5:n(wood*vec2(7.,1.1));float streak=quickMirror?.5:n(wood*vec2(55.,3.)+w*1.5);
 float lines=quickMirror?.5:.52*w+.25*streak+.23*n(wood*vec2(123.,4.7)+w*4.);
 base=(m==11?vec3(.248,.089,.027):vec3(.059,.029,.015))*(.23+.81*lines)*(.18+1.26*grain);
 bump=.5*grain+.5*lines;rough=.42-.16*streak;
 if(m==7)base=vec3(.31,.024,.018)*(.05+1.49*grain);
 if(m>=12){base=(m==13?vec3(.54,.024,.012):vec3(.29,.011,.009))*(.32+1.03*grain);rough=.71;}
 }
 if(m==3){base=vec3(.031,.042,.048)*(.38+1.14*grain);rough=.28;}
 if(m==4){base=vec3(.97,.96,.84)*val*(.22+.65*smoothstep(.17,.8,grain));
 base=mix(base,vec3(.047,.068,.019),.54*smoothstep(.52,.74,grain)*(1.-smoothstep(.16,1.36,p.z)));rough=.39;}
 if(m==5)base=vec3(.044,.076,.027)*(.42+grain);
 if(m==8){base=vec3(.36,.71,.225)*val*(.69+.57*grain);rough=.49;}
 if(m==9){base=vec3(.58,.254,.057);metalnessFactor=.56;rough=.36;}
 roughnessFactor=clamp(rough+(m==4||m==11||m==3||m==0?.24*(.9-moisture)-.115*pow(moisture,8.):0.)+.23*(grain-.5),.18,.93);
 diffuseColor.rgb=base;
 vec3 grad=dFdx(bump)*normalize(dFdx(vViewPosition))+dFdy(bump)*normalize(dFdy(vViewPosition));
 if(!quickMirror)normal=normalize(normal+grad*(m==4?.46:.23));
 `).replace('#include <opaque_fragment>',`
 float d=distance(cameraPosition,p);
 outgoingLight*=light;
 vec3 reflectedSky=reflect(normalize(p-cameraPosition),N);
 float fres=pow(1.-abs(dot(N,normalize(cameraPosition-p))),3.);
 float env=smoothstep(-.15,.33,reflectedSky.z);
 outgoingLight+=light*(.013+.12*fres)*env*(1.-rough)*vec3(.66,.83,.84)*(.45+grain);
 
 if(m==11||m==7||m==13||m==12){
 float fill=(1.-smoothstep(2.,7.,abs(p.y+20.)))*step(abs(p.x),23.);
 outgoingLight+=base*vec3(.31,.338,.35)*fill*(.17+.66*abs(N.y));
 }
 if(m==11&&N.z>.83&&p.z<2.48){
 vec3 reflected=reflect(normalize(p-cameraPosition),N);
 float band=exp(-pow(abs(p.y+20.-(.54*sin(p.x*.93)))*.8,2.));
 outgoingLight+=vec3(.026,.036,.034)*band*(.38+grain)*pow(1.-max(0.,reflected.z),2.);
 }
 if(m==8)outgoingLight+=base*.034;
 vec3 tungsten=vec3(0.);
 float batch=hash(floor(p.xy*.47));
 float lit=smoothstep(.05+.46*batch,.48+.46*batch,lamps);
 if(m==6)tungsten=vec3(1.8,.84,.28)*mix(.15+.57*storm,1.,lit);
 if(m==2&&p.z>3.&&p.y>19.&&batch>.68)tungsten+=vec3(1.2,.47,.11)*lit;
 if(p.y< -8.&&p.z<9.&&lamps>0.){
 for(int j=0;j<14;j++){
 vec3 diff=p-lanternPos[j]+vec3(0.,0.,.89);
 float intensity=smoothstep(.01+.34*fract(float(j)*.617),.63+.37*fract(float(j)*.79),lamps);
 float k=length(diff);
 if(m==13&&k<.94)tungsten+=vec3(1.92,.23,.026)*intensity*(.8+.25*sin(float(j)*2.3))*(1.-.6*abs(diff.z));
 else tungsten+=intensity*vec3(.44,.134,.026)*exp(-1.42*k)*(.25+.75*max(dot(N,-normalize(diff)),0.));
 }}
 if(m==0||m==1){
 float door=exp(-3.*distance(p,vec3(-1.29,20.1,2.26)))+exp(-3.*distance(p,vec3(5.317,20.96,2.26)));
 tungsten+=vec3(.72,.25,.057)*door;
 }
 tungsten+=vec3(.55,.145,.037)*attrib.w/127.;
 float fog=1.-exp(-.0038*max(d-3.,0.));
 vec3 haze=vec3(.25,.36,.33);
 float inland=smoothstep(43.,56.,length(p.xy-vec2(0.,2.)));
 if(m==10){
 outgoingLight=vec3(.032,.063,.061)*(.47+val*3.+.4*n(p.xy*.2));
 fog=.052+.58*smoothstep(65.,219.,d)+.07*n(p.xy*.069+clock*.005);
 }else if(d>46.)fog+=.17*smoothstep(46.,104.,d);
 if(m!=10){
 outgoingLight=mix(outgoingLight,vec3(.008,.022,.019)+.37*min(outgoingLight,vec3(.095)),inland);
 float bank=inland*(.46+.52*n(p.xy*.163+clock*.005));
 outgoingLight+=bank*vec3(.011,.021,.019);
 }
 float veil=clamp(.0046*(d-5.),0.,.17)*(.5+.51*n(p.xy*.086+clock*.012));
 float mist=m==10?fog*fog+.17*fog:min(.36,fog*fog*.68+.10*fog+veil*.29);
 mist=clamp(mist*(.31+1.25*foggy)+smoothstep(4.,67.,d)*smoothstep(.55,1.,foggy)*.73+.08*rain*smoothstep(12.,68.,d),0.,.97);
 float downpour=smoothstep(.52,1.,rain);
 mist=mix(mist,.99,clamp(downpour*smoothstep(6.,62.,d)*(.71+.27*veil)+smoothstep(.64,1.,foggy)*smoothstep(2.,27.,d),0.,1.));
 vec3 tone=vec3(.82,.99,.985)*daylight+vec3(.43,.53,.91)*blue+vec3(.16,.28,.54)*night;
 float edge=pow(max(0.,dot(normalize(p-cameraPosition),sunDir)),4.)*glow;
 if(m==10)outgoingLight*=1.-edge*.46;
 vec3 fogColor=air+vec3(.33,.093,.02)*edge;
 outgoingLight=mix(outgoingLight*tone+tungsten,fogColor,mist);
 outgoingLight*=1.+.37*blue+.58*night-.09*(1.-storm)*daylight;
 
 outgoingLight=outgoingLight/(1.+outgoingLight*.48);
 #include <opaque_fragment>`);
 };
 return mat;
}
