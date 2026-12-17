import * as T from 'three';
import {U} from './weather.js';
export const common='uniform vec3 air,sunDir,moonDir;uniform float daylight,cloud,rain,foggy,wind,moisture,glow,lamps,night,blue,tier,drift,storm,flash;';
export function skyDome(){
 const o=new T.Mesh(new T.SphereGeometry(1,48,24),new T.ShaderMaterial({
 uniforms:U,side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 ray;void main(){ray=position;vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=clip.xyww;}`,
 fragmentShader:common+`
 varying vec3 ray;
 float rand(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(rand(i),rand(i+vec2(1,0)),q.x),mix(rand(i+vec2(0,1)),rand(i+1.),q.x),q.y);}
 float fb(vec2 p){
 float a=.52,r=0.;for(int i=0;i<7;i++){
 if(float(i)>3.+tier*1.5)break;
 r+=a*noise(p);p=mat2(1.66,1.31,-1.31,1.66)*p+3.47;a*=.49;
 }return r;}
 void main(){
 vec3 v=normalize(ray);float z=max(.0,v.z);
 float ds=length(v-sunDir),dm=length(v-moonDir);
 float side=pow(max(dot(v,sunDir),0.),2.);
 float visible=(1.-storm)*smoothstep(-.04,.17,sunDir.z);
 float warm=glow*pow(side,.65);
 vec3 horizon=mix(air,vec3(1.,.39,.116),warm);
 vec3 zenith=vec3(.042,.229,.536)*daylight+vec3(.03,.031,.146)*blue+vec3(.002,.006,.026)*night;
 vec3 color=mix(horizon,zenith,smoothstep(.0,.88,z));
 color=mix(color,vec3(.89,.182,.079)*(.67+.33*side),warm*(1.-smoothstep(.18,.65,z)));
 color+=vec3(.67,.134,.083)*blue*side*exp(-z*4.);
 color+=vec3(.54,.41,.16)*visible*exp(-ds*5.);
 color+=vec3(.135,.23,.37)*night*exp(-dm*9.);
 vec2 uv=v.xy/(z+.19)*2.04+vec2(drift*.011,0.);
 float c=fb(uv*vec2(1.13,2.1));
 float wisps=fb(uv*vec2(2.,6.)-drift*.006);
 c+=.17*(wisps-.5);
 float mask=smoothstep(.65-.51*cloud,.95-.52*cloud,c)*smoothstep(0.,.21,cloud);
 float edge=clamp(.5+(fb(uv*vec2(1.13,2.1)-sunDir.xy*.073)-c)*4.,0.,1.);
 vec3 clouds=(mix(vec3(.91,.88,.83),vec3(.207,.286,.282),storm)*daylight+blue*vec3(.19,.121,.28)+night*vec3(.023,.04,.087))*(.55+.73*edge);
 clouds=mix(clouds,mix(vec3(.24,.031,.111),vec3(1.,.51,.121),edge),warm);
 clouds+=warm*vec3(1.,.27,.035)*exp(-ds*3.7);
 color=mix(color,vec3(.104,.084,.238),warm*smoothstep(.26,.55,z)*.87);
 clouds*=1.-warm*.66*smoothstep(.28,.56,z);
 float sun=(1.-smoothstep(.020,.024,ds))*visible;
 float moon=(1.-smoothstep(.021,.024,dm))*night;
 color+=sun*vec3(4.,3.,1.57)+moon*vec3(.9,1.,1.25);
 vec2 st=(v.xy/(1.+z))*400.;
 color+=step(.996,rand(floor(st)))*(1.-smoothstep(.02,.27,length(fract(st)-.5)))*night*.88;
 color=mix(color,clouds,mask*(1.-.28*sun));
 color=mix(color,air*.79,storm*.78);
 color=mix(color,air,smoothstep(.46,1.,foggy)*.75);
 color*=1.-.44*pow(cloud,12.)*(1.-edge);
 color+=flash*vec3(.57,.7,1.)*(.4+c);
 color+=(rand(gl_FragCoord.xy)-.5)*.002;
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`}));
 o.frustumCulled=false;o.renderOrder=30;return o;
}
