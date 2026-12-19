import {Wllama} from './index.min.js'
const wasm=new URL('wllama.wasm',location.href).href
self.onmessage=async({data:{prompt,temp}})=>{
 const llm=new Wllama({'single-thread/wllama.wasm':wasm},{logger:{log(){},debug(){},warn(){},error(){}}})
 try{
  const res=await fetch('./qwen.gguf')
  if(!res.ok)throw Error('model unavailable')
  let file
  if(res.body&&res.body.getReader){
   const total=Number(res.headers.get('content-length'))||434005856
   const reader=res.body.getReader(),chunks=[]
   let loaded=0,lastTick=0
   while(true){
    const {done,value}=await reader.read()
    if(done)break
    chunks.push(value);loaded+=value.byteLength
    const now=Date.now()
    if(now-lastTick>160||loaded>=total){
     lastTick=now
     const pct=Math.min(100,Math.round(loaded/total*100))
     postMessage({phase:'正在获取小折模型 · '+Math.round(loaded/1048576)+' / '+Math.round(total/1048576)+' MB ('+pct+'%)',progress:loaded/total})
    }
   }
   file=new Blob(chunks)
  }else file=await res.blob()
  if(file.size!==434005856)throw Error('model incomplete')
  postMessage({phase:'正在加载本地模型…',progress:-1})
  await llm.loadModel([file],{n_ctx:1024,n_threads:1,n_batch:128})
  postMessage({phase:'正在找意想不到的联系…',progress:-1})
  const result=await llm.createCompletion(prompt,{nPredict:88,sampling:{temp,top_p:0.88,repeat_penalty:1.12},stopTokens:[151645,151643]})
  postMessage({result})
 }catch(err){postMessage({error:String(err.stack||err).slice(0,650)})}
}
