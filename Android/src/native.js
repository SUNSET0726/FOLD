'use strict'
;(()=>{
 let port,file,pos=0,incoming=null
 window.foldNative={save(blob,name){
  if(!port||file)return toast(file?'请先完成上一次保存':'保存功能正在准备，请重试')
  file=blob;pos=0;port.postMessage('save:'+JSON.stringify({name,size:blob.size,type:blob.type}))
 }}
 window.print=()=>port?.postMessage('print')
 const syncTheme=()=>port?.postMessage('theme:'+(document.documentElement.dataset.theme==='dark'?'dark':'light'))
 new MutationObserver(syncTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
 addEventListener('message',e=>{
  if(e.data!=='fold-native'||!e.ports[0])return
  if(port)port.close()
  file=null;pos=0;incoming=null
  port=e.ports[0]
  syncTheme()
  port.onmessage=async({data})=>{
   if(typeof data==='string'&&data.startsWith('import:')){
    if(data.startsWith('import:start:')){
     try{const meta=JSON.parse(data.slice(13));incoming={name:meta.name||'导入文件',type:meta.type||'application/octet-stream',parts:[]}}catch{incoming=null}
     return
    }
    if(data.startsWith('import:chunk:')&&incoming){
     try{
      const bin=atob(data.slice(13)),arr=new Uint8Array(bin.length)
      for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i)
      incoming.parts.push(arr)
     }catch{incoming=null}
     return
    }
    if(data==='import:end'&&incoming){
     const cur=incoming;incoming=null
     const f=new File(cur.parts,cur.name,{type:cur.type})
     window.foldOpenExternalFile?.(f)
     return
    }
    if(data.startsWith('import:error:')){
     incoming=null;toast(data.slice(13)||'无法读取该文件')
     return
    }
    if(data.startsWith('import:text:')){
     window.foldOpenExternalText?.(data.slice(12))
     return
    }
   }
   if(!file)return
   if(data!=='next'){
    file=null
    if(data!=='cancel')toast(data==='done'?'已保存到设备':'保存失败，请重试')
    return
   }
   if(pos>=file.size)return port.postMessage('end')
   try{
    const slice=file.slice(pos,pos+98304)
    const b64=await new Promise((ok,fail)=>{
     const r=new FileReader()
     r.onload=()=>ok(r.result.split(',')[1]);r.onerror=fail;r.readAsDataURL(slice)
    })
    pos+=slice.size;port.postMessage('chunk:'+b64)
   }catch{port.postMessage('abort')}
  }
  port.postMessage('ready')
 })
})()
