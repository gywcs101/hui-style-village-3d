import * as T from 'three'

// Merge distant vertices only within a material group. Keep the original attributes.
export function forestLOD(geo){
 const pos=geo.attributes.position, type=geo.attributes._surface
 if(!type||geo.index)return geo
 const cells=new Map(),indices=[],tri=[]
 for(let i=0;i<pos.count;i++){
  const m=type.getX(i),size=m===8?.19:.047
  const key=[m,Math.round(pos.getX(i)/size),Math.round(pos.getY(i)/size),Math.round(pos.getZ(i)/size)].join('/')
  if(!cells.has(key))cells.set(key,i)
  tri[i%3]=cells.get(key)
  if(i%3===2&&tri[0]!==tri[1]&&tri[1]!==tri[2]&&tri[2]!==tri[0])indices.push(...tri)
 }
 const lod=new T.BufferGeometry()
 for(const [name,attr] of Object.entries(geo.attributes))lod.setAttribute(name,attr)
 lod.setIndex(indices);lod.boundingSphere=geo.boundingSphere
 return lod
}

// For small reflections collapse sub-pixel leaf and roof detail only.
// Other surfaces keep every original vertex, including emissive windows and lamps.
export function reflectionLOD(geo){
 const pos=geo.attributes.position, types=geo.attributes._surface
 if(!types||geo.index||pos.count<3000)return geo
 const cells=new Map(), index=[], tri=[0,0,0]
 for(let i=0;i<pos.count;i++){
  const m=types.getX(i)
  let id=i
  if(m===8||m===3){
   const step=m===8?.095:.055
   const key=((Math.round(pos.getX(i)/step)*16384+Math.round(pos.getY(i)/step))*16384+Math.round(pos.getZ(i)/step))*2+(m===8?1:0)
   id=cells.get(key)
   if(id===undefined){id=i;cells.set(key,id)}
  }
  tri[i%3]=id
  if(i%3===2&&tri[0]!==tri[1]&&tri[1]!==tri[2]&&tri[2]!==tri[0])index.push(tri[0],tri[1],tri[2])
 }
 if(!index.length||index.length>pos.count*.92)return geo
 const lod=new T.BufferGeometry()
 for(const [name,attr] of Object.entries(geo.attributes))lod.setAttribute(name,attr)
 lod.setIndex(index);lod.boundingSphere=geo.boundingSphere
 return lod
}

export function motionBudget(){
 const stats=document.getElementById('stats')
 let period=0,lastMove=-Infinity,scale=.72,quality=-1,avg=22,lastTune=0,lastReport=0,count=0,wasMoving=false
 return (now,ms,moved,tier)=>{
  if(moved)lastMove=now
  const moving=now-lastMove<420
  const changed=moving!==wasMoving||tier!==quality
  if(tier!==quality){quality=tier;scale=[.60,.72,.75][tier]}
  if(changed){lastTune=now;avg=22}
  if(moving&&wasMoving&&ms>0){
   avg+=.16*(Math.min(ms,100)-avg)
   if(now-lastTune>650&&avg>32&&scale>.60){scale=Math.max(.60,scale-.075);lastTune=now}
   if(now-lastTune>1650&&avg<19&&scale<.75&&tier>0){scale=Math.min(.75,scale+.075);lastTune=now}
  }
  wasMoving=moving
  if(lastReport===0||ms>1000){lastReport=now;count=0;period=0}
  count++
  if(now-lastReport>480||changed){
   if(!stats.hidden){
    if(now-lastReport>480)period=(now-lastReport)/count
    stats.textContent=(moving?'漫游':'静止')+'　'+(period?Math.round(1000/period):'…')+' FPS\n平均帧间隔　'+(period?period.toFixed(1):'…')+' ms\n渲染比例　'+Math.round((moving?scale:1)*100)+'%\n水面反射　'+(moving?'简化':'完整')
   }
   lastReport=now;count=0
  }
  return {moving,changed,scale:moving?scale:1}
 }
}
