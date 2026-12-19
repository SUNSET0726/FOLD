'use strict'
const formats=[
 ['Word 转 PDF','.docx'],['PDF 转 Word','.pdf'],['图片转 PDF','image/png,image/jpeg',true],['PDF 转图片','.pdf'],
 ['Markdown 转 Word','.md,.txt'],['Word 转 Markdown','.docx'],['Excel 转 PDF','.xlsx'],['PPT 转 PDF','.pptx'],
 ['合并 PDF','.pdf',true],['拆分 PDF','.pdf'],['压缩 PDF','.pdf'],['页面管理','.pdf']]
function fileOptions(){
 const section=(label,ids)=>h(label)+ids.map(i=>line('convertFile:'+i,['doc','exportFile','photo','reading','importFile','note','table','project','copy','move','fit','outline'][i],formats[i][0])).join('')
 return '<div class="conversionGroups">'+section('转为 PDF',[0,6,7,2])+section('从 PDF 导出',[1,3])+line('scanDocument','camera','扫描件转文档','离线识字')+section('Word 与 Markdown',[4,5])+section('整理 PDF',[8,9,10,11])+'</div>'
}
function uploadSurface(input,label){
 const host=document.createElement('div')
 host.className='uploadSurface'
 host.innerHTML=I('importFile',30)+'<div><b>'+esc(label)+'</b><span></span></div>'+I('insert',23)
 input.before(host);host.append(input);input.setAttribute('aria-label',label)
 const note=host.querySelector('span')
 note.textContent=input.accept.replaceAll('image/','').replaceAll('application/','').replaceAll(',',' · ').toUpperCase()
 input.addEventListener('change',()=>{if(input.files.length)host.querySelector('b').textContent='已选择 '+input.files.length+' 个文件'})
}
function fileFlow(i){
 const [title,accept,multi]=formats[i]
 sheet(title,'<div class="fields"><input type="file" accept="'+accept+'" '+(multi?'multiple':'')+'><div class="sources"></div><label>输出名称<input value="'+title+'"></label>'+(+i===11?'<input id="pages" placeholder="按顺序填写页码，例如 3,1,2">':'')+'<small role="status">'+([0,6,7].includes(+i)?'下载文字版 PDF（不可选字），不保留原排版和插图。':+i===1?'仅提取文字层，扫描件需要先做文字识别。':'原件会保留在本机 ^^')+'</small>'+primary('convertNow','开始转换')+'</div>')
 const picker=dlg.querySelector('input'),status=dlg.querySelector('small'),button=dlg.querySelector('.primary'),name=dlg.querySelector('label input'),order=$('#pages')
 const sources=dlg.querySelector('.sources')
 uploadSurface(picker,multi?'选择文件（可多选）':'选择文件')
 let engine
 if([0,6,7].includes(+i)){
  const supported=supportsLayout()
  const note='首次加载约 90 MB，文件在此设备上排版。字体和分页可能有差异。'
  const simple='仅提取文字，不保留图片与表格。'
  engine=document.createElement('select');engine.hidden=true;engine.setAttribute('aria-label','转换方式')
  engine.innerHTML='<option value="layout">保留排版</option><option value="simple">仅文字</option>'
  const modes=document.createElement('div');modes.className='protocolSwitch engines'
  modes.innerHTML='<button type="button">保留排版</button><button type="button">仅文字</button>'
  status.before(engine,modes)
  engine.onchange=()=>{Array.from(modes.children).forEach((b,j)=>b.setAttribute('aria-pressed',j===engine.selectedIndex));status.textContent=engine.value==='layout'?note:(supported?'':'此浏览器暂不支持排版引擎。')+simple}
  modes.firstChild.disabled=!supported
  Array.from(modes.children).forEach((b,j)=>b.onclick=()=>{if(!engine.disabled){engine.selectedIndex=j;engine.onchange();clearOutput()}})
  engine.value=supported?'layout':'simple';engine.onchange()
 }
 const clearOutput=()=>dlg.querySelectorAll('.compareAction,.saveOutput').forEach(el=>el.remove())
 let files=[]
 const list=()=>{sources.innerHTML=files.map((f,k)=>'<div><button type="button" class="blue" data-preview="'+k+'">预览</button> '+esc(f.name)+(k?'<button type="button" class="blue" data-up="'+k+'">上移</button>':'')+'</div>').join('')}
 sources.onclick=e=>{if(e.target.dataset.preview!==undefined)return previewFile(files[+e.target.dataset.preview]);const k=+e.target.dataset.up;if(k){[files[k],files[k-1]]=[files[k-1],files[k]];list()}}
 picker.onchange=()=>{clearOutput();files=Array.from(picker.files);list();if(files.length)name.value=files[0].name.replace(/\.[^.]+$/,'')}
 button.onclick=async e=>{
  e.stopPropagation()
  if(!files.length||+i===8&&files.length<2){status.textContent=+i===8?'至少选择两份 PDF':'先选一个文件吧 ^^';return}
  if(files.some(f=>!accept.split(',').some(t=>t.startsWith('.')?f.name.toLowerCase().endsWith(t):t===f.type||t==='image/jpeg'&&/\.jpe?g$/i.test(f.name)||t==='image/png'&&/\.png$/i.test(f.name)))){status.textContent='不支持这种文件格式，请重新选择';return}
  if(files.reduce((n,f)=>n+f.size,0)>80000000){status.textContent='这批文件超过 80 MB，请分批处理';return}
  if(engine)engine.disabled=true;clearOutput();button.disabled=picker.disabled=true;sources.inert=true;status.textContent='处理中…'
  const job=processingControl(button,status),{live,signal}=job
  if(engine?.value==='layout')status.textContent='等待排版…'
  try{
   const selected=[...files]
   const convert=async()=>{
    if(engine?.value==='layout')return [await deviceJob(live,()=>officeLayout(selected[0],+i,status,signal)),'pdf']
    return convertLocal(+i,selected,order?.value,live,msg=>{if(live())status.textContent=msg})
   }
   const [data,ext]=await interruptible(convert(),signal)
   if(!live())return
   const out=outputName(name.value.trim()||title,ext)
   {
    blob(data,out)
    if(ext==='pdf'){
     const save=document.createElement('button')
     save.type='button';save.className='blue saveOutput';save.textContent='再次下载 PDF'
     save.onclick=()=>blob(data,out);button.after(save)
    }
    if([0,1,4,5,6,7].includes(+i)){
     const compare=document.createElement('button'),original=files[0]
     compare.className='blue compareAction';compare.textContent='前后对照';button.after(compare)
     compare.onclick=()=>compareFiles(original,new File([data],out))
    }
   }
   rememberOutput(data,out)
   ;(S.conversions??=[]).unshift(date()+' · '+title+' · '+out);S.conversions.length=Math.min(30,S.conversions.length);persist()
   status.textContent='已生成 '+out+(ext==='pdf'?'。若打开预览，可用「分享」存储到文件。':'')
  }catch(err){if(!live())return;status.textContent=err.name==='QuotaExceededError'?'空间不足，腾出一些空间后再试试':err.name==='PasswordException'||/encrypted/i.test(err.message)?'文件受密码保护':err.user||'文件可能损坏或格式不支持，请换一份试试'}
  finally{job.finish();if(engine)engine.disabled=false;picker.disabled=button.disabled=false;sources.inert=false}
 }
}
function conversionError(user){throw Object.assign(new Error(user),{user})}
function supportsLayout(){
 return typeof globalThis.WebAssembly?.Suspending==='function'&&typeof WebAssembly.promising==='function'
}
function xmlClean(s){
 return esc(String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,''))
}
function inlineRuns(text){
 const out=[],re=/\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g
 let last=0,m
 while((m=re.exec(text))){
  if(m.index>last)out.push('<w:r><w:t xml:space="preserve">'+xmlClean(text.slice(last,m.index))+'</w:t></w:r>')
  if(m[1])out.push('<w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">'+xmlClean(m[1])+'</w:t></w:r>')
  else if(m[2])out.push('<w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve">'+xmlClean(m[2])+'</w:t></w:r>')
  else if(m[3])out.push('<w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:shd w:val="clear" w:fill="F1F3F7"/></w:rPr><w:t xml:space="preserve">'+xmlClean(m[3])+'</w:t></w:r>')
  last=re.lastIndex
 }
 if(last<text.length)out.push('<w:r><w:t xml:space="preserve">'+xmlClean(text.slice(last))+'</w:t></w:r>')
 return out.join('')||'<w:r><w:t xml:space="preserve"></w:t></w:r>'
}
function parseMarkdownBlocks(text){
 const out=[]
 for(const raw of String(text||'').split(/\r?\n/)){
  const t=raw.trimEnd()
  if(!t.trim()){out.push({type:'p',text:''});continue}
  if(/^### /.test(t))out.push({type:'h3',text:t.slice(4)})
  else if(/^## /.test(t))out.push({type:'h2',text:t.slice(3)})
  else if(/^# /.test(t))out.push({type:'h1',text:t.slice(2)})
  else if(/^> /.test(t))out.push({type:'quote',text:t.slice(2)})
  else if(/^[-*] /.test(t))out.push({type:'bullet',text:t.slice(2)})
  else out.push({type:'p',text:t})
 }
 return out
}
async function extractPdfBlocks(doc,live,progress){
 const blocks=[]
 for(let n=1;n<=doc.numPages;n++){
  progress('正在整理第 '+n+' / '+doc.numPages+' 页')
  if(!live())throw Error()
  const page=await doc.getPage(n)
  const content=await page.getTextContent()
  const lines=[]
  for(const item of content.items){
   if(!item.str)continue
   const x=item.transform[4],y=item.transform[5],fs=Math.max(6,Math.hypot(item.transform[0],item.transform[1])||item.height||12),w=item.width||0
   let row=lines.find(r=>Math.abs(r.y-y)<=Math.max(3,Math.min(r.fs,fs)*0.45))
   if(!row){row={y,fs,items:[]};lines.push(row)}
   row.fs=Math.max(row.fs,fs);row.items.push({x,w,fs,str:item.str})
  }
  page.cleanup()
  if(!lines.length)continue
  lines.sort((a,b)=>b.y-a.y)
  const built=lines.map(r=>{
   r.items.sort((a,b)=>a.x-b.x)
   let text='',prevEnd=null
   for(const it of r.items){
    if(prevEnd!==null){
     const gap=it.x-prevEnd
     if(gap>it.fs*1.8)text+='\t'
     else if(gap>it.fs*0.26&&!/[\u4e00-\u9fff]$/.test(text)&&!/^[\u4e00-\u9fff]/.test(it.str))text+=' '
     else if(gap>it.fs*0.65)text+=' '
    }
    text+=it.str;prevEnd=it.x+it.w
   }
   return {y:r.y,fs:r.fs,x:r.items[0].x,endX:prevEnd||r.items[0].x,text:text.trim()}
  }).filter(r=>r.text)
  if(!built.length)continue
  const sizes=built.map(r=>r.fs).sort((a,b)=>a-b),bodySize=sizes[Math.floor(sizes.length/2)]||12
  const gaps=[]
  for(let k=1;k<built.length;k++){const g=built[k-1].y-built[k].y;if(g>2&&g<bodySize*3)gaps.push(g)}
  gaps.sort((a,b)=>a-b)
  const lineGap=gaps[Math.floor(gaps.length/2)]||bodySize*1.45
  const maxRight=Math.max(...built.map(r=>r.endX)),minLeft=Math.min(...built.map(r=>r.x)),span=Math.max(100,maxRight-minLeft)
  if(blocks.length)blocks.push({type:'pageBreak'})
  let cur=null
  for(let k=0;k<built.length;k++){
   const r=built[k],isHead=r.fs>=bodySize*1.22&&r.text.length<=48
   if(isHead){
    if(cur){blocks.push(cur);cur=null}
    blocks.push({type:r.fs>=bodySize*1.45?'h1':'h2',text:r.text});continue
   }
   const prev=k?built[k-1]:null,vGap=prev?prev.y-r.y:999
   const prevLooksFull=prev&&(prev.endX-minLeft)>=span*0.68
   const prevEndsSentence=prev&&/[。！？!?.:：;；]$/.test(prev.text)
   const isList=/^(?:[-•·*]|\d+[.、)])\s/.test(r.text)
   if(cur&&vGap<=lineGap*1.45&&prevLooksFull&&!prevEndsSentence&&!isList&&Math.abs(r.x-prev.x)<=bodySize*2.5){
    const joiner=/[\u4e00-\u9fff]$/.test(cur.text)&&/^[\u4e00-\u9fff]/.test(r.text)?'':' '
    cur.text+=joiner+r.text
   }else{
    if(cur)blocks.push(cur)
    cur={type:'p',text:r.text}
   }
  }
  if(cur)blocks.push(cur)
 }
 return blocks
}
// A failed download is retryable. Simultaneous callers share one script.
const foldLibraries={editor:['fold-editor','foldEngine'],zip:['jszip.min','JSZip'],pdf:['pdf-lib.min','PDFLib'],ocr:['tesseract.min','Tesseract']}
const libraryRequests=new Map()
function loadLibrary(key){
 const [file,symbol]=foldLibraries[key]
 if(window[symbol])return Promise.resolve(window[symbol])
 if(libraryRequests.has(key))return libraryRequests.get(key)
 const request=new Promise((resolve,reject)=>{
  const tag=document.createElement('script')
  tag.src='/vendor/'+file+'.js'
  tag.async=true
  tag.onload=tag.onerror=()=>{
   tag.remove()
   const user='此设备还没有准备好该功能，请联网后重试'
   if(window[symbol])resolve(window[symbol])
   else reject(Object.assign(new Error(user),{user}))
  }
  document.head.append(tag)
 }).finally(()=>libraryRequests.delete(key))
 libraryRequests.set(key,request)
 return request
}

// Queue memory-intensive jobs independently of navigation.
let lastDeviceJob=Promise.resolve()
function deviceJob(live,run){
 const task=lastDeviceJob.then(()=>{
  if(!live())throw new DOMException('已取消','AbortError')
  return run()
 })
 lastDeviceJob=task.catch(()=>{})
 return task
}

async function toWord(input){
 await loadLibrary('zip')
 const blocks=Array.isArray(input)?input:parseMarkdownBlocks(input)
 const zip=new JSZip()
 const mainType='application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'
 const styleType='application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml'
 zip.file('[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="'+mainType+'"/><Override PartName="/word/styles.xml" ContentType="'+styleType+'"/></Types>')
 zip.file('_rels/.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
 zip.file('word/_rels/document.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')
 zip.file('word/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="微软雅黑"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="330" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="260" w:after="140"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="34"/><w:szCs w:val="34"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="220" w:after="110"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:before="180" w:after="90"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="360"/><w:pBdr><w:left w:val="single" w:sz="12" w:space="10" w:color="0F7AFF"/></w:pBdr></w:pPr><w:rPr><w:color w:val="555E70"/></w:rPr></w:style></w:styles>')
 const bodyXml=blocks.map(b=>{
  if(b.type==='pageBreak')return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'
  const style={h1:'Heading1',h2:'Heading2',h3:'Heading3',quote:'Quote'}[b.type]
  const pPr=style?'<w:pPr><w:pStyle w:val="'+style+'"/></w:pPr>':b.type==='bullet'?'<w:pPr><w:ind w:left="320" w:hanging="180"/></w:pPr>':''
  const txt=b.type==='bullet'?'• '+b.text:b.text
  return '<w:p>'+pPr+inlineRuns(txt||'')+'</w:p>'
 }).join('')
 zip.file('word/document.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+bodyXml+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>')
 return zip.generateAsync({type:'uint8array',compression:'DEFLATE'})
}
async function yieldConversion(){
 if(globalThis.scheduler?.yield)await globalThis.scheduler.yield()
 else await new Promise(resolve=>setTimeout(resolve,0))
}
async function officeText(f,i,live=()=>true,progress=()=>{}){
 await loadLibrary('zip')
 const zip=await JSZip.loadAsync(f),read=async key=>{
  if(!live())throw new DOMException('已取消','AbortError')
  const entry=zip.file(key)
  if(!entry||entry._data.uncompressedSize>16000000)conversionError('文件内容过大或格式不支持')
  const doc=new DOMParser().parseFromString(await entry.async('string'),'application/xml')
  if(doc.querySelector('parsererror'))conversionError('无法读取文件内容')
  return doc
 },all=(d,n)=>Array.from(d.getElementsByTagNameNS('*',n))
 const names=Object.keys(zip.files).filter(n=>i===6?/^xl\/worksheets\/sheet\d+\.xml$/.test(n):i===7?/^ppt\/slides\/slide\d+\.xml$/.test(n):n==='word/document.xml').sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
 const strings=i===6&&zip.file('xl/sharedStrings.xml')?all(await read('xl/sharedStrings.xml'),'si').map(n=>n.textContent):[]
 const out=[]
 for(const [index,key] of names.entries()){
  progress('正在读取第 '+(index+1)+' / '+names.length+' 项')
  const d=await read(key),rows=d.getElementsByTagNameNS('*',i===6?'row':'p')
  const text=[]
  let last=performance.now()
  for(let j=0;j<rows.length;j++){
   if(j%64===0&&performance.now()-last>10){
    await yieldConversion()
    if(!live())throw new DOMException('已取消','AbortError')
    last=performance.now()
   }
   const n=rows[j]
   text.push(i===6?all(n,'c').map(c=>c.getAttribute('t')==='s'?strings[+c.textContent]:c.textContent).join('\t'):all(n,'t').map(t=>t.textContent).join(''))
  }
  out.push(text.join('\n'))
 }
 if(!out.some(part=>part.trim()))conversionError('没有找到可提取的文字')
 return out.join('\n\n')
}
async function convertLocal(i,files,order,live=()=>true,progress=()=>{}){
 const f=files[0]
 const zip=i===3||i===9?new (await loadLibrary('zip'))():null
 if(i===4)return [await toWord(await readDocumentText(f)),'docx']
 if([0,5,6,7].includes(i))return i===5?[await officeText(f,i,live,progress),'md']:[await textPages(await officeText(f,i,live,progress),live,progress),'pdf']
 if(i===1||i===3){
  const pdf=await import('/vendor/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs'
  const task=pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,useSystemFonts:true})
  try{
   const doc=await task.promise
   if(i===1){
    const blocks=await extractPdfBlocks(doc,live,progress)
    if(!blocks.some(b=>b.text?.trim()))conversionError('这份 PDF 没有文字层（可能是扫描件），请使用「扫描件转文档」先识别文字')
    return [await toWord(blocks),'docx']
   }
   for(let n=1;n<=doc.numPages;n++){progress('正在处理第 '+n+' / '+doc.numPages+' 页')
    if(!live())throw Error()
    const page=await doc.getPage(n)
    const base=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(2,3000/Math.max(base.width,base.height))}),canvas=document.createElement('canvas')
    canvas.width=viewport.width;canvas.height=viewport.height
    await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
    zip.file(n+'.png',await new Promise(resolve=>canvas.toBlob(resolve)))
    page.cleanup()
   }
   return [await zip.generateAsync({type:'uint8array'}),'zip']
  }finally{await task.destroy()}
 }
 const PDF=(await loadLibrary('pdf')).PDFDocument,out=await PDF.create()
 for(const file of files){progress('正在处理第 '+(files.indexOf(file)+1)+' / '+files.length+' 个文件')
  if(!live())throw Error()
  const data=await file.arrayBuffer()
  if(i===2){
   const sig=new Uint8Array(data)
   if(!(sig[0]===137&&sig[1]===80)&&!(sig[0]===255&&sig[1]===216))conversionError('请选择 PNG 或 JPEG 图片')
   const img=await (sig[0]===137?out.embedPng(data):out.embedJpg(data))
   out.addPage([img.width,img.height]).drawImage(img);continue
  }
  const doc=await PDF.load(data)
  if(i===9){
   for(const n of doc.getPageIndices()){
    if(!live())throw Error()
    const single=await PDF.create();single.addPage((await single.copyPages(doc,[n]))[0]);zip.file((n+1)+'.pdf',await single.save())
   }
   return [await zip.generateAsync({type:'uint8array'}),'zip']
  }
  if(i===10){
   const bytes=await doc.save({useObjectStreams:true})
   if(bytes.length>=data.byteLength)conversionError('已经很紧凑啦，原文件更小 ^^')
   return [bytes,'pdf']
  }
  const indices=i===11?order.trim().split(/[,，\s]+/).map(v=>Number(v)-1):doc.getPageIndices()
  if(indices.some(n=>!Number.isInteger(n)||n<0||n>=doc.getPageCount()))conversionError('页码超出范围，请从 1 开始填写')
  for(const page of await out.copyPages(doc,indices))out.addPage(page)
 }
 return [await out.save(),'pdf']
}
async function renderFileBody(f,list,inDialog=false,original=null){
 try{
  if(f.size>80000000)conversionError('文件过大，无法打开')
  const ext=(f.name.split('.').pop()||'').toLowerCase()
  if(['docx','xlsx','pptx'].includes(ext)){
   await quickOffice(f,ext,list,original);return
  }
  if(/\.pdf$/i.test(f.name)){
   const pdf=await import('/vendor/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs'
   const task=pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,useSystemFonts:true})
   try{
    const doc=await task.promise
    list.innerHTML='<div class="pair">'+B('thumbs','缩略图','blue')+(inDialog?B('viewFull','全屏阅读','blue'):'')+'</div><div class="pagesGrid"></div>'
    const grid=list.querySelector('.pagesGrid')
    list.querySelector('[data-act=thumbs]').onclick=e=>{e.stopPropagation();e.target.textContent=grid.classList.toggle('thumbs')?'放大':'缩略图'}
    const fullBtn=list.querySelector('[data-act=viewFull]')
    if(fullBtn)fullBtn.onclick=e=>{e.stopPropagation();list.classList.toggle('reading');e.target.textContent=list.classList.contains('reading')?'退出全屏':'全屏阅读';dlg.classList.toggle('fullPreview')}
    let count=0
    async function more(){
     list.querySelector('.nextPages')?.remove()
     const limit=Math.min(count+8,doc.numPages)
     while(count<limit&&list.isConnected){
      const page=await doc.getPage(++count),base=page.getViewport({scale:1}),viewport=page.getViewport({scale:Math.min(1.8,1300/Math.max(base.width,base.height))})
      const canvas=document.createElement('canvas');canvas.width=viewport.width;canvas.height=viewport.height
      await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
      const img=new Image();img.alt='第 '+count+' 页';img.src=canvas.toDataURL('image/jpeg',.85);grid.append(img);page.cleanup()
     }
     if(count<doc.numPages&&list.isConnected){
      const btn=document.createElement('button');btn.className='nextPages blue';btn.textContent='继续加载';btn.onclick=()=>more().catch(()=>toast('下一页打不开呢 ^^'));list.append(btn)
     }else await task.destroy()
    }
    const watch=new MutationObserver(()=>{if(!list.isConnected||(inDialog&&!dlg.open)){watch.disconnect();if(inDialog)dlg.classList.remove('fullPreview');task.destroy()}})
    watch.observe(inDialog?dlg:main,{attributes:inDialog,attributeFilter:inDialog?['open']:undefined,childList:true})
    await more()
   }catch(err){await task.destroy();throw err}
  }else if(f.type.startsWith('image/')||['png','jpg','jpeg','webp','gif','bmp'].includes(ext)){
   const img=new Image(),url=URL.createObjectURL(f);img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;list.replaceChildren(img)
  }else{
   const pre=document.createElement('pre')
   if(!textFormats.includes(ext))conversionError('该格式已保存原件，可点右上角「保存」用其他应用打开')
   pre.textContent=await readDocumentText(f)
   pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;text-align:left'
   list.replaceChildren(pre)
  }
 }catch(err){list.textContent=err.user||(err.name==='PasswordException'?'文件受密码保护':'这个文件暂时打不开呢 ^^')}
}
async function mountFileViewer(x,list){
 if(!x||!list)return
 try{await renderFileBody(await attachmentFile(x),list,false,x)}catch{if(list.isConnected)list.textContent='无法打开原件'}
}
async function previewFile(f,original){
 sheet('文件预览','<div class="filePreview"><small>'+esc(f.name)+'</small><div class="pages">正在打开…</div></div>')
 const list=dlg.querySelector('.filePreview .pages')
 if(original){
  const actions=document.createElement('div');actions.className='pair'
  actions.innerHTML='<button class="blue">保存原件</button><button class="blue">重命名</button>'
  actions.firstChild.onclick=e=>{e.stopPropagation();saveAttachment(original)}
  actions.lastChild.onclick=e=>{e.stopPropagation();dlg.classList.remove('fullPreview');act('rename:'+original.id)}
  list.before(actions)
 }
 await renderFileBody(f,list,true,original)
}


function conversionManager(){
 const old=S.conversions||[]
 sheet('选择转换记录','<div class="checks">'+old.map((t,i)=>'<label><input type="checkbox" value="'+i+'">'+esc(t)+'</label>').join('')+'</div>'+B('allItems','全选','blue')+primary('removeChecked','移除所选记录'))
 dlg.querySelector('.primary').onclick=e=>{
  e.stopPropagation()
  const ids=Array.from(dlg.querySelectorAll(':checked'),x=>+x.value)
  if(!ids.length)return toast('先选一条记录吧 ^^')
  sheet('移除 '+ids.length+' 条记录？','<p>下载的文件会保留。</p>'+primary('removeCheckedNow','移除记录'))
  dlg.querySelector('.primary').onclick=ev=>{ev.stopPropagation();pruneOutputs(i=>!ids.includes(i));S.conversions=old.filter((_,i)=>!ids.includes(i));persist();dlg.close();toast('已移除记录')}
 }
}
async function compareFiles(source,output){
 sheet('前后对照','<div class="compareFiles"><section><b>原件</b><div></div></section><section><b>转换结果</b><div></div></section></div><div class="pair"><button>上一页</button><span></span><button>下一页</button></div>')
 const host=dlg.querySelector('.compareFiles'),bar=host.nextElementSibling
 const sides=[...host.querySelectorAll('section>div')],data=[]
 const clean=new MutationObserver(()=>{if(!host.isConnected||!dlg.open){clean.disconnect();for(const d of data)d?.doc?.destroy()}})
 clean.observe(dlg,{childList:true,attributes:true,attributeFilter:['open']})
 for(const [i,file] of [source,output].entries()){
  const ext=file.name.split('.').pop().toLowerCase()
  sides[i].textContent='正在读取…'
  try{
   if(ext==='md'||ext==='txt'){data[i]={text:await readDocumentText(file)};continue}
   if(['docx','pptx','xlsx'].includes(ext)){
    data[i]={text:'文字预览\n'+await officeText(file,{docx:0,pptx:7,xlsx:6}[ext])};continue
   }
   if(ext!=='pdf')throw Error()
   const bytes=new Uint8Array(await file.arrayBuffer())
   if(!host.isConnected||!dlg.open)return
   const pdf=await import('/vendor/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs'
   data[i]={doc:await pdf.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true}).promise}
  }catch{
   let text='暂时无法预览'
   if(['docx','pptx','xlsx'].includes(ext))try{text='文字预览\n'+await officeText(file,{docx:0,pptx:7,xlsx:6}[ext])}catch{}
   data[i]={text}
  }
 }
 let page=1,total=Math.max(...data.map(d=>d.doc?.numPages||1))
 async function show(n){
  page=n;bar.children[1].textContent=n+' / '+total
  bar.firstChild.disabled=page===1;bar.lastChild.disabled=page===total
  for(const [i,d] of data.entries()){
   const side=sides[i];side.textContent=d.text??''
   if(!d.doc)continue
   if(n>d.doc.numPages){side.textContent='本侧无此页';continue}
   const pg=await d.doc.getPage(n),v=pg.getViewport({scale:1}),view=pg.getViewport({scale:1100/Math.max(v.width,v.height)})
   if(page!==n)return
   const canvas=document.createElement('canvas');canvas.width=view.width;canvas.height=view.height
   side.replaceChildren(canvas);await pg.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise
  }
 }
 const display=n=>show(n).catch(()=>{if(host.isConnected)toast('页面无法预览')})
 bar.firstChild.onclick=()=>display(page-1);bar.lastChild.onclick=()=>display(page+1);display(1)
}
function scanDocument(){
 sheet('扫描件转文档','<div class="fields"><button type="button" class="line" data-scan-cam>'+I('camera')+'<b>直接拍照识字</b><small>调用相机</small>'+next+'</button><input type="file" accept="image/*" capture="environment" hidden><input type="file" accept="application/pdf,image/jpeg,image/png" multiple><label><input style="height:20px;width:20px" type="checkbox" checked> 保留换行</label><small role="status">离线识别 · 支持拍照、多张图片或 PDF</small>'+primary('runScan','识别并校对')+'<div class="ocrPages"></div></div>')
 const [camInput,picker,lines]=dlg.querySelectorAll('input'),camBtn=dlg.querySelector('[data-scan-cam]'),status=dlg.querySelector('[role=status]'),run=dlg.querySelector('.primary'),host=dlg.querySelector('.ocrPages')
 uploadSurface(picker,'从相册或文件选择')
 let pickedFiles=[]
 camBtn.onclick=()=>{camInput.value='';camInput.click()}
 camInput.onchange=()=>{
  if(!camInput.files.length)return
  pickedFiles=[...camInput.files]
  status.textContent='已拍照（'+pickedFiles[0].name+'）· 点下方开始识别'
 }
 picker.addEventListener('change',()=>{
  pickedFiles=[...picker.files]
  if(pickedFiles.length)status.textContent='已选 '+pickedFiles.length+' 份文件 · 点下方开始识别'
 })
 run.onclick=async e=>{
  e.stopPropagation()
  const activeFiles=pickedFiles.length?pickedFiles:[...picker.files]
  if(!activeFiles.length)return toast('先拍照或选扫描件吧 ^^')
  camBtn.disabled=picker.disabled=run.disabled=true;host.replaceChildren()
  const job=processingControl(run,status),{live,signal}=job
  try{
   const pages=[]
   for(const f of activeFiles){
    if(!live())return
    status.textContent='正在准备识字 · '+f.name
    const result=await interruptible(deviceJob(live,()=>scanOffline(f,live,msg=>{if(live())status.textContent=msg},signal)),signal)
    if(!live())return
    pages.push(...result)
   }
   status.textContent=pages.length+' 页 · 请校对识别文字'
   host.innerHTML=pages.map((s,i)=>'<label>第 '+(i+1)+' 页<textarea rows="6">'+esc(lines.checked?s:s.replace(/\n/g,''))+'</textarea></label>').join('')+primary('saveScan','保存为文档')+B('scanWord','导出 Word','blue')
   const text=()=>Array.from(host.querySelectorAll('textarea'),v=>v.value).join('\n\n')
   host.querySelector('.primary').onclick=()=>{if(text().trim())fresh('doc',activeFiles[0].name,text());else toast('还没有识别到文字')}
   host.querySelector('.blue').onclick=async()=>{
    if(!text().trim())return toast('还没有识别到文字')
    try{blob(await toWord(text()),'扫描件.docx')}
    catch(err){toast(err.user||'导出失败，请重试')}
   }
  }catch(err){if(!live())return;status.textContent=err.user||'未能识别，换一份扫描件试试'}
  finally{job.finish();camBtn.disabled=picker.disabled=false}
 }
}

function pruneOutputs(keep){
 const store=db.transaction('fold','readwrite').objectStore('fold')
 S.outputKeys=(S.outputKeys||[]).filter((key,i)=>{
  if(keep(i))return true
  if(key)store.delete(key)
  return false
 })
}
function rememberOutput(data,name){
 const keys=S.outputKeys??=[]
 let key=null
 if(data!=null){
  key='converted:'+Date.now()+':'+Math.random()
  const tx=db.transaction('fold','readwrite')
  tx.objectStore('fold').put(new File([data],name),key)
  tx.onabort=()=>{const i=S.outputKeys.indexOf(key);if(i>=0)S.outputKeys[i]=null;persist();toast('空间不足，只保留转换记录')}
 }
 keys.unshift(key);pruneOutputs(i=>i<30)
}
function downloadOutput(i){
 const key=S.outputKeys?.[i]
 if(!key)return toast('本机没有这份文件')
 const request=db.transaction('fold').objectStore('fold').get(key)
 request.onsuccess=()=>request.result?blob(request.result,request.result.name):toast('本机没有这份文件')
 request.onerror=()=>toast('文件未能读取')
}
async function textPages(text,live=()=>true,progress=()=>{}){
 const pdf=await (await loadLibrary('pdf')).PDFDocument.create(),c=document.createElement('canvas')
 c.width=1190;c.height=1684
 const g=c.getContext('2d')
 if(!text.trim())throw {user:'没有可转换的文字，此文件可能只有图片，请尝试保留排版或扫描识字'}
 let y,line='',w=0,count=0
 const widths=new Map()
 function clear(){g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='#111';g.font='26px sans-serif';y=120}
 async function flush(){
  if(!live()||pdf.getPageCount()>=150)throw {user:'请分批转换，简易版一次最多 150 页'}
  progress('正在生成第 '+(pdf.getPageCount()+1)+' 页')
  const bytes=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94))
  const image=await pdf.embedJpg(await bytes.arrayBuffer())
  pdf.addPage([595,842]).drawImage(image,{x:0,y:0,width:595,height:842})
  clear()
 }
 clear()
 for(const ch of text.replace(/\r\n?/g,'\n').replaceAll('\t','    ')+'\n'){
  if(++count%1024===0){
   await yieldConversion()
   if(!live())throw new DOMException('已取消','AbortError')
  }
  if(!widths.has(ch))widths.set(ch,g.measureText(ch).width)
  const size=widths.get(ch)
  if(ch==='\n'||w+size>988){
   if(y>1584)await flush()
   g.fillText(line,100,y,990);y+=44;line='';w=0
   if(ch==='\n')continue
  }
  line+=ch;w+=size
 }
 await flush()
 return pdf.save()
}

function serviceHub(){
 const block=(name,body)=>'<section><h3>'+name+'</h3>'+body+'</section>'
 sheet('本机工具','<div class="serviceHub">'+
 '<div class="engineBanner">'+I('sleep',76)+'<div class="engineState" role="status"></div></div>'+
 block('文件处理',line('convertList','convert','格式转换','Office 与 PDF')+line('scanDocument','camera','扫描与识字','离线识字'))+
 block('录音与转写',line('mic','mic','录音笔记','本地转写')+'<p>打开已保存的录音，点「语音转写」。首次使用需下载语音包，录音在设备上处理。</p>')+'</div>')
 const box=dlg.querySelector('.engineState')
 box.textContent='文件转换和扫描识字在此设备上完成。'+(supportsLayout()?'支持 Office 排版，首次使用需下载约 90 MB。':'当前浏览器仅支持 Office 文字版转换。')
}

async function scanOffline(file,live,progress,signal){
 const base=location.origin+'/vendor/'
 await loadLibrary('ocr')
 if(!live())throw new DOMException('已取消','AbortError')
 let pageLabel=''
 const ready=Tesseract.createWorker(['chi_sim','eng'],1,{
  cacheMethod:'none',workerPath:base+'worker.min.js',workerBlobURL:false,corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1),
  logger:m=>{if(live()&&m.status==='recognizing text')progress(pageLabel+'正在识别 '+Math.round(m.progress*100)+'%')}
 })
 let worker
 try{worker=await interruptible(ready,signal)}
 catch(err){
  if(signal?.aborted)ready.then(w=>w.terminate()).catch(()=>{})
  throw err
 }
 let task
 const stop=()=>{worker.terminate().catch(()=>{});task?.destroy().catch(()=>{})}
 signal?.addEventListener('abort',stop,{once:true})
 try{
  if(signal?.aborted)throw new DOMException('已取消','AbortError')
  const read=async source=>(await interruptible(worker.recognize(source),signal)).data.text.trim()
  if(file.type!=='application/pdf'&&!/\.pdf$/i.test(file.name))return [await read(file)]
  const pdf=await import('/vendor/pdf.min.mjs')
  pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs'
  task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true})
  const doc=await task.promise,pages=[]
  for(let i=1;i<=doc.numPages&&live();i++){
   pageLabel='第 '+i+' / '+doc.numPages+' 页 · '
   progress(pageLabel+'正在读取')
   const page=await doc.getPage(i),size=page.getViewport({scale:1})
   const viewport=page.getViewport({scale:Math.min(3,2200/Math.max(size.width,size.height))})
   const canvas=document.createElement('canvas')
   canvas.width=viewport.width;canvas.height=viewport.height
   await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
   pages.push(await read(canvas));page.cleanup();canvas.width=0
  }
  return pages
 }finally{signal?.removeEventListener('abort',stop);if(!signal?.aborted){await worker.terminate();await task?.destroy()}}
}

async function officeLayout(file,i,status,signal){
 status.textContent='正在加载排版引擎…'
 try{
  const {convert}=await import('/office/libreoffice.js')
  const name='source.'+(officeFormats.includes(i)?i:({0:'docx',6:'xlsx',7:'pptx'})[i])
  const font=await fetch('/office/NotoSansSC-Regular.otf',{signal})
  signal?.throwIfAborted()
  status.textContent='正在准备页面和字体…'
  if(!font.ok)throw Error('未能加载排版字体')
  const bytesIn=await file.arrayBuffer(),fontBytes=await font.arrayBuffer()
  signal?.throwIfAborted()
  status.textContent='正在排版并生成 PDF…'
  const [result]=await convert([{name,bytes:bytesIn}],'pdf',{signal,transferInputs:true,version:'0.2.0',timeoutMs:150000,fonts:[{name:'NotoSansSC-Regular.otf',bytes:fontBytes}]})
  const bytes=new Uint8Array(result.bytes)
  if(String.fromCharCode(...bytes.slice(0,5))!=='%PDF-')throw Error()
  return bytes
 }catch(e){if(signal?.aborted)throw e;console.warn(e.message);conversionError('排版未完成，请检查网络或设备内存，也可以选择仅文字。')}
}

function interruptible(promise,signal){
 if(!signal)return promise
 return new Promise((resolve,reject)=>{
  const abort=()=>reject(new DOMException('已取消','AbortError'))
  signal.addEventListener('abort',abort,{once:true})
  promise.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort))
  if(signal.aborted)abort()
 })
}
const activeProcessing=new Set()
function processingControl(button,status){
 const controller=new AbortController(),{signal}=controller
 const stop=document.createElement('button')
 stop.type='button';stop.className='blue stopProcessing';stop.textContent='取消处理'
 const live=()=>button.isConnected&&dlg.open&&!signal.aborted
 const cancel=()=>{
  controller.abort()
  stop.disabled=true
  status.textContent='已取消处理'
 }
 stop.onclick=e=>{e.stopPropagation();cancel()}
 button.after(stop)
 const watcher=new MutationObserver(()=>{if(!live())cancel()})
 watcher.observe(dlg,{attributes:true,attributeFilter:['open'],childList:true,subtree:true})
 activeProcessing.add(controller)
 return {signal,live,finish(){watcher.disconnect();stop.remove();activeProcessing.delete(controller)}}
}

const packGroups=[
 ['本地录音转写',/^\/vendor\/asr\//],
 ['本地联想',/^\/vendor\/spark\//],
 ['编辑器',/\/fold-editor\.js$/],
 ['文档压缩与解包',/\/jszip\.min\.js$/],
 ['PDF 阅读与处理',/\/pdf[.-]/],
 ['图片识字',/\/(tesseract|worker\.min|chi_sim\.|eng\.)/],
 ['Office 排版',/^\/office\//],
 ['个性字体',/\.(ttf|otf)$/i],
 ['贴纸与其他组件',/.*/]
]
async function cachedPacks(){
 const groups=packGroups.map(([name])=>({name,entries:[]}))
 for(const key of await caches.keys()){
  if(!['fold-preview-67','fold-packages-v1'].includes(key))continue
  const cache=await caches.open(key)
  for(const req of await cache.keys()){
   const url=new URL(req.url),path=url.pathname
   if(url.origin!==location.origin||!/^\/(vendor|office)\//.test(path)||path==='/vendor/index.mjs')continue
   const group=groups[packGroups.findIndex(([,pattern])=>pattern.test(path))]
   group.entries.push({cache,req,path})
  }
 }
 return groups
}
function packSizeTable(){
 const worker=navigator.serviceWorker?.controller
 if(!worker)return Promise.resolve({})
 return new Promise(resolve=>{
  const {port1,port2}=new MessageChannel()
  const finish=data=>{clearTimeout(timer);port1.close();resolve(data)}
  const timer=setTimeout(()=>finish({}),600)
  port1.onmessage=e=>finish(e.data)
  worker.postMessage('fold-pack-sizes',[port2])
 })
}
function packSummary(entries,sizes){
 const bytes=entries.reduce((sum,e)=>sum+sizes[e.path],0)
 const count=entries.length+' 个文件'
 if(!bytes)return count
 return count+' · 约 '+(bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.ceil(bytes/1024)+' KB')
}
function managePacks(){
 if(window.foldNative)return sheet('资源管理','<div class="serviceHub"><div class="engineState">功能包已随应用安装</div><p>本地联想、录音转写、图片识字与文档处理均按需加载。安装包内的资源无法单独清除。</p></div>')
 sheet('资源管理','<div class="serviceHub packManager"><div class="engineState">正在查看设备缓存…</div><section></section><p>大小按下载包估算。只清理下载的功能文件。文档、画布、灵感和录音都会保留。清理后，下次使用该功能需要联网重新加载。</p></div>')
 const root=dlg.querySelector('.packManager'),state=root.querySelector('.engineState'),list=root.querySelector('section')
 async function draw(){
  try{
   const [groups,sizes]=await Promise.all([cachedPacks(),packSizeTable()])
   const total=groups.flatMap(g=>g.entries)
   state.textContent=total.length?'已缓存 '+packSummary(total,sizes):'还没有缓存功能文件'
   list.replaceChildren()
   for(const group of groups){
    const row=document.createElement('div'),action=document.createElement('button')
    row.className='packRow'
    row.innerHTML='<div><b>'+group.name+'</b><small>'+(group.entries.length?packSummary(group.entries,sizes):'按需加载')+'</small></div>'
    list.append(row)
    if(!group.entries.length)continue
    action.type='button';action.className='blue';action.textContent='清理'
    action.onclick=()=>{
     sheet('清理'+group.name+'缓存','<div class="serviceHub"><p>将移除 '+group.entries.length+' 个功能文件。已保存的作品不受影响，下次使用需要联网。</p><button type="button" class="primary clearPack">确认清理</button></div>')
     const yes=dlg.querySelector('.clearPack')
     yes.onclick=async()=>{
      if(activeProcessing.size||libraryRequests.size)return toast('正在处理文件，请完成后再清理')
      yes.disabled=true
      try{
       await Promise.all(group.entries.map(({cache,req})=>cache.delete(req)))
       if(yes.isConnected)cancelLayer()
       await draw()
       toast('已清理'+group.name+'缓存')
      }catch{yes.disabled=false;toast('清理未完成，请重试')}
     }
    }
    row.append(action)
   }
  }catch{state.textContent='此浏览器暂时无法管理离线缓存'}
 }
 draw()
}

async function speechSamples(src,signal){
 // Recordings in IndexedDB are restored as data URLs. Never fetch a remote audio URL.
 let bytes
 if(src.startsWith('data:')&&src.slice(0,src.indexOf(',')).endsWith(';base64')){
  const offset=src.indexOf(',')+1,size=src.length-offset
  const out=new Uint8Array(Math.floor(size/4)*3)
  let cursor=0
  for(let i=offset;i<src.length;i+=262144){
   const chunk=atob(src.slice(i,i+262144))
   for(let j=0;j<chunk.length;j++)out[cursor++]=chunk.charCodeAt(j)
   if(i>offset){await yieldConversion();signal.throwIfAborted()}
  }
  bytes=cursor===out.length?out.buffer:out.buffer.slice(0,cursor)
 }else throw Error('无法读取本地录音')
 const decoder=new OfflineAudioContext(1,1,16000)
 const decoded=await decoder.decodeAudioData(bytes)
 signal.throwIfAborted()
 if(decoded.numberOfChannels===1)return decoded.getChannelData(0)
 const mono=new Float32Array(decoded.length)
 for(let c=0;c<decoded.numberOfChannels;c++){
  const channel=decoded.getChannelData(c)
  for(let i=0;i<mono.length;i++)mono[i]+=channel[i]/decoded.numberOfChannels
  await yieldConversion();signal.throwIfAborted()
 }
 return mono
}

async function runSpeech(src,language,signal,report){
 report('正在读取录音…')
 let samples
 try{samples=await speechSamples(src,signal)}
 catch{conversionError('暂时无法解码这段录音，请先检查能否播放。')}
 if(!samples.length)conversionError('没有可转写的声音')
 signal.throwIfAborted()
 report('正在准备语音包…')
 const w=new Worker('/vendor/asr/worker.mjs',{type:'module'})
 let last=0
 try{
  return await interruptible(new Promise((resolve,reject)=>{
   const fail=user=>reject(Object.assign(new Error(user),{user}))
   w.onerror=()=>fail('语音包无法启动。请联网重试，或换用支持 WebAssembly 的浏览器。')
   w.onmessage=({data})=>{
    if(signal.aborted)return
    if(data.type==='load'){
     if(performance.now()-last<120)return
     last=performance.now()
     report('正在加载语音包 · '+(data.bytes/1048576).toFixed(1)+' MB')
    }
    if(data.type==='progress')report('本地转写中 · '+voiceStamp(data.start)+' – '+voiceStamp(data.end)+' / '+voiceStamp(data.total))
    if(data.type==='error')fail(data.stage==='load'?'语音包未能加载，请检查网络和设备可用空间后重试。':'转写中断，请尝试较短的录音。')
    if(data.type==='done')data.parts.length?resolve(data.parts):fail('没有识别到清晰的人声，请检查录音或换个语言选项。')
   }
   w.postMessage({samples,language},[samples.buffer])
  }),signal)
 }finally{w.terminate()}
}

function voiceStamp(seconds){
 return [Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':')
}
function voiceTranscription(x){
 if(!x?.src)return toast('这段录音暂时无法读取')
 main.querySelectorAll('audio').forEach(a=>a.pause())
 sheet('语音转写','<div class="serviceHub speechPanel"><div class="engineBanner">'+I('sleep',62)+'<div><b>在这台设备上转写</b><p>录音留在本机，转写后可以边听边改。</p></div></div><h3>录音语言</h3><div class="protocolSwitch"><button type="button" aria-pressed="true" value="chinese">中文</button><button type="button" aria-pressed="false" value="">自动识别</button></div><p class="speechHint">首次使用需下载约 87 MB 语音包。缓存后可离线使用。</p><div role="status" class="engineState" hidden></div><button type="button" class="primary startSpeech">开始转写</button><button type="button" class="useCloud blue">使用在线模型</button></div>')
 const root=dlg.querySelector('.speechPanel'),start=root.querySelector('.startSpeech'),online=root.querySelector('.useCloud'),status=root.querySelector('[role=status]'),options=root.querySelectorAll('.protocolSwitch button')
 let language='chinese'
 for(const option of options)option.onclick=()=>{
  language=option.value
  for(const o of options)o.setAttribute('aria-pressed',String(o===option))
 }
 online.onclick=()=>sendForReview({task:3,x,request:'语音转写',media:x.src})
 cachedPacks().then(groups=>{
  const paths=groups.flatMap(g=>g.entries.map(e=>e.path)).filter(p=>p.startsWith('/vendor/asr/'))
  const complete=['worker.mjs','transformers.min.js','t2cn.js','encoder_model_quantized.onnx','decoder_model_merged_quantized.onnx','preprocessor_config.json','config.json','generation_config.json','tokenizer.json','tokenizer_config.json'].every(file=>paths.some(path=>path.endsWith('/'+file)))&&paths.some(path=>path.endsWith('.wasm'))
  if(complete)root.querySelector('.speechHint').textContent='语音包已缓存，可以离线转写。'
 }).catch(()=>{})
 start.onclick=async()=>{
  if(start.disabled)return
  const job=processingControl(start,status),{signal,live}=job
  for(const b of [...options,start,online])b.disabled=true
  status.hidden=false;status.textContent='等待设备处理…'
  let parts
  try{
   parts=await interruptible(deviceJob(live,()=>runSpeech(x.src,language,signal,msg=>{if(live())status.textContent=msg})),signal)
  }catch(err){
   if(live())status.textContent=err.user||'设备暂时无法转写，请稍后重试。'
   start.textContent='重新转写'
  }finally{
   job.finish()
   for(const b of [...options,start,online])b.disabled=false
  }
  if(!parts||!live())return
  status.hidden=true
  sheet('转写校对','<div class="serviceHub speechReview"><audio controls></audio><div class="speechMarks"></div><textarea class="answer" aria-label="转写文字"></textarea><p>请核对人名和数字。保存会保留原录音。</p><button type="button" class="primary appendSpeech">追加到备注</button><button type="button" class="blue speechDoc">另存为文档</button></div>')
  const panel=dlg.querySelector('.speechReview'),audio=panel.querySelector('audio'),answer=panel.querySelector('.answer')
  audio.src=x.src
  answer.value=parts.map(p=>p.text).join('\n')
  const observer=new MutationObserver(()=>{if(!panel.isConnected||!dlg.open){audio.pause();observer.disconnect()}})
  observer.observe(dlg,{attributes:true,attributeFilter:['open'],childList:true})
  if(parts.length>1)for(const part of parts){
   const button=document.createElement('button')
   button.type='button';button.textContent=voiceStamp(part.start)
   button.onclick=()=>{audio.currentTime=part.start;audio.play().catch(()=>toast('请先点播放'))}
   panel.querySelector('.speechMarks').append(button)
  }
  panel.querySelector('.appendSpeech').onclick=()=>{
   const value=answer.value.trim()
   if(!value)return toast('请先填写转写文字')
   if(find(id)!==x||x.deleted)return toast('原录音已变动，请另存为文档')
   x.body=[x.body,value].filter(Boolean).join('\n')
   changed();dlg.close();render();toast('已追加到录音备注')
  }
  panel.querySelector('.speechDoc').onclick=()=>{
   if(!answer.value.trim())return toast('请先填写转写文字')
   fresh('doc',x.title+' · 转写',answer.value.trim(),[x],[x.id])
  }
 }
}

const documentTypes=['txt','md','markdown','csv','tsv','json','log','srt','vtt','docx','xlsx','pptx','pdf']
const documentAccept=documentTypes.map(t=>'.'+t).join(',')
function decodeDocument(bytes,encoding){
 const starts=(...a)=>a.every((v,i)=>v===bytes[i])
 if(starts(80,75,3,4)||starts(37,80,68,70)||starts(208,207,17,224)||starts(137,80,78,71)||starts(255,216,255))
  conversionError('文件内容与文本格式不符，请选择原格式文件')
 let enc=encoding
 if(!enc){
  if(starts(255,254))enc='utf-16le'
  else if(starts(254,255))enc='utf-16be'
  else if(starts(239,187,191))enc='utf-8'
  else{
   let even=0,odd=0,n=Math.min(4096,bytes.length)
   for(let i=0;i<n;i++)if(!bytes[i])i%2?odd++:even++
   if(bytes.length%2===0&&Math.max(even,odd)>n/10&&Math.min(even,odd)===0)enc=odd?'utf-16le':'utf-16be'
   else try{new TextDecoder('utf-8',{fatal:true}).decode(bytes);enc='utf-8'}catch{enc='gb18030'}
  }
 }
 let text
 try{text=new TextDecoder(enc,{fatal:true}).decode(bytes)}catch{conversionError('无法按此编码读取，请换一种编码')}
 if(/[\x00-\x08\x0b\x0e-\x1f\ufffd]/.test(text))conversionError('检测到异常字符，请核对文件类型或编码')
 return {text,enc}
}
async function readDocumentText(f){return decodeDocument(new Uint8Array(await f.arrayBuffer())).text}
async function importDocument(f){
 const ext=f.name.split('.').pop().toLowerCase()
 if(!documentTypes.includes(ext))return sheet('暂不支持此格式','<p>请选择 TXT、Markdown、CSV、TSV、JSON、LOG、SRT、VTT、DOCX、XLSX、PPTX 或 PDF。旧版 Office 文件请先另存为新版格式。</p>'+primary('importtext','重新选择'))
 if(f.size>32*1024*1024)return toast('文件超过 32 MB，请拆分后导入')
 sheet('导入正文','<section id="importReview"><p>正在读取…</p></section>')
 const host=dlg.querySelector('#importReview'),live=()=>dlg.open&&host.isConnected
 let bytes,body='',encoding='',warning=''
 const labels={'utf-8':'UTF-8',gb18030:'GBK / GB18030',big5:'繁体 Big5','utf-16le':'UTF-16 LE','utf-16be':'UTF-16 BE'}
 function preview(enc){
  if(!live())return
  if(bytes){
   try{const result=decodeDocument(bytes,enc);body=result.text;encoding=result.enc;warning=''}
   catch(e){body='';encoding=enc;warning=e.user||'读取失败'}
  }
  const valid=body.trim()&&body.length<=1000000
  host.innerHTML='<b>'+esc(f.name)+'</b><p class="helpText">'+(bytes?'预览乱码时，请切换编码。':'仅导入文字，不保留原排版。')+'</p>'+
   (bytes?'<div class="encodings">'+Object.entries(labels).map(([k,v])=>'<button type="button" aria-pressed="'+(encoding===k)+'" data-encoding="'+k+'">'+v+'</button>').join('')+'</div>':'')+
   '<pre></pre>'+(valid?'<button class="primary" type="button">确认导入</button>':primary('importtext','重新选择'))
  host.querySelector('pre').textContent=warning||(valid?body.slice(0,900)+(body.length>900?'\n…（仅预览前 900 字）':''):body.length>1000000?'正文超过 100 万字，请拆分后导入':'未找到正文')
  host.querySelectorAll('[data-encoding]').forEach(b=>b.onclick=e=>{e.stopPropagation();preview(b.dataset.encoding)})
  if(valid)host.querySelector('.primary').onclick=e=>{e.stopPropagation();if(!live())return;dlg.close();fresh('doc',f.name,body)}
 }
 try{
  if(ext==='pdf'){
   const pdf=await import('/vendor/pdf.min.mjs');pdf.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs'
   const task=pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,useSystemFonts:true})
   try{body=(await extractPdfBlocks(await task.promise,live,()=>{})).map(b=>b.text||'').join('\n')}finally{await task.destroy()}
   if(!body.trim())conversionError('PDF 没有可提取的文字，请先使用「扫描件转文档」')
  }else if(['docx','xlsx','pptx'].includes(ext))body=await officeText(f,{docx:0,xlsx:6,pptx:7}[ext],live)
  else bytes=new Uint8Array(await f.arrayBuffer())
  preview()
 }catch(e){if(live()){body='';warning=e.user||'无法读取，请确认文件完整且未加密';preview()}}
}
const officeFormats=['doc','docx','ppt','pptx','xls','xlsx','odt','ods','odp','rtf']
const textFormats=[...documentTypes.filter(x=>!['docx','xlsx','pptx','pdf'].includes(x)),'xml','yaml','yml','html','css','js','py']
const originalAccept=[...officeFormats,...textFormats,'pdf','png','jpg','jpeg','webp','gif','bmp'].map(t=>'.'+t).join(',')
async function saveOriginal(f,openViewer=false){
 if(!f.size||f.size>32*1024*1024)return toast('请选择非空、32 MB 以内的文件')
 const ext=f.name.split('.').pop().toLowerCase()
 if(!originalAccept.split(',').includes('.'+ext))return toast('该格式请用「存为灵感附件」保留原件')
 const src=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)})
 const item={kind:'attach',id:uid(),title:f.name,src,body:'',edited:date(),time:'刚刚',project:view==='project'?id:''}
 S.docs.unshift(item);persist(true)
 if(openViewer){openItem(item);return item}
 openItem(item)
}
async function importSmart(f){
 if(!f.size||f.size>32*1024*1024)return toast('请选择非空、32 MB 以内的文件')
 const ext=(f.name.split('.').pop()||'').toLowerCase()
 const cleanTitle=f.name.replace(/\.[^.]+$/,'')||f.name
 const editableText=new Set(['txt','md','markdown','csv','tsv','json','log','srt','vtt','xml','yaml','yml','html'])
 if(ext==='docx'||editableText.has(ext)){
  toast('正在导入 '+f.name+'…')
  try{
   const body=ext==='docx'?await officeText(f,0):decodeDocument(new Uint8Array(await f.arrayBuffer())).text
   if(body.trim()&&body.length<=1000000){fresh('doc',cleanTitle,body);return toast('已导入 '+cleanTitle)}
   if(body.length>1000000)return toast('正文超过 100 万字，请拆分后导入')
  }catch{}
  await saveOriginal(f,true);return toast('已存入并打开 '+f.name)
 }
 if(ext==='pdf'){
  await saveOriginal(f,true);return toast('已打开 '+f.name)
 }
 if(originalAccept.split(',').includes('.'+ext)){
  await saveOriginal(f,true);return toast('已打开 '+f.name)
 }
 toast('暂不支持该格式，请用「存为灵感附件」保留原件')
}
const externalQueue=[]
function flushExternalQueue(){
 if(!S||preparing)return
 while(externalQueue.length){
  const item=externalQueue.shift()
  if(item.file)importSmart(item.file).catch(()=>toast('无法打开该文件'))
  else if(item.text){capture('text',item.text.trim());toast('已收进灵感箱 ^^')}
 }
}
window.foldOpenExternalFile=f=>{if(!f)return;externalQueue.push({file:f});flushExternalQueue()}
window.foldOpenExternalText=t=>{if(!t||!t.trim())return;externalQueue.push({text:t});flushExternalQueue()}
if('launchQueue' in window){
 window.launchQueue.setConsumer(async params=>{
  for(const handle of params.files||[]){
   try{window.foldOpenExternalFile(await handle.getFile())}catch{}
  }
 })
}
async function attachmentFile(x){
 if(!/^data:/i.test(x.src))conversionError('原件不可用')
 const ext=x.title.split('.').pop().toLowerCase()
 const mime={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',bmp:'image/bmp',png:'image/png',webp:'image/webp',md:'text/markdown',csv:'text/csv',json:'application/json',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}[ext]
 const comma=x.src.indexOf(','),head=x.src.slice(5,comma),body=x.src.slice(comma+1)
 let bytes
 if(/;base64$/i.test(head)){
  const bin=atob(body);bytes=new Uint8Array(bin.length)
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i)
 }else bytes=new TextEncoder().encode(decodeURIComponent(body))
 return new File([bytes],x.title,{type:mime||head.split(';')[0]||(textFormats.includes(ext)?'text/plain':'application/octet-stream')})
}
async function openOriginal(x){try{await previewFile(await attachmentFile(x),x)}catch{toast('无法打开原件')}}
let flushActiveViewer=null
async function saveAttachment(x){
 try{
  if(flushActiveViewer)await flushActiveViewer()
  const f=await attachmentFile(x)
  if(window.foldNative)return await window.foldNative.save(f,f.name)
  const url=URL.createObjectURL(f);download(url,f.name);setTimeout(()=>URL.revokeObjectURL(url),60000)
 }catch{toast('保存失败，请重试')}
}
async function quickOffice(f,ext,list,original=null){
 await loadLibrary('zip')
 const zip=await JSZip.loadAsync(f)
 const all=(el,n)=>Array.from(el.getElementsByTagNameNS('*',n))
 let budget=48000000
 async function xml(key){
  const entry=zip.file(key)
  if(!entry||(budget-=entry._data.uncompressedSize)<0||entry._data.uncompressedSize>16000000)conversionError('文件过大，请保存原件后查看')
  const root=new DOMParser().parseFromString(await entry.async('string'),'application/xml')
  if(root.querySelector('parsererror'))conversionError('文件结构错误')
  return root
 }
 const excel=ext==='xlsx',slides=ext==='pptx'
 const keys=Object.keys(zip.files).filter(k=>excel?/^xl\/worksheets\/sheet\d+\.xml$/.test(k):slides?/^ppt\/slides\/slide\d+\.xml$/.test(k):k==='word/document.xml').sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
 if(!keys.length)conversionError('内容与后缀不符，请检查文件格式')
 const strings=excel&&zip.file('xl/sharedStrings.xml')?all(await xml('xl/sharedStrings.xml'),'si').map(n=>n.textContent):[]
 const sheets=excel&&zip.file('xl/workbook.xml')?all(await xml('xl/workbook.xml'),'sheet'):[]
 let slideW=12192000,slideH=6858000
 if(slides&&zip.file('ppt/presentation.xml')){
  try{
   const sz=all(await xml('ppt/presentation.xml'),'sldSz')[0]
   const cx=+sz?.getAttribute('cx'),cy=+sz?.getAttribute('cy')
   if(cx>0&&cy>0){slideW=cx;slideH=cy}
  }catch{}
 }
 const add=(host,tag,value='')=>{const el=document.createElement(tag);el.textContent=value;host.append(el);return el}
 list.replaceChildren()
 const nav=add(list,'div'),content=add(list,'div')
 nav.className='pair';content.className='originalPage'
 let page=0,run=0,textMode=false,saveTimer=null,savingPpt=false
 const canEditPpt=slides&&!!original
 const docCache=new Map(),dirtyDocs=new Set()
 const hintBar=canEditPpt?add(list,'small','点击幻灯片文字可直接编辑，修改自动写入 PPTX'):null
 if(hintBar){hintBar.className='pptEditHint';nav.after(hintBar)}
 async function commitPpt(){
  clearTimeout(saveTimer);saveTimer=null
  if(!canEditPpt||!dirtyDocs.size||savingPpt)return
  savingPpt=true
  if(hintBar&&hintBar.isConnected)hintBar.textContent='正在写入 PPTX…'
  try{
   const ser=new XMLSerializer()
   for(const k of dirtyDocs){const d=docCache.get(k);if(d)zip.file(k,ser.serializeToString(d))}
   dirtyDocs.clear()
   const b64=await zip.generateAsync({type:'base64',compression:'DEFLATE'})
   original.src='data:application/vnd.openxmlformats-officedocument.presentationml.presentation;base64,'+b64
   original.time='刚刚';original.edited=date()
   persist(true)
   if(hintBar&&hintBar.isConnected)hintBar.textContent='已自动保存到 PPTX ✓'
  }catch{
   if(hintBar&&hintBar.isConnected)hintBar.textContent='保存失败，请重试'
  }finally{savingPpt=false;if(dirtyDocs.size)schedulePptSave()}
 }
 function schedulePptSave(){
  if(!canEditPpt)return
  if(hintBar&&hintBar.isConnected)hintBar.textContent='编辑中…'
  clearTimeout(saveTimer);saveTimer=setTimeout(commitPpt,450)
 }
 if(canEditPpt){
  flushActiveViewer=commitPpt
  const watchLeave=new MutationObserver(()=>{if(!list.isConnected){watchLeave.disconnect();if(flushActiveViewer===commitPpt)flushActiveViewer=null;commitPpt()}})
  watchLeave.observe(main,{childList:true,subtree:true})
 }
 function bindEditablePara(pEl,paraNode,slideKey){
  if(!canEditPpt||!paraNode)return
  pEl.contentEditable='true'
  pEl.spellcheck=false
  pEl.classList.add('pptEditable')
  pEl.addEventListener('click',e=>e.stopPropagation())
  pEl.addEventListener('input',()=>{
   const text=pEl.textContent
   const runs=all(paraNode,'r')
   if(runs.length){
    let tNode=all(runs[0],'t')[0]
    if(!tNode){tNode=paraNode.ownerDocument.createElementNS(runs[0].namespaceURI||'http://schemas.openxmlformats.org/drawingml/2006/main','a:t');runs[0].appendChild(tNode)}
    tNode.textContent=text
    for(let k=1;k<runs.length;k++)runs[k].remove()
   }else{
    const ns='http://schemas.openxmlformats.org/drawingml/2006/main'
    const r=paraNode.ownerDocument.createElementNS(ns,'a:r')
    const t=paraNode.ownerDocument.createElementNS(ns,'a:t')
    t.textContent=text;r.appendChild(t);paraNode.appendChild(r)
   }
   dirtyDocs.add(slideKey)
   schedulePptSave()
  })
  pEl.addEventListener('blur',()=>{if(dirtyDocs.has(slideKey))commitPpt()})
 }
 async function show(i){
  const seq=++run;page=i
  nav.replaceChildren()
  if(keys.length>1||slides){
   if(keys.length>1){
    for(const delta of [-1,1]){
     const btn=add(nav,'button',delta<0?'上一页':'下一页');btn.type='button';btn.className='blue';btn.disabled=!keys[i+delta]
     btn.onclick=e=>{e.stopPropagation();show(page+delta).catch(()=>content.textContent='本页无法读取')}
     if(delta<0)add(nav,'small',(sheets[i]?.getAttribute('name')||'')+' '+(i+1)+' / '+keys.length)
    }
   }
   if(slides){
    const modeBtn=add(nav,'button',textMode?'幻灯片视图':'纯文字编辑')
    modeBtn.type='button';modeBtn.className='blue'
    modeBtn.onclick=e=>{e.stopPropagation();textMode=!textMode;show(page).catch(()=>content.textContent='本页无法读取')}
   }
  }
  const key=keys[i],doc=docCache.get(key)||await xml(key)
  if(slides)docCache.set(key,doc)
  if(seq!==run)return
  content.replaceChildren();content.scrollTop=content.scrollLeft=0
  const grid=(rows,isExcel,host=content)=>{
   const table=add(host,'table')
   let remaining=30000
   for(const row of rows){
    const tr=add(table,'tr')
    let pos=0
    for(const cell of all(row,isExcel?'c':'tc')){
     if(isExcel){
      const ref=cell.getAttribute('r')?.match(/^[A-Z]+/)?.[0]||''
      const col=[...ref].reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)
      while(pos<col-1&&remaining>0){add(tr,'td');pos++;remaining--}
     }
     if(--remaining<0){add(host,'p','大表仅预览前 3 万格');return}
     const value=all(cell,'v')[0]?.textContent
     add(tr,'td',isExcel?(cell.getAttribute('t')==='s'?strings[+value]:value??cell.textContent):all(cell,'t').map(t=>t.textContent).join(''));pos++
    }
   }
  }
  if(excel){grid(all(doc,'row'),true);return}
  const rel=key.replace(/([^/]+)$/,'_rels/$1.rels')
  const map=zip.file(rel)?all(await xml(rel),'Relationship'):[]
  if(seq!==run)return
  const root=all(doc,slides?'spTree':'body')[0]
  if(!root)return
  const loadPic=async pic=>{
   const id=Array.from(pic.attributes).find(a=>a.localName==='embed')?.value
   const target=map.find(n=>n.getAttribute('Id')===id)?.getAttribute('Target')
   if(!target||!/\.(png|jpe?g|gif|webp)$/i.test(target))return null
   const file=zip.file(new URL(target,'https://local/'+key).pathname.slice(1))
   if(!file||(budget-=file._data.uncompressedSize)<0)return null
   const data=await file.async('base64')
   return 'data:image/'+target.split('.').pop().toLowerCase().replace('jpg','jpeg')+';base64,'+data
  }
  if(slides&&!textMode){
   const stage=add(content,'div');stage.className='pptStage'
   const slide=add(stage,'div');slide.className='pptSlide'
   const bgClr=all(all(doc,'bg')[0]||doc,'srgbClr')[0]?.getAttribute('val')
   slide.style.cssText='position:relative;width:100%;overflow:hidden;container-type:inline-size;white-space:normal;aspect-ratio:'+slideW+'/'+slideH+(bgClr&&all(doc,'bg').length?';background:#'+bgClr:'')
   const slidePtW=slideW/12700
   const fallback=[]
   const directColor=el=>{
    for(const c of el.children)if(c.localName==='solidFill'){const hex=all(c,'srgbClr')[0]?.getAttribute('val');if(hex)return '#'+hex}
    return ''
   }
   const renderNode=async(node,ox=0,oy=0,sx=1,sy=1)=>{
    if(seq!==run||!list.isConnected)return
    if(node.localName==='grpSp'){
     const xfrm=Array.from(node.children).find(c=>c.localName==='grpSpPr')&&all(Array.from(node.children).find(c=>c.localName==='grpSpPr'),'xfrm')[0]
     let nx=ox,ny=oy,nsx=sx,nsy=sy
     if(xfrm){
      const off=all(xfrm,'off')[0],ext=all(xfrm,'ext')[0],chOff=all(xfrm,'chOff')[0],chExt=all(xfrm,'chExt')[0]
      const gcx=+ext?.getAttribute('cx')||0,gcy=+ext?.getAttribute('cy')||0,ccx=+chExt?.getAttribute('cx')||gcx,ccy=+chExt?.getAttribute('cy')||gcy
      if(gcx>0&&gcy>0&&ccx>0&&ccy>0){
       nx=ox+((+off?.getAttribute('x')||0)-0)*sx-(+chOff?.getAttribute('x')||0)*(gcx/ccx)*sx
       ny=oy+((+off?.getAttribute('y')||0)-0)*sy-(+chOff?.getAttribute('y')||0)*(gcy/ccy)*sy
       nsx=sx*(gcx/ccx);nsy=sy*(gcy/ccy)
      }
     }
     for(const ch of node.children)if(['sp','pic','grpSp','graphicFrame'].includes(ch.localName))await renderNode(ch,nx,ny,nsx,nsy)
     return
    }
    const spPr=Array.from(node.children).find(c=>c.localName==='spPr')
    const xfrm=spPr?all(spPr,'xfrm')[0]:all(node,'xfrm')[0]
    const off=xfrm?all(xfrm,'off')[0]:null,ext=xfrm?all(xfrm,'ext')[0]:null
    const cx=+ext?.getAttribute('cx')||0,cy=+ext?.getAttribute('cy')||0
    const placed=cx>0&&cy>0
    const box=document.createElement('div')
    box.className='pptBox'
    if(placed){
     box.style.position='absolute'
     box.style.boxSizing='border-box'
     box.style.overflow='hidden'
     box.style.left=((ox+(+off?.getAttribute('x')||0)*sx)/slideW*100).toFixed(2)+'%'
     box.style.top=((oy+(+off?.getAttribute('y')||0)*sy)/slideH*100).toFixed(2)+'%'
     box.style.width=(cx*sx/slideW*100).toFixed(2)+'%'
     box.style.height=(cy*sy/slideH*100).toFixed(2)+'%'
    }
    if(node.localName==='pic'){
     const pic=all(node,'blip')[0],src=pic?await loadPic(pic):null
     if(!src||seq!==run)return
     const img=add(box,'img');img.src=src;img.className='pptImg'
     if(placed)slide.append(box);else fallback.push(box)
     return
    }
    if(node.localName==='graphicFrame'){
     const tbl=all(node,'tbl')[0]
     if(!tbl)return
     grid(all(tbl,'tr'),false,box)
     box.classList.add('pptTableBox')
     if(placed)slide.append(box);else fallback.push(box)
     return
    }
    const fill=spPr?directColor(spPr):''
    if(fill)box.style.background=fill
    const paras=all(node,'p')
    let hasText=false
    for(const para of paras){
     const runs=all(para,'r')
     const pEl=document.createElement('p')
     const algn=all(para,'pPr')[0]?.getAttribute('algn')
     if(algn==='ctr')pEl.style.textAlign='center'
     else if(algn==='r')pEl.style.textAlign='right'
     let lineText=''
     for(const r of runs){
      const t=all(r,'t').map(n=>n.textContent).join('')
      if(!t)continue
      hasText=true;lineText+=t
      const sp=add(pEl,'span',t)
      const rPr=all(r,'rPr')[0]
      if(rPr){
       const sz=+rPr.getAttribute('sz')
       if(sz>0)sp.style.fontSize=Math.max(1.05,Math.min(12,(sz/100)/slidePtW*100)).toFixed(2)+'cqw'
       if(rPr.getAttribute('b')==='1')sp.style.fontWeight='700'
       if(rPr.getAttribute('i')==='1')sp.style.fontStyle='italic'
       const c=directColor(rPr)
       if(c)sp.style.color=c
      }
     }
     if(!lineText){
      const plain=all(para,'t').map(n=>n.textContent).join('')
      if(plain){hasText=true;pEl.textContent=plain}
     }
     if(pEl.childNodes.length||pEl.textContent){bindEditablePara(pEl,para,key);box.append(pEl)}
    }
    if(!hasText&&!fill)return
    if(placed)slide.append(box)
    else if(hasText)fallback.push(box)
   }
   for(const block of root.children)if(['sp','pic','grpSp','graphicFrame'].includes(block.localName))await renderNode(block)
   if(fallback.length){
    const extra=add(content,'div');extra.className='pptNotes'
    for(const b of fallback){b.className='pptFlowItem';extra.append(b)}
   }
   if(!slide.childNodes.length&&!fallback.length){stage.remove();content.textContent='本页无可显示的文字或图片'}
   return
  }
  for(const block of root.children){
   if(seq!==run||!list.isConnected)return
   if(block.localName==='tbl'){grid(all(block,'tr'),false);continue}
   for(const para of block.localName==='p'?[block]:all(block,'p')){
    const str=all(para,'t').map(t=>t.textContent).join('')
    if(str){const pEl=add(content,'p',str);if(slides)bindEditablePara(pEl,para,key)}
   }
   for(const pic of all(block,'blip')){
    const src=await loadPic(pic)
    if(src&&seq===run)add(content,'img').src=src
   }
  }
  if(!content.childNodes.length)content.textContent='本页无可显示的文字或图片'
 }
 await show(0)
}

function outputName(name,ext){
 const clean=name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/[. ]+$/,'')
 return (clean.replace(/\.(pdf|docx?|xlsx?|pptx?|md|markdown|txt|csv|tsv|zip|png|jpe?g|webp|gif|bmp)$/i,'')||'折页')+'.'+ext
}
function outputMime(name){
 const ext=name.split('.').pop().toLowerCase()
 return ({txt:'text/plain',md:'text/markdown',csv:'text/csv',tsv:'text/tab-separated-values',json:'application/json',pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',zip:'application/zip',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})[ext]||'application/octet-stream'
}
function fileSuffix(name){return String(name).split('.').pop().toLowerCase()}
function formatRoute(from,name){
 const a=fileSuffix(from),b=fileSuffix(name)
 if(a===b)return ''
 if(['png','jpg','jpeg','webp','bmp','gif'].includes(a)){
  if(['png','jpeg','jpg','webp'].includes(b))return 'image'
  if(b==='pdf'&&['png','jpg','jpeg'].includes(a))return 'imagePdf'
 }
 if([...textFormats,'pdf','docx','pptx','xlsx'].includes(a)&&['txt','md','markdown','docx','pdf'].includes(b))return 'document'
 return ''
}
function formatTargets(name){return ['txt','md','docx','pdf','jpg','png','webp'].filter(t=>formatRoute(name,'x.'+t)).join('、')}
async function changeFormat(f,name,live){
 const a=fileSuffix(f.name),b=fileSuffix(name),route=formatRoute(f.name,name)
 if(!route)conversionError('不支持此格式转换')
 let data
 if(route==='image'){
  const im=await createImageBitmap(f)
  try{
   if(im.width*im.height>24000000)conversionError('图片尺寸过大')
   const canvas=document.createElement('canvas');canvas.width=im.width;canvas.height=im.height
   const ctx=canvas.getContext('2d'),type='image/'+(b==='jpg'?'jpeg':b)
   if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)}
   ctx.drawImage(im,0,0)
   data=await new Promise(resolve=>canvas.toBlob(resolve,type,.95))
   if(data?.type!==type)conversionError('设备不支持该图片格式')
  }finally{im.close()}
 }else if(route==='imagePdf')data=(await convertLocal(2,[f],null,live))[0]
 else{
  let text
  if(a==='pdf'){
   const lib=await import('/vendor/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.min.mjs'
   const task=lib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false,useSystemFonts:true})
   try{text=(await extractPdfBlocks(await task.promise,live,()=>{})).map(x=>x.text||'').join('\n')}finally{await task.destroy()}
  }else if(textFormats.includes(a))text=await readDocumentText(f)
  else text=await officeText(f,{docx:5,pptx:7,xlsx:6}[a],live)
  if(!text.trim())conversionError('没有可转换的正文，扫描件请先识字')
  if(b==='pdf')data=await textPages(text,live)
  else if(b==='docx')data=await toWord(text)
  else data=b==='txt'&&['md','markdown'].includes(a)?parseMarkdownBlocks(text).map(v=>v.text||'').join('\n'):text
 }
 const out=new File([data],name,{type:outputMime(name)})
 if(!out.size||out.size>32*1024*1024)conversionError('转换结果为空或超过 32 MB')
 if(b==='docx'){await loadLibrary('zip');if(!(await JSZip.loadAsync(out)).file('word/document.xml'))conversionError('Word 校验失败')}
 if(b==='pdf'&&await out.slice(0,5).text()!=='%PDF-')conversionError('PDF 校验失败')
 return out
}
function confirmFormatChange(item,name){
 const before=item.title,src=item.src,key=item.id
 const mode=formatRoute(before,name)
 sheet('转换并另存','<p>'+esc(before)+' → '+esc(name)+'</p><p class="helpText">原件会保留。'+(mode==='document'?'按正文转换，不保留复杂排版和图片。PDF 为简易图片版。':'图片只取静态画面，JPEG 使用白色背景。')+'</p>'+primary('confirmSuffix','确认转换'))
 const btn=dlg.querySelector('.primary'),live=()=>dlg.open&&btn.isConnected
 btn.onclick=async e=>{
  e.stopPropagation();if(btn.disabled)return
  btn.disabled=true;btn.textContent='正在转换…'
  try{
   const f=await attachmentFile(item)
   const out=await deviceJob(live,()=>changeFormat(f,name,live))
   const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(out)})
   if(!live())return
   const original=find(key)
   if(!original||original.deleted||original.title!==before||original.src!==src)conversionError('原件已变化，请重新打开')
   const list=S.docs.includes(original)?S.docs:S.ideas
   const copy={id:uid(),kind:'attach',title:name,src:data,body:'',project:original.project||'',edited:date(),time:'刚刚'}
   list.unshift(copy)
   await new Promise((resolve,reject)=>{
    const h=persist(true)
    h.addEventListener('complete',resolve,{once:true})
    h.addEventListener('abort',()=>{const i=list.indexOf(copy);if(i>=0)list.splice(i,1);reject(Error())},{once:true})
   })
   if(live()){dlg.close();render();toast('已另存为 '+name)}
  }catch(err){if(live()){btn.disabled=false;btn.textContent='重新转换';toast(err.user||'转换失败，原件已保留')}}
 }
}
