importScripts('./icons.js')
const cacheName='fold-preview-110'
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(["./vendor/index.mjs", "./assets/03b5fa9dfa68f274.svg", "./assets/0592efea1376aef0.svg", "./assets/06566f51a9b2a46c.svg", "./assets/080a4a1625647fe1.svg", "./assets/08dd07d01bc1ea25.svg", "./assets/0dcbe50ca2a63b7d.svg", "./assets/16db9837712353f7.svg", "./assets/173a23b373e9f670.svg", "./assets/17e68dc74dd6bbe3.svg", "./assets/192.png", "./assets/1ab74049a49d71f2.svg", "./assets/1b6b06f40703b988.svg", "./assets/1fc3f5ba291461e6.svg", "./assets/20bd6526ae2863dd.svg", "./assets/2122ba9c92e7ea47.svg", "./assets/21acd2883adfc98c.svg", "./assets/2514d5c9502da095.svg", "./assets/328b883881cc1887.svg", "./assets/3682f4518ff64ddb.svg", "./assets/38003b4921d3ea62.svg", "./assets/3e5fedbfbf604d4f.svg", "./assets/3fa0f65f456cd67a.svg", "./assets/40ae69cf5068810b.svg", "./assets/425169c76e863df0.svg", "./assets/4488bec23e881c03.svg", "./assets/4699ec8fd6f027a8.svg", "./assets/47f786fed6c16eb4.svg", "./assets/512.png", "./assets/51779013d1f82065.svg", "./assets/51bfd73522d01ec9.svg", "./assets/5a009ede4fd93596.svg", "./assets/628774504bd2b119.svg", "./assets/66d6aaaab3b26d5c.svg", "./assets/66d79b924a3f3510.svg", "./assets/68bef6e9037ddba7.svg", "./assets/68e353c540adfabd.svg", "./assets/68ec382edb277139.svg", "./assets/6a4c2fbcb628a755.svg", "./assets/6d10e0cfd9d3c2b7.svg", "./assets/70893a17a3f32e8e.svg", "./assets/77860104fc72b42b.svg", "./assets/77c2bd86077608d3.svg", "./assets/7a63ac8269d07003.svg", "./assets/7cb13aab096d0537.svg", "./assets/7e7f5e85cb40a471.svg", "./assets/84d80774ae13bf92.svg", "./assets/8568688240bcd014.svg", "./assets/881c905075e65b72.svg", "./assets/91debdfca358913e.svg", "./assets/954c12dbafd4e3ae.svg", "./assets/9826bcad086ee0a8.svg", "./assets/9c2fb024ed422c6b.svg", "./assets/a14e2be454b8cacb.svg", "./assets/a9fdf1a3458cd4de.svg", "./assets/ad0682755cab1749.svg", "./assets/ae61283629990157.svg", "./assets/b5350e3a96bbfbb6.svg", "./assets/b8736cfc7fc15860.svg", "./assets/b8da7e7b492dfd6b.svg", "./assets/bec8b0dd47686933.svg", "./assets/bf4335743a648d27.svg", "./assets/bfff3b8fabd72482.svg", "./assets/c076c091177c2758.svg", "./assets/c441210f1515c306.svg", "./assets/c5da92d59633ec34.svg", "./assets/cb278f32b031aa2f.svg", "./assets/d017f44017cf601f.svg", "./assets/d1a3409d682037ff.svg", "./assets/d9776b3ffd5e773a.svg", "./assets/dacd675b776fc1a4.svg", "./assets/dcb974922f3301f2.svg", "./assets/df08851b73673485.svg", "./assets/e032dd1292ff0cab.svg", "./assets/e1f32c38665ee8bb.svg", "./assets/e2ce259884711fc5.svg", "./assets/e2e78ac4660f3963.svg", "./assets/e3219b981ac37aeb.svg", "./assets/ef8e0b342eceda47.svg", "./assets/f14a278db7c87a9f.svg", "./assets/fa9e3761d3d7fae6.svg", "./assets/fc6b947066ddee71.svg", "./assets/fold-align0.svg", "./assets/fold-align1.svg", "./assets/fold-align2.svg", "./assets/fold-align3.svg", "./assets/fold-blockquote.svg", "./assets/fold-bold.svg", "./assets/fold-bulletList.svg", "./assets/fold-codeBlock.svg", "./assets/fold-color.svg", "./assets/fold-comments.svg", "./assets/fold-connect.svg", "./assets/fold-copy.svg", "./assets/fold-exportFile.svg", "./assets/fold-fit.svg", "./assets/fold-fold.svg", "./assets/fold-fontSize.svg", "./assets/fold-fullscreen.svg", "./assets/fold-help.svg", "./assets/fold-importFile.svg", "./assets/fold-indent.svg", "./assets/fold-italic.svg", "./assets/fold-members.svg", "./assets/fold-move.svg", "./assets/fold-orderedList.svg", "./assets/fold-outdent.svg", "./assets/fold-pen.svg", "./assets/fold-permissions.svg", "./assets/fold-reading.svg", "./assets/fold-rename.svg", "./assets/fold-replaceText.svg", "./assets/fold-restore.svg", "./assets/fold-selectObject.svg", "./assets/fold-shape.svg", "./assets/fold-spacing.svg", "./assets/fold-strike.svg", "./assets/fold-table.svg", "./assets/fold-tag.svg", "./assets/fold-taskList.svg", "./assets/fold-underline.svg", "./assets/fold-versions.svg", "./app.js", "./desk.js", "./features.js", "./files.js", "./icons.js", "./shell.js", "./studio.js", "./experience.css", "./styles.css", "./index.html", "./manifest.webmanifest"])).then(()=>self.skipWaiting())))
const packVersions={"/office/coop.js": "71d3f7fdd818370b3588", "/office/libreoffice.js": "acf93884e2c35c949c92", "/office/run.js": "c5dca6fd75ebb828a523", "/vendor/asr/notice.txt": "3256963e5946f7903cfb", "/vendor/asr/opencc-license.txt": "960f7fc16d8baa126802", "/vendor/asr/ort-license.txt": "2f07c72751aed99790b8", "/vendor/asr/ort-wasm-simd.wasm": "9bd07bababc65f53d061", "/vendor/asr/ort-wasm.wasm": "bbdcb6b3c7d294577d80", "/vendor/asr/t2cn.js": "477542b4c9e2b64ddfa9", "/vendor/asr/transformers-license.txt": "cfc7749b96f63bd31c3c", "/vendor/asr/transformers.min.js": "bcf7cf304e51f470ed59", "/vendor/asr/whisper-base/config.json": "d1d347fdb422e6347c2f", "/vendor/asr/whisper-base/generation_config.json": "3bba359e33fdd6dc1c10", "/vendor/asr/whisper-base/onnx/decoder_model_merged_quantized.onnx": "a6beb6baabb66f00b6a6", "/vendor/asr/whisper-base/onnx/encoder_model_quantized.onnx": "3e345e977b55620a37c0", "/vendor/asr/whisper-base/preprocessor_config.json": "a6a76d28c93edb273669", "/vendor/asr/whisper-base/tokenizer.json": "27fc476bfe7f17299480", "/vendor/asr/whisper-base/tokenizer_config.json": "2a4c4281cf9f51ac6ccc", "/vendor/asr/whisper-license.txt": "b5d65a59060e68c4ff94", "/vendor/asr/worker.mjs": "886cc2acca0b18a1bf3d", "/vendor/spark/index.min.js": "d49e747541216bcbfcfc", "/vendor/spark/local.mjs": "c1d04a7dbb030fe05e59", "/vendor/spark/qwen-license.txt": "5c22e615b62636af03b7", "/vendor/spark/qwen.gguf": "035b3002748e82bef794", "/vendor/spark/wllama-license.txt": "5866e3bd7e3cbd3f7c8b", "/vendor/spark/wllama.wasm": "529c780d43cb57cb9ac7"}
const packSizes={"/office/LICENSE.txt": 1198, "/office/NotoSansSC-Regular.otf": 8331336, "/office/OFL.txt": 4301, "/office/bin/soffice.data": 27545260, "/office/bin/soffice.data.js.metadata": 26985, "/office/bin/soffice.js": 135829, "/office/bin/soffice.wasm": 52721317, "/office/coop.js": 6454, "/office/engine.html": 1622, "/office/libreoffice.js": 6805, "/office/run.js": 4378, "/vendor/LongCang-Regular.ttf": 5162508, "/vendor/LongCang-Regular.ttf.txt": 4390, "/vendor/MaShanZheng-Regular.ttf": 5857936, "/vendor/MaShanZheng-Regular.ttf.txt": 4397, "/vendor/ZCOOLKuaiLe-Regular.ttf": 1514968, "/vendor/ZCOOLKuaiLe-Regular.ttf.txt": 4398, "/vendor/asr/notice.txt": 15144, "/vendor/asr/opencc-license.txt": 1080, "/vendor/asr/ort-license.txt": 1073, "/vendor/asr/ort-wasm-simd.wasm": 10014674, "/vendor/asr/ort-wasm.wasm": 9223228, "/vendor/asr/t2cn.js": 68854, "/vendor/asr/transformers-license.txt": 11358, "/vendor/asr/transformers.min.js": 897938, "/vendor/asr/whisper-base/config.json": 2248, "/vendor/asr/whisper-base/generation_config.json": 3776, "/vendor/asr/whisper-base/onnx/decoder_model_merged_quantized.onnx": 53707539, "/vendor/asr/whisper-base/onnx/encoder_model_quantized.onnx": 23200850, "/vendor/asr/whisper-base/preprocessor_config.json": 339, "/vendor/asr/whisper-base/tokenizer.json": 2480466, "/vendor/asr/whisper-base/tokenizer_config.json": 282683, "/vendor/asr/whisper-license.txt": 1063, "/vendor/asr/worker.mjs": 1851, "/vendor/chi_sim.traineddata.gz": 1718768, "/vendor/eng.traineddata.gz": 2952873, "/vendor/fold-editor.LICENSE.txt": 42400, "/vendor/fold-editor.js": 451659, "/vendor/index.mjs": 3770, "/vendor/ink-license.txt": 1073, "/vendor/journal-Camera.png": 35211, "/vendor/journal-Cat_face.png": 37653, "/vendor/journal-Cherries.png": 35858, "/vendor/journal-Cherry_blossom.png": 35200, "/vendor/journal-Cloud.png": 18854, "/vendor/journal-Crescent_moon.png": 23957, "/vendor/journal-Headphone.png": 27986, "/vendor/journal-LICENSE.txt": 1141, "/vendor/journal-Love_letter.png": 33406, "/vendor/journal-Paw_prints.png": 26997, "/vendor/journal-Ribbon.png": 37424, "/vendor/journal-Sparkles.png": 21948, "/vendor/journal-Strawberry.png": 29831, "/vendor/journal-Teddy_bear.png": 44142, "/vendor/journal-Tulip.png": 29367, "/vendor/jszip-LICENSE.markdown.txt": 33753, "/vendor/jszip.min.js": 97630, "/vendor/lucide-LICENSE.txt": 3208, "/vendor/lucide-camera.svg": 437, "/vendor/lucide-cat.svg": 512, "/vendor/lucide-cloud-sun.svg": 436, "/vendor/lucide-coffee.svg": 379, "/vendor/lucide-flower-2.svg": 501, "/vendor/lucide-heart.svg": 373, "/vendor/lucide-leaf.svg": 412, "/vendor/lucide-moon-star.svg": 380, "/vendor/lucide-paw-print.svg": 418, "/vendor/lucide-sparkles.svg": 567, "/vendor/pdf-lib-LICENSE.md.txt": 1070, "/vendor/pdf-lib.min.js": 525099, "/vendor/pdf.min.mjs": 430304, "/vendor/pdf.worker.min.mjs": 1244253, "/vendor/pdfjs-dist-LICENSE.txt": 10174, "/vendor/spark/index.min.js": 226415, "/vendor/spark/local.mjs": 1508, "/vendor/spark/qwen-license.txt": 11876, "/vendor/spark/qwen.gguf": 434005856, "/vendor/spark/wllama-license.txt": 1071, "/vendor/spark/wllama.wasm": 2158740, "/vendor/tesseract-core-lstm.wasm.js": 3954181, "/vendor/tesseract.js-core-LICENSE.txt": 11358, "/vendor/tesseract.min.js": 62961, "/vendor/worker.min.js": 111162}
self.addEventListener('message',event=>{
 if(event.data==='fold-pack-sizes')event.ports[0]?.postMessage(packSizes)
})
const packageCache='fold-packages-v1'
const isPackage=path=>path.startsWith('/office/')||(path.startsWith('/vendor/')&&path!=='/vendor/index.mjs')
function packageKey(req){
 const url=new URL(req.url),revision=packVersions[url.pathname]
 if(!revision)return req
 url.searchParams.set('__fold',revision)
 return new Request(url.href,req)
}
async function activateFold(){
 const keys=await caches.keys()
 // Version 67 kept optional assets in the shell cache. Retain it as a
 // read-through cache, pruning only duplicates already in the new shell.
 if(keys.includes('fold-preview-67')){
  const previous=await caches.open('fold-preview-67')
  const entries=await previous.keys()
  await Promise.all(entries.filter(req=>!isPackage(new URL(req.url).pathname)).map(req=>previous.delete(req)))
 }
 await Promise.all(keys.filter(k=>/^fold-preview-\d+$/.test(k)&&k!==cacheName&&k!=='fold-preview-67').map(k=>caches.delete(k)))
 for(const key of [packageCache,'fold-preview-67']){
  if(!keys.includes(key))continue
  const cache=await caches.open(key)
  for(const req of await cache.keys()){
   const url=new URL(req.url)
   if((url.searchParams.get('__fold')||'')!==(packVersions[url.pathname]||''))await cache.delete(req)
  }
 }
 await clients.claim()
}
self.addEventListener('activate',e=>e.waitUntil(activateFold()))
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url)
 if(req.method!=='GET'||url.origin!==location.origin)return
 const writes=[]
 const reply=(async()=>{
  const cache=await caches.open(cacheName)
  if(isPackage(url.pathname)){
   // Feature packages have an independent version so shell updates keep downloads.
   const packs=await caches.open(packageCache)
   const key=packageKey(req)
   const hit=await packs.match(key)||await caches.match(key,{cacheName:'fold-preview-67'})
   if(hit)return hit
   const response=await fetch(req,packVersions[url.pathname]?{cache:'reload'}:{})
   if(url.pathname.startsWith('/vendor/asr/')&&response.headers.get('Content-Type')?.includes('text/html'))return Response.error()
   if(response.status===200&&!response.redirected&&!req.headers.has('Range'))
    writes.push(packs.put(key,response.clone()).catch(()=>{}))
   return response
  }
  if(url.pathname.startsWith('/assets/')||url.pathname==='/vendor/index.mjs'){
   const saved=await cache.match(req,{ignoreSearch:true})
   if(saved)return saved
   const response=await fetch(req)
   if(response.ok)await cache.put(req,response.clone()).catch(()=>{})
   return response
  }
  const cacheKey=req.mode==='navigate'?'/index.html':req
  if(req.mode==='navigate'||/\.(js|css|html|webmanifest)$/.test(url.pathname)||url.pathname==='/'){
   try{
    const response=await fetch(req)
    if(response.ok)writes.push(cache.put(cacheKey,response.clone()).catch(()=>{}))
    return response
   }catch{
    const hit=await cache.match(cacheKey,{ignoreSearch:true})
    if(hit)return hit
    throw new Error('offline')
   }
  }
  const hit=await cache.match(cacheKey,{ignoreSearch:true})
  return hit||fetch(req)
 })()
 e.respondWith(reply)
 e.waitUntil(reply.then(()=>Promise.all(writes),()=>{}))
})
