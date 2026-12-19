import {pipeline,env} from './transformers.min.js'

import {Converter} from './t2cn.js'
const simplify=Converter({from:'tw',to:'cn'})
env.allowRemoteModels=false
env.allowLocalModels=true
env.localModelPath=new URL('./',self.location.href).href
env.useBrowserCache=false
env.backends.onnx.wasm.wasmPaths=env.localModelPath
env.backends.onnx.wasm.numThreads=1
env.backends.onnx.wasm.proxy=false

self.onmessage=async({data:{samples,language}})=>{
 let stage='load'
 try{
  const files=new Map()
  const decode=await pipeline('automatic-speech-recognition','whisper-base',{
   quantized:true,local_files_only:true,
   progress_callback:m=>{
    if(m.status!=='progress'&&m.status!=='done')return
    if(m.loaded)files.set(m.file,m.loaded)
    postMessage({type:'load',bytes:[...files.values()].reduce((a,b)=>a+b,0)})
   }
  })
  stage='decode'
  const rate=16000,parts=[]
  // Cut long clips near a quiet boundary so we avoid splitting words.
  for(let start=0;start<samples.length;){
   let end=Math.min(samples.length,start+28*rate)
   if(end<samples.length){
    let best=Infinity,split=end
    for(let i=end-3*rate;i<end;i+=320){
     let power=0
     for(let j=i;j<i+320;j++)power+=samples[j]*samples[j]
     if(power<best){best=power;split=i+160}
    }
    end=split
   }
   postMessage({type:'progress',start:start/rate,end:end/rate,total:samples.length/rate})
   const audio=samples.subarray(start,end)
   let power=0
   for(const v of audio)power+=v*v
   if(power>audio.length*1e-7){
    const result=await decode(audio,{...(language?{language}:{}),task:'transcribe',do_sample:false,max_new_tokens:384})
    const text=simplify(result.text.trim())
    if(text)parts.push({start:start/rate,text})
   }
   start=end
  }
  postMessage({type:'done',parts})
 }catch(err){postMessage({type:'error',stage,message:String(err.message).slice(0,220)})}
}
