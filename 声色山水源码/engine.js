import {sceneFiles} from './assets.js';
const loadUI=window.villageLoader;
import {U,tick} from './weather.js';
import {common,skyDome} from './sky.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {finish} from './post.js';
import {physical} from './material.js';
const clock={value:0};
async function unpack(src){
 const b=src;
 return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
async function start(){
 if(!g)throw Error('无法使用 WebGL 2，请开启浏览器硬件加速并重新启动浏览器。');
 if(!window.DecompressionStream)throw Error('浏览器不支持模型解压，请更新浏览器。');
 const r=new T.WebGLRenderer({canvas:c,context:g,alpha:false,antialias:true});
 const composite=finish(r);
 const [lightBytes,modelBytes]=await sceneFiles(['!VOL!',mesh]);
 loadUI?.status('正在还原模型与光影…',89);
 const field=new T.Data3DTexture(new Uint8Array(await unpack(lightBytes)),468,456,84);
 field.format=T.RedFormat;field.magFilter=field.minFilter=T.LinearFilter;field.needsUpdate=true;
 const model=await new GLTFLoader().parseAsync(await unpack(modelBytes),'');
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,1,.04,360),mirror=cam.clone();
 const sky=new T.Color(.182,.273,.26);
 scene.background=sky;scene.add(skyDome());
 r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.shadowMap.autoUpdate=false;
 U.lanternPos={value:Array.from({length:14},()=>new T.Vector3())};
 let quality=-1,shadowAt=-1;
 
 const hemi=new T.HemisphereLight(new T.Color(.731,.946,.905),new T.Color(.26,.338,.308),1.98);
 hemi.position.set(0,0,1);scene.add(hemi);
 const sun=new T.DirectionalLight(0xe5faff,1.08);sun.position.set(-4,-6,10);scene.add(sun,sun.target);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-39,right:39,bottom:-39,top:39,near:.5,far:185});
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00036;sun.shadow.normalBias=.032;
 
 const mat=physical(field,clock),lanterns=[],groups=new Map();
 model.scene.traverse(o=>{if(o.isMesh){let ar=groups.get(o.geometry)||[];ar.push(o);groups.set(o.geometry,ar)}});
 for(let [geo,ar] of groups){
 if(ar.length>1){
 let obj=new T.InstancedMesh(geo,mat,ar.length);
 ar.forEach((o,i)=>{o.updateMatrix();obj.setMatrixAt(i,o.matrix)});
 obj.computeBoundingSphere();scene.add(obj)
 }else{
 let o=ar[0];o.material=mat;scene.add(o);
 if(o.userData.lamp)lanterns.push(o)
 }}
 for(const o of scene.children)if(o.material===mat){
 o.receiveShadow=true;
 o.geometry.computeBoundingSphere();
 o.castShadow=o.geometry.boundingSphere.radius<63&&!o.userData.forest;
 }
 lanterns.forEach((o,i)=>U.lanternPos.value[i].copy(o.position));
 const rt=new T.WebGLRenderTarget(800,450,{type:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter});
 const water=new T.Mesh(new T.PlaneGeometry(180,180),new T.ShaderMaterial({
 uniforms:{...U,refl:{value:rt.texture},time:clock,wet:{value:1},size:{value:new T.Vector2()}},
 vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:waterFragment,side:T.DoubleSide}));
 scene.add(water);
 const rainU={time:clock,wind:U.wind,rain:U.rain,night:U.night};for(let k of ['eye','dir','rightV','upV','lens'])rainU[k]={value:k=='lens'?new T.Vector2():new T.Vector3()};
 const lines=new T.BufferGeometry();lines.setAttribute('position',new T.BufferAttribute(new Float32Array(192000*3),3));
 const drops=new T.LineSegments(lines,new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:rainU,transparent:true,depthWrite:false,
 vertexShader:rainV.replace('#version 300 es','precision highp float;'),fragmentShader:rainF.replace('#version 300 es','')}));
 drops.frustumCulled=false;scene.add(drops);
 let last=0,lastMirror=-1,scale=1,lastMove=0,lag=0;
 function resize(){
 const ratio=scale*Math.min(1.65,devicePixelRatio,1920/innerWidth,1200/innerHeight);
 r.setSize(Math.max(1,Math.round(innerWidth*ratio)),Math.max(1,Math.round(innerHeight*ratio)),false);
 rt.setSize(Math.max(1,Math.round(c.width*[.4,.66,.94][Math.max(quality,0)])),Math.max(1,Math.round(c.height*[.4,.66,.94][Math.max(quality,0)])));
 water.material.uniforms.size.value.set(c.width,c.height);dirty=true;
 }
 onresize=resize;resize();
 const look=new T.Vector3();
 function frame(now){
 if(document.hidden){last=now;requestAnimationFrame(frame);return}
 let ms=now-last;if(!dirty&&ms<31){requestAnimationFrame(frame);return}
 let dt=Math.min(.19,ms*.001);last=now;time+=dt;clock.value=time;
 fly(dt);
 const w=tick(now);
 visit();listen(w,eye,az,now);
 lines.setDrawRange(0,2*Math.floor(14100+[31000,62000,81900][w.tier]*clamp((w.rain-.46)/.54,0,1)));
 const {tier,wind,cloud,night,daylight,blue,glow,storm,rain}=w;
 if(tier!==quality){
 quality=tier;let size=[512,1024,2048][tier];
 sun.shadow.mapSize.set(size,size);sun.shadow.map?.dispose();sun.shadow.map=null;
 sun.shadow.camera.left=sun.shadow.camera.bottom=tier?-39:-21;
 sun.shadow.camera.right=sun.shadow.camera.top=tier?39:21;
 sun.shadow.camera.updateProjectionMatrix();resize();
 }
 hemi.color.setRGB(.731,.946,.905).lerp(new T.Color(.88,.69,.54),glow).lerp(new T.Color(.37,.51,1.),blue+night);
 hemi.intensity=daylight*(2.14-.16*storm)+.97*blue+.44*night;hemi.intensity*=1-.29*rain**4;hemi.intensity+=w.flash*3;
 sun.color.set(0xe5faff).lerp(new T.Color(1,.42,.138),glow).lerp(new T.Color(.39,.61,1.),night);
 sun.intensity=(1-storm*.74)*(daylight*(3.42-.46*cloud)+night*.49+blue*.5);
 const direction=U.sunDir.value.clone().lerp(U.moonDir.value,night).normalize();
 direction.z=Math.max(.06,direction.z);direction.normalize();
 sun.target.position.set(tier?0:Math.round(eye[0]),tier?3:Math.round(eye[1]),1);
 sun.position.copy(direction).multiplyScalar(86).add(sun.target.position);
 sun.shadow.intensity=(1-storm*.98)*(.3+.7*daylight);
 if(now-shadowAt>180||shadowAt<0||dirty){r.shadowMap.needsUpdate=true;shadowAt=now}
 
 if(dirty){lastMove=now;lag=ms>80?lag+1:Math.max(0,lag-1)}
 let factor=lag>3&&now-lastMove<500?.65:1;
 if(scale!==factor){scale=factor;resize()}
 const {sin:S,cos:C}=Math,dir=[-S(az)*C(el),C(az)*C(el),-S(el)],aspect=c.width/c.height;
 let lens=f*Math.min(1,1.95/aspect)*Math.max(1,Math.min(1.38,.85/aspect));
 cam.aspect=aspect;cam.fov=360/Math.PI*Math.atan(1/(lens*aspect));cam.updateProjectionMatrix();
 cam.position.fromArray(eye);cam.up.set(0,0,1);cam.lookAt(look.fromArray(dir).add(cam.position));
 for(let o of lanterns){
 let phase=o.position.x*.27+o.position.y*.13;
 o.rotation.y=(.013+wind*.22+.22*wind**4)*(.65*S(time*1.33+phase)+.35*S(time*.87+phase*1.7));
 o.rotation.x=(.007+.14*wind+.09*wind**4)*S(1.27*time+phase+.85);
 }
 if(dirty||(!document.getElementById("wx").hidden&&now-lastMirror>55)||now-lastMirror>[450,230,96][tier]){
 mirror.copy(cam);mirror.position.z*=-1;mirror.up.set(0,0,-1);mirror.lookAt(look.set(dir[0],dir[1],-dir[2]).add(mirror.position));
 drops.visible=water.visible=false;r.setRenderTarget(rt);r.render(scene,mirror);r.setRenderTarget(null);
 lastMirror=now;dirty=false
 }
 drops.visible=rain>.001;water.visible=true;water.material.uniforms.wet.value=rain*1.7;
 rainU.eye.value.fromArray(eye);rainU.dir.value.fromArray(dir);rainU.rightV.value.set(C(az),S(az),0);
 rainU.upV.value.set(-S(az)*S(el),C(az)*S(el),C(el));rainU.lens.value.set(lens,lens*aspect);
 composite(scene,cam,c.width,c.height,lens);requestAnimationFrame(frame)
 }
 loadUI?.status('正在绘制第一帧…',96)
 await new Promise(resolve=>requestAnimationFrame(resolve))
 ready=true;update();frame(performance.now())
 if(loadUI)requestAnimationFrame(()=>{if(ready){loadUI.done();document.getElementById('entry').showModal()}})
}
function fallback(e){document.querySelector("#entry").close();console.warn(e);ready=false;hint.textContent=/[一-龥]/.test(e.message||'')?e.message:'三维渲染失败，请开启硬件加速或重新加载。';loadUI?.fail(hint.textContent);document.getElementById('gesture').textContent=hint.textContent}
c.onwebglcontextlost=fallback;start().catch(fallback);
