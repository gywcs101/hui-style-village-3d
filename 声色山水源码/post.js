import * as T from 'three';
export function finish(r){
 const target=new T.WebGLRenderTarget(2,2,{samples:2});
 target.texture.colorSpace=T.SRGBColorSpace;
 target.depthTexture=new T.DepthTexture(2,2);
 const fast=new T.WebGLRenderTarget(2,2)
 fast.texture.colorSpace=T.SRGBColorSpace
 fast.depthTexture=new T.DepthTexture(2,2)
 const quadScene=new T.Scene(),orth=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const uniforms={motion:{value:false},beauty:{value:target.texture},depthMap:{value:target.depthTexture},pixel:{value:new T.Vector2()},lens:{value:1}};
 const material=new T.ShaderMaterial({uniforms,depthWrite:false,depthTest:false,
 vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 u;uniform sampler2D beauty,depthMap;uniform vec2 pixel;uniform float lens;uniform bool motion;
 float zAt(vec2 q){return .04/(1.-.99988889*texture2D(depthMap,q).r);}
 vec3 at(vec2 offset){return texture2D(beauty,u+pixel*offset).rgb;}
 float horizon(float dz,float r){
 return smoothstep(.006,r*.62,dz)*(1.-smoothstep(.25,1.7,dz));
 }
 void main(){
 float z=zAt(u);
 vec3 color=at(vec2(0));
 vec3 blur=(at(vec2(.8,.8))+at(vec2(-.8,.8))+at(vec2(.8,-.8))+at(vec2(-.8,-.8)))*.25;
 float ao=0.;
 if(z<55.){
 for(int i=0;i<8;i++){
 if(motion&&i>=3)break;float a=float(i)*2.4;
 float radius=.038+(motion?.075:.028)*float(i);
 vec2 v=vec2(cos(a),sin(a))*pixel*clamp(radius*lens/z,1.5,30.);
 float d1=z-zAt(u+v),d2=z-zAt(u-v);
 ao+=horizon(d1,radius)+horizon(d2,radius)-horizon(abs(d1-d2)*.5,radius)*step(d1*d2,0.);
 }}
 color=mix(color,blur,.22+.46*smoothstep(24.,95.,z));
 color*=1.-clamp(ao*(motion?.072:.034),0.,.36);
 vec2 screen=2.*u-1.;
 color*=1.-.105*dot(screen,screen);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`});
 quadScene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
 return (scene,cam,w,h,lens,moving)=>{
 const surface=moving?fast:target
 uniforms.motion.value=moving
 uniforms.beauty.value=surface.texture
 uniforms.depthMap.value=surface.depthTexture
 if(w!==surface.width||h!==surface.height)surface.setSize(w,h);uniforms.pixel.value.set(1/w,1/h)
 uniforms.lens.value=w*lens*.5;
 r.setRenderTarget(surface);r.render(scene,cam);r.setRenderTarget(null);r.render(quadScene,orth);
 }
}
