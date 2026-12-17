const loader=window.villageLoader
const manifest=window.villageFiles
export async function audioBytes(encoded){
 if(!manifest)return Uint8Array.from(atob(encoded),x=>x.charCodeAt(0)).buffer
 return (await download(manifest[encoded][0])).buffer
}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function download([url,size],progress=()=>{}){
 for(let attempt=0;attempt<3;attempt++){
  const abort=new AbortController()
  let timer
  function reset(){clearTimeout(timer);timer=setTimeout(()=>abort.abort(),55000)}
  try{
   reset()
   const r=await fetch(url+(attempt===2?'?retry='+attempt:''),{signal:abort.signal})
   if(!r.ok)throw Error('HTTP '+r.status)
   const reader=r.body.getReader(),bytes=new Uint8Array(size)
   let offset=0
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    reset();bytes.set(value,offset);offset+=value.byteLength;progress(offset)
   }
   if(offset!==size)throw Error('incomplete')
   return bytes
  }catch(e){
   if(attempt===2)throw Error('网络中断或资源下载失败，请重新加载。',{cause:e})
   progress(0,true)
   await wait(450*(1+attempt))
  }finally{clearTimeout(timer)}
 }
}
export async function sceneFiles(keys){
 if(!manifest)return keys.map(s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0)))
 const chunks=keys.map(k=>manifest[k]),queue=chunks.flat(),parts=new Map()
 const total=queue.reduce((sum,[,n])=>sum+n,0)
 let loaded=0
 async function worker(){
  while(queue.length){
   const file=queue.shift()
   let high=0
   const bytes=await download(file,(n,retrying)=>{
    loaded+=Math.max(0,n-high);high=Math.max(high,n)
    loader.status((retrying?'网络较慢，正在重试 · ':'载入山水 · ')+(loaded/1e6).toFixed(1)+' / '+(total/1e6).toFixed(1)+' MB',6+loaded/total*81)
   })
   parts.set(file,bytes)
  }
 }
 loader.status('正在连接场景资源…',5)
 await Promise.all(Array.from({length:2},worker))
 return chunks.map(files=>new Blob(files.map(f=>parts.get(f))))
}
