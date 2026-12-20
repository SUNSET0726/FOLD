'use strict'
const $=s=>document.querySelector(s), main=$('main'),nav=$('nav'),dlg=$('dialog'),file=$('input[type=file]')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const I=(key,size=24)=>'<img class="ico'+(key==='bell'?' foldBell':'')+'" data-icon="'+esc(key)+'" src="'+(typeof foldIconSources!=='undefined'&&foldIconSources[icons[key]]||'/assets/'+icons[key])+'" alt="" style="width:'+size+'px;height:'+size+'px">'
const B=(act,body,cl='',name='')=>'<button type="button" data-act="'+esc(act)+'" class="'+cl+'" '+(name?'aria-label="'+esc(name)+'"':'')+'>'+body+'</button>'
const icon=(act,key,name)=>B(act,I(key),'icon',name)
const title=(s,right='',back=false)=>'<header>'+(back?icon('back','back','返回'):'')+'<h1>'+esc(s)+'</h1>'+right+'</header>'
const h=(s,right='')=>'<section><h2>'+s+'</h2>'+right+'</section>'
const next=I('next',16)
const line=(a,k,t,r='')=>B(a,I(k)+'<b>'+esc(t)+'</b><small>'+esc(r)+'</small>'+next,'line')
const primary=(act,t)=>B(act,t,'primary')
const tabs=names=>'<div class="tabs">'+names.map((n,i)=>B('tab:'+i,n,tab===i?'on':'')).join('')+'</div>'
function uid(){
 if(crypto.randomUUID)return crypto.randomUUID()
 const bytes=crypto.getRandomValues(new Uint8Array(16))
 bytes[6]=(bytes[6]&15)|64
 bytes[8]=(bytes[8]&63)|128
 return Array.from(bytes,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('')
}
const date=()=>new Date().toLocaleDateString('sv-SE')
const sunset='<div class="sun"><i></i>'+I('sun1')+I('sun2')+I('sun3')+'<b>夕 暮</b></div>'
const labels={home:'工作台',idea:'灵感',docs:'文档',me:'我的'}
let db,S,view='home',id='',tab=0,stack=[],selecting=false,chosen=[],reverse=false,timer,rec,recording=[],last=0,filter='全部',scope='全部',failed=false
function initial(){
 const projects=['折页 FOLD','课程作业','个人项目']
 const docs=['折页 · 产品设计笔记','校园导视调研','蓝猫形象探索','城市漫游 · 拍摄清单','十二月设计周记','图标绘制规范','灵感收集流程','移动端交互草稿'].map((title,i)=>({id:'d'+i,title,project:projects[[0,1,0,2,2,0,0,0][i]],kind:i===2?'board':'doc',time:['12 分钟前','今天 09:12','昨天 21:36','12 月 10 日','12 月 8 日','12 月 6 日','12 月 4 日','12 月 2 日'][i],body:['## 03   信息架构与页面规划\n\n打开工作台，先看到上一次停笔的地方。\n哪怕只有几分钟，也能接着往下写。\n\n> 把入口留给创作。\n> 收集时少问一步，整理时多给一个选择。\n\n## 下一轮验证\n\n[x] 从收集箱插入一张图片\n[ ] 离线编辑后重新打开文档\n[ ] 在画布上整理灵感','## 01   入口与动线\n\n东门的标识离主要人行道较远。\n\n## 02   记录方法\n\n在入口、楼梯间和分岔路口分别记录指示牌的位置、可读性和可见距离。','', '[ ] 入口与街牌\n[ ] 转角的光影\n[ ] 日落前的河岸','试着把猫耳再画方一点。','保留折角和四角星，眼睛用圆角。','收集、分组、折成一篇。','从手机开始。'][i],fav:i===1,notes:i===2?[{x:5,y:20,t:'封面配色\n保留落日的暖色，让标题落在深色山影上。'},{x:40,y:250,t:'下一步\n试一下横版构图和窄体字。'}]:[]}))
 const ideas=['落日里的冷暖对比','让小猫趴在纸页边缘，陪我安静写字。','折页 · 图标探索','字体海报的留白','色彩采集','把街角的路牌做成一套城市字体。'].map((title,i)=>({id:'i'+i,title,kind:['sun','text','link','type','palette','text'][i],time:['09:28','09:16','','昨天','','周四'][i],project:'',url:i===2?'https://www.figma.com/':'',body:i===0?'山的轮廓压暗一点，留一条亮色的河。\n这组颜色可以试在下一版封面上。':'',fav:i===0}))
 return {version:1,projects,docs,ideas,name:'sunset',bio:'在日落之前，多记一笔。',history:[],activity:[],groups:['视觉参考','产品想法'],theme:'light',size:16}
}
let pendingWrites=0
window.addEventListener('beforeunload',e=>{
 if(pendingWrites||failed||recorderUI?.rec?.state==='recording'||recorderUI?.rec?.state==='paused'){e.preventDefault();e.returnValue=''}
})
let stateRev=0,writeActive=false,writeQueued=false,queuedActive=false,queuedConflict=false,queuedRefresh=false,queuedHandles=[]
const localSeenIds=new Set(),undoMediaRefs=new Set()
const syncChan=typeof BroadcastChannel==='function'?new BroadcastChannel('fold-sync'):null
function collectEntityIds(st){
 const ids=new Set()
 for(const x of st?.docs||[])if(x?.id)ids.add('d:'+x.id)
 for(const x of st?.ideas||[])if(x?.id)ids.add('i:'+x.id)
 for(const x of st?.foldDrafts||[])if(x?.key)ids.add('f:'+x.key)
 return ids
}
// Last committed compact state, independent of the editable hydrated objects.
let syncBase={}
function trackSeenIds(st){
 syncBase=st
 localSeenIds.clear()
 for(const k of collectEntityIds(st))localSeenIds.add(k)
}
function pruneTombstones(tombs,liveIds){
 const entries=[]
 for(const [k,v] of Object.entries(tombs||{})){
  if(!liveIds.has(k)&&Number(v)>0)entries.push([k,Number(v)])
 }
 entries.sort((a,b)=>b[1]-a[1])
 const out={}
 for(const [k,v] of entries.slice(0,500))out[k]=v
 return out
}
function collectMediaRefs(val,refs){
 if(typeof val==='string'){if(val.startsWith('@media:'))refs.add(val);return}
 if(!val||typeof val!=='object')return
 if(Array.isArray(val)){for(const v of val)collectMediaRefs(v,refs);return}
 for(const k in val)if(Object.hasOwn(val,k))collectMediaRefs(val[k],refs)
}
function sameValue(a,b){return a===b||JSON.stringify(a)===JSON.stringify(b)}
function mergeFields(base,remote,local,preferRemote=false){
 const out={...remote}
 for(const k of new Set([...Object.keys(base),...Object.keys(local)])){
  if(sameValue(local[k],base[k])||(preferRemote&&!sameValue(remote[k],base[k])))continue
  if(Object.hasOwn(local,k))Object.defineProperty(out,k,{value:local[k],enumerable:true,writable:true,configurable:true})
  else delete out[k]
 }
 return out
}
function mergeNamedList(remoteArr,localArr,keyField,prefix,rTombs,lTombs,remoteRev,nextRev,mergedTombs){
 const rList=Array.isArray(remoteArr)?remoteArr:[],lList=Array.isArray(localArr)?localArr:[]
 const baseline=syncBase[{ 'd:':'docs','i:':'ideas','f:':'foldDrafts' }[prefix]]||[]
 const originals=new Map(baseline.map(x=>[x?.[keyField],x]))
 const rMap=new Map(rList.map(x=>[x?.[keyField],x]))
 const out=[],used=new Set()
 let hadConflict=false
 for(const l of lList){
  const k=l?.[keyField];if(!k){out.push(l);continue}
  used.add(k)
  const pk=prefix+k,r=rMap.get(k)
  if(!r){
   if(localSeenIds.has(pk)||(rTombs[pk]&&rTombs[pk]>=stateRev)){
    mergedTombs[pk]=Math.max(mergedTombs[pk]||0,rTombs[pk]||remoteRev||nextRev)
    continue
   }
   delete mergedTombs[pk]
   out.push(l);continue
  }
  delete mergedTombs[pk]
  if(JSON.stringify(r)===JSON.stringify(l)){out.push(l);continue}
  const rTs=Number(r.deleted||r.updated||0),lTs=Number(l.deleted||l.updated||0)
  const base=originals.get(k)
  if(base){
   if(sameValue(l,base)){out.push(r);continue}
   if(sameValue(r,base)){out.push(l);continue}
   out.push(mergeFields(base,r,l,rTs>lTs))
   hadConflict=true
   continue
  }
  if(rTs>lTs){out.push(r);hadConflict=true}
  else{out.push(l);if(rTs>0&&lTs>0&&r.body!==l.body)hadConflict=true}
 }
 for(const r of rList){
  const k=r?.[keyField];if(!k||used.has(k))continue
  const pk=prefix+k
  if(localSeenIds.has(pk)||(lTombs[pk]&&lTombs[pk]>remoteRev)){
   mergedTombs[pk]=Math.max(mergedTombs[pk]||0,lTombs[pk]||nextRev)
   continue
  }
  delete mergedTombs[pk]
  out.push(r)
 }
 return {list:out,hadConflict}
}
function mergeSlimStates(remote,local,nextRev){
 const merged=mergeFields(syncBase,remote,local)
 if(remote.covers&&local.covers)merged.covers=mergeFields(syncBase.covers||{},remote.covers,local.covers)
 const rTombs=remote?._tombstones&&typeof remote._tombstones==='object'?remote._tombstones:{}
 const lTombs=local?._tombstones&&typeof local._tombstones==='object'?local._tombstones:{}
 const mergedTombs={...rTombs}
 for(const [pk,v] of Object.entries(lTombs))if(!mergedTombs[pk]||v>mergedTombs[pk])mergedTombs[pk]=v
 const remoteRev=remote?._rev||0
 const dRes=mergeNamedList(remote.docs,local.docs,'id','d:',rTombs,lTombs,remoteRev,nextRev,mergedTombs)
 const iRes=mergeNamedList(remote.ideas,local.ideas,'id','i:',rTombs,lTombs,remoteRev,nextRev,mergedTombs)
 const fRes=mergeNamedList(remote.foldDrafts,local.foldDrafts,'key','f:',rTombs,lTombs,remoteRev,nextRev,mergedTombs)
 merged.docs=dRes.list;merged.ideas=iRes.list
 if(fRes.list.length||remote.foldDrafts||local.foldDrafts)merged.foldDrafts=fRes.list
 for(const k of ['projects','groups']){
  const base=new Set(syncBase[k]||[]),left=new Set(local[k]||[]),right=new Set(remote[k]||[])
  const first=sameValue(local[k],syncBase[k])?right:left
  merged[k]=[...new Set([...first,...left,...right])].filter(v=>!base.has(v)||(left.has(v)&&right.has(v)))
 }
 for(const k of ['activity','history','queries','backups','conversions']){
  if(Array.isArray(remote[k])||Array.isArray(local[k])){
   merged[k]=[...new Set([...(local[k]||[]),...(remote[k]||[])])].slice(0,k==='conversions'||k==='backups'?30:200)
  }
 }
 merged._tombstones=pruneTombstones(mergedTombs,collectEntityIds(merged))
 return {merged,hadConflict:dRes.hadConflict||iRes.hadConflict||fRes.hadConflict}
}
function runPersist(active,handles){
 if(active&&!S.activity.includes(date()))S.activity.push(date())
 const pending=new Map(),localSlim=dehydrateMedia(S,pending)
 const hasMedia=db.objectStoreNames.contains('media')
 const tx=db.transaction(hasMedia?['fold','media']:['fold'],'readwrite')
 const foldStore=tx.objectStore('fold'),ms=hasMedia?tx.objectStore('media'):null
 let needRefresh=false,conflictNotice=false,writtenSlim=localSlim,writtenRev=stateRev+1
 writeActive=true
 pendingWrites++
 const curReq=foldStore.get('state')
 curReq.onsuccess=()=>{
  const remote=curReq.result,remoteRev=remote?._rev||0
  const nextRev=Math.max(remoteRev,stateRev)+1
  let slim=localSlim
  if(remote&&remoteRev>stateRev){
   const res=mergeSlimStates(remote,localSlim,nextRev)
   slim=res.merged;conflictNotice=res.hadConflict;needRefresh=true
  }else{
   const tombs={...(remote?._tombstones||{}),...(localSlim._tombstones||{})}
   const liveIds=collectEntityIds(localSlim)
   for(const pk of localSeenIds)if(!liveIds.has(pk))tombs[pk]=nextRev
   slim._tombstones=pruneTombstones(tombs,liveIds)
  }
  slim._rev=nextRev
  writtenSlim=slim;writtenRev=nextRev
  foldStore.put(slim,'state')
  if(ms){
   for(const [k,v] of pending)ms.put(v,k)
   const liveRefs=new Set(undoMediaRefs)
   collectMediaRefs(slim,liveRefs)
   const kReq=ms.getAllKeys()
   kReq.onsuccess=()=>{
    for(const k of kReq.result){
     if(!liveRefs.has(k)){
      ms.delete(k);savedMedia.delete(k)
      const raw=mediaByKey.get(k)
      if(raw!==undefined){mediaByKey.delete(k);mediaByVal.delete(raw)}
     }
    }
   }
  }
 }
 const drainNext=(aborted)=>{
  const ev=new Event(aborted?'abort':'complete')
  for(const h of handles)h.dispatchEvent(ev)
  if(writeQueued){
   const nextActive=queuedActive,nextHandles=queuedHandles
   writeQueued=false;queuedActive=false;queuedHandles=[]
   runPersist(nextActive,nextHandles)
   pendingWrites--
   return true
  }
  writeActive=false
  return false
 }
 tx.onabort=()=>{
  failed=true;document.body.classList.add('saveFailed');toast('保存失败，请先导出备份');if($('#status'))$('#status').textContent='未保存'
  pendingWrites--
  drainNext(true)
 }
 tx.oncomplete=()=>{
  for(const k of pending.keys())savedMedia.add(k)
  failed=false;document.body.classList.remove('saveFailed')
  if($('#status'))$('#status').textContent='已保存到本机'
  if(writeQueued){
   if(needRefresh){
    queuedConflict=queuedConflict||conflictNotice
    queuedRefresh=true
   }else{
    stateRev=writtenRev;S._rev=writtenRev
    S._tombstones=writtenSlim._tombstones
    trackSeenIds(writtenSlim)
   }
   pendingWrites--
   drainNext(false)
   return
  }
  stateRev=writtenRev;S._rev=writtenRev
  if(needRefresh){
   const hydrated=hydrateState(structuredClone(writtenSlim))
   for(const k of Object.keys(S))if(!Object.hasOwn(hydrated,k))delete S[k]
   Object.assign(S,hydrated)
  }else{
   S._tombstones=writtenSlim._tombstones
  }
  trackSeenIds(writtenSlim)
  pendingWrites--
  drainNext(false)
  try{syncChan?.postMessage({rev:stateRev})}catch{}
  const showConflict=conflictNotice||queuedConflict,showRefresh=needRefresh||queuedRefresh
  queuedConflict=false;queuedRefresh=false
  if(showConflict)toast('检测到另一窗口修改，已合并并保留最新内容')
  if(showRefresh&&!dlg.open&&!document.body.classList.contains('writing'))render()
 }
}
function persist(active=false){
 if(preparing)return
 if(view==='board'&&find(id)?.kind==='board'){
  const current=find(id);recordBoard(current)
  if(current.foldKey&&!dlg.querySelector('.weave')&&!layers.some(l=>l.nodes.some(n=>n.matches?.('.weave'))))boardToFold(S.foldDrafts.find(d=>d.board===current))
 }
 if(active&&!S.activity.includes(date()))S.activity.push(date())
 const handle=new EventTarget()
 if(writeActive){
  if(!writeQueued){writeQueued=true;pendingWrites++}
  queuedActive=queuedActive||active
  queuedHandles.push(handle)
  return handle
 }
 runPersist(active,[handle])
 return handle
}
const mediaByVal=new Map(),mediaByKey=new Map(),savedMedia=new Set()
function mediaToken(str){
 let key=mediaByVal.get(str)
 if(key)return key
 let h1=0x811c9dc5,h2=0x1000193,len=str.length,step=Math.max(1,Math.floor(len/64))
 for(let i=0;i<len;i+=step){const c=str.charCodeAt(i);h1=Math.imul(h1^c,16777619)>>>0;h2=Math.imul(h2^c,2246822519)>>>0}
 let base='@media:'+len+'_'+h1.toString(36)+'_'+h2.toString(36),n=0
 key=base
 while(mediaByKey.has(key)&&mediaByKey.get(key)!==str)key=base+'_'+(++n)
 mediaByVal.set(str,key);mediaByKey.set(key,str)
 return key
}
function dehydrateMedia(val,pending){
 if(typeof val==='string'){
  if(val.length>4096&&val.startsWith('data:')){
   const k=mediaToken(val)
   if(!savedMedia.has(k))pending.set(k,val)
   return k
  }
  return val
 }
 if(!val||typeof val!=='object')return val
 if(Array.isArray(val))return val.map(v=>dehydrateMedia(v,pending))
 const out={}
 for(const k in val)if(Object.hasOwn(val,k))out[k]=dehydrateMedia(val[k],pending)
 return out
}
function hydrateState(val){
 if(typeof val==='string')return val.startsWith('@media:')?(mediaByKey.get(val)||val):val
 if(!val||typeof val!=='object')return val
 if(Array.isArray(val)){for(let i=0;i<val.length;i++)val[i]=hydrateState(val[i]);return val}
 for(const k in val)if(Object.hasOwn(val,k))val[k]=hydrateState(val[k])
 return val
}
let preparing=false,training=false
let req=indexedDB.open('fold-preview',2)
req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains('fold'))d.createObjectStore('fold');if(!d.objectStoreNames.contains('media'))d.createObjectStore('media')}
req.onerror=()=>main.textContent='无法打开本地资料库，请允许浏览器存储数据'
req.onsuccess=()=>{
 db=req.result
 const hasMedia=db.objectStoreNames.contains('media')
 const tx=db.transaction(hasMedia?['fold','media']:['fold'])
 const q=tx.objectStore('fold').get('state')
 const mKeys=hasMedia?tx.objectStore('media').getAllKeys():null
 const mVals=hasMedia?tx.objectStore('media').getAll():null
 tx.oncomplete=()=>{
  if(mKeys&&mVals){for(let i=0;i<mKeys.result.length;i++){const k=mKeys.result[i],v=mVals.result[i];mediaByKey.set(k,v);mediaByVal.set(v,k);savedMedia.add(k)}}
  preparing=!q.result;stateRev=q.result?._rev||0;S=q.result?hydrateState(structuredClone(q.result)):initial();trackSeenIds(q.result||structuredClone(S));restoreFonts();startApp()
  if(syncChan)syncChan.onmessage=({data})=>{
   if(!data||data.rev<=stateRev||pendingWrites||preparing)return
   const hm=db.objectStoreNames.contains('media')
   const rtx=db.transaction(hm?['fold','media']:['fold'])
   const rq=rtx.objectStore('fold').get('state')
   const rk=hm?rtx.objectStore('media').getAllKeys():null,rv=hm?rtx.objectStore('media').getAll():null
   rtx.oncomplete=()=>{
    if(pendingWrites||preparing||!rq.result||(rq.result._rev||0)<=stateRev)return
    if(rk&&rv){for(let i=0;i<rk.result.length;i++){const k=rk.result[i],v=rv.result[i];mediaByKey.set(k,v);mediaByVal.set(v,k);savedMedia.add(k)}}
    stateRev=rq.result._rev||0
    const nextS=hydrateState(structuredClone(rq.result))
    for(const k of Object.keys(S))if(!Object.hasOwn(nextS,k))delete S[k]
    Object.assign(S,nextS);trackSeenIds(rq.result)
    if(!dlg.open&&!document.body.classList.contains('writing'))render()
   }
  }
 }
}
if(!window.foldNative&&'serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>toast('离线缓存暂不可用'))
function offerUndo(s,fn){
 undoMediaRefs.clear();collectMediaRefs(dehydrateMedia(S,new Map()),undoMediaRefs)
 const owner=S,route=routeKey;toast(s)
 const b=document.createElement('button');b.textContent='撤销';b.style.cssText='color:#91bbff;margin-left:14px';$('aside').append(b)
 b.onclick=()=>{if(owner!==S||route!==routeKey||dlg.open)return;fn();undoMediaRefs.clear();persist();render();toast('已撤销')}
 const clearU=()=>undoMediaRefs.clear()
 setTimeout(clearU,3200)
}
function toast(s){$('aside').textContent=s;motion.play($('aside'),[{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],230);clearTimeout(timer);timer=setTimeout(()=>$('aside').textContent='',2400)}
const layers=[]
let searchText='',draft=sessionStorage.getItem('fold-draft')||'',returning=false,routeSerial=0,routeKey=0
const routes=new Map()
history.scrollRestoration='manual'

function snapshot(){
 const paper=$('#paper')
 return {view,id,tab,scope,searchText,y:scrollY,strip:$('.strip')?.scrollLeft||0,
   editing:paper&&document.body.classList.contains('writing')?[paper.selectionStart,paper.selectionEnd,paper.scrollTop]:null}
}
function remember(){saveHere();history.replaceState(history.state,'',pathFor(view,id,tab))}
function sheet(t,body,action='',replace=false){
 const was=dlg.open&&!motion.isLeaving()
 if(!was){
  layers.length=0
  dlg.className=''
  if(!history.state?.layer){saveHere();history.pushState({...history.state,layer:true,panel:t.includes('新建')?'new':null},'')}
 }else if(replace){
  dlg.className=''
 }else{
  layers.push({nodes:[...dlg.childNodes],scroll:dlg.scrollTop,focus:document.activeElement,cls:dlg.className})
  dlg.className=''
 }
 dlg.innerHTML='<header><h2></h2>'+action+B('cancel',layers.length?'返回':'取消','muted')+'</header>'+body
 dlg.querySelector('header h2').textContent=String(t??'')
 for(const field of dlg.querySelectorAll('[required]')){
  field.removeAttribute('required')
  field.setAttribute('data-required','')
  field.setAttribute('aria-required','true')
 }
 dlg.scrollTop=0
 motion.open(was,0)
}
function cancelLayer(){
 if(recorderUI?.confirmLeave?.())return
 if(!layers.length)return motion.dismiss()
 recorderUI?.dispose()
 const prev=layers.pop()
 dlg.className=prev.cls||''
 dlg.replaceChildren(...prev.nodes);dlg.scrollTop=prev.scroll
 motion.open(true,0,-1)
 if(prev.focus?.isConnected)prev.focus.focus({preventScroll:true})
}
function setDraft(text){
 draft=text
 if(text)sessionStorage.setItem('fold-draft',text)
 else sessionStorage.removeItem('fold-draft')
}
dlg.addEventListener('close',()=>{
 if(dlg.open)return
 layers.length=0
 dlg.className=''
 queueMicrotask(()=>{
  if(!dlg.open&&!pendingRoot&&!finishTour&&history.state?.layer){layerCache=null;history.back()}
 })
})
function ask(title,val,cb,placeholder='',validate){sheet(title,'<form><input name="value" placeholder="'+esc(placeholder)+'" value="'+esc(val)+'" required>'+primary('submit','完成')+'</form>');let form=dlg.querySelector('form');form.onsubmit=e=>{e.preventDefault();let s=form.elements.value.value.trim();if(!s)return fieldError(form.elements.value,'先写点什么吧 ^^');if(title==='添加链接'){try{if(!/^https?:$/.test(new URL(s).protocol))throw Error()}catch{let hint=form.querySelector('small')||form.appendChild(document.createElement('small'));hint.textContent='请输入完整的 http 或 https 链接';return}}const warning=validate?.(s);if(warning)return fieldError(form.elements.value,warning);if(title==='重命名'&&fileSuffix(val)!==fileSuffix(s)&&form.dataset.convert==='1'){cb(s);return}dlg.close();cb(s)};form.querySelector('button').type='submit';form.elements.value.focus({preventScroll:true});form.elements.value.select()}
function find(i){return [...S.docs,...S.ideas].find(x=>x.id===i)||(i&&S.foldDrafts?.find(d=>d.board?.id===i)?.board)}
const docs=()=>S.docs.filter(x=>!x.deleted),ideas=()=>S.ideas.filter(x=>!x.deleted)
const none=(s,k='sleep')=>'<div class="empty">'+I(k,k==='sleep'?100:46)+'<h2>'+s+'</h2></div>'
const desc=x=>[x.project||({attach:'原文件',text:'随记',sun:'相册',link:'链接',audio:'录音',photo:'图片'}[x.kind]||'灵感收集箱'),x.time].filter(Boolean).map(esc).join('　·　')
function rows(xs,empty='这里还空着呢 ^^'){return xs.map(x=>'<div class="row">'+B('open:'+x.id,I(x.kind==='sun'?'photo':Object.hasOwn(icons,x.kind)?x.kind:'note',27)+'<span><b>'+esc(x.title||'无标题')+'</b><small>'+desc(x)+'</small></span>','entry')+icon('menu:'+x.id,'more','更多操作')+'</div>').join('')||none(empty)}
function art(x){
 if(x.work)return '<div class="quote foldCard">'+(String(x.cover).startsWith('data:image/')?'<img class="picture" src="'+esc(x.cover)+'">':'')+'<span>'+I('board',17)+' 折叠 · '+x.work.refs.length+' 份素材</span><b>'+esc(x.title)+'</b></div>'
 if(String(x.cover).startsWith('data:image/jpeg;base64,'))return '<img class="picture" src="'+esc(x.cover)+'">'
 if(x.kind==='sun')return sunset
 if(x.kind==='photo')return '<img class="picture" src="'+esc(x.src)+'" alt="">'
 if(x.kind==='type')return '<div class="type"><strong>TYPE</strong><em>2026</em></div>'
 if(x.kind==='palette')return '<div class="palette"><i></i><i></i><i></i><i></i><b>COLOR　 /　04</b></div>'
 if(x.kind==='link')return '<div class="badges">'+['link','note','doc','save'].map(k=>I(k,22)).join('')+'</div>'
 return '<div class="quote">'+(x.kind==='audio'?I('mic'):x.kind==='attach'?I('attach'):'<strong>“</strong>')+'<b>'+esc(x.title)+'</b></div>'
}
function card(x){let plain=['text','audio','attach'].includes(x.kind);return B((selecting?'pick:':'open:')+x.id,art(x)+(plain||x.kind==='palette'?'':'<b>'+esc(x.title)+'</b>')+(x.kind==='palette'?'':'<small>'+(x.url?esc(new URL(x.url).hostname):desc(x))+'</small>')+(selecting?'<u>'+(chosen.includes(x.id)?'✓':'')+'</u>':''),'card kind-'+x.kind+(x.id==='i5'?' warm':'')+(chosen.includes(x.id)?' picked':''))}
function grid(xs){if(!xs.length)return none(view==='group'?'这里还没有灵感哦 ^^':tab===2?'还没收藏灵感呢 ^^':tab===1?'没有未分组的灵感':'先记下第一条灵感吧 ^^');let n=innerWidth>=1120?4:innerWidth>=700?3:2;return '<div class="grid">'+Array.from({length:n},(_,j)=>'<div>'+xs.filter((x,i)=>i%n===j).map(card).join('')+'</div>').join('')+'</div>'}
const searchBtn=icon('search','search','搜索')
function groupEntry(g){
 const src=S.covers?.[g],count=ideas().filter(v=>v.project===g).length
 const cover=typeof src==='string'&&src.startsWith('data:image/jpeg;base64,')?'<img src="'+esc(src)+'" alt="">':I('folder',26)
 return B('group:'+g,'<span>'+cover+'</span><div><b>'+esc(g)+'</b><small>'+count+' 条灵感</small></div>','groupEntry')
}
function groupStrip(){
 return '<div class="groupStrip">'+S.groups.map(groupEntry).join('')+'</div>'
}
function idea(){
 const list=ideas().filter(x=>tab===0||(tab===1?!x.project:x.fav))
 const controls=B('select',selecting?'取消':'选择','blue')+(selecting?'':searchBtn)
 const directory=selecting?'':(S.groups.length?h('灵感分组',B('groups','全部'+next))+groupStrip():line('makegroup','folder','新建灵感分组'))
 return title(selecting?'已选 '+chosen.length+' 条':'灵感',controls)+directory+foldDraftEntry()+tabs(['全部','未分组','收藏'])+grid(list)+(selecting?'<footer>'+B('move','移动分组')+B('organize','整理')+primary('fold','折叠')+B('remove','删除','danger')+'</footer>':'')}
function folders(all=false){return '<div class="folders">'+S.projects.filter(g=>all||!(S.unpinned||[]).includes(g)).map(g=>B('project:'+g,I('folder',26)+'<b>'+esc(g)+'</b><small>'+docs().filter(x=>x.project===g).length+' 份文档</small>')).join('')+'</div>'}
function visibleDocs(){let list=docs().filter(x=>(tab===0||(tab===1?!x.project:x.fav))&&(!S.kindFilter||(S.kindFilter===1?x.kind!=='board':x.kind==='board')));if(S.order===2)list.sort((a,b)=>a.title.localeCompare(b.title,'zh'));return S.order===1?list.reverse():list}
function documents(){const list=visibleDocs();return title('文档',searchBtn+icon('docmenu','more','文档管理'))+(S.projects.some(g=>!S.unpinned?.includes(g))?h('置顶项目',B('projects','全部项目'+next))+folders():line('projects','folder','全部项目',S.projects.length+' 个'))+tabs(['全部','未归项目','收藏'])+(S.kindFilter?B('resetKind',(S.kindFilter===1?'仅看文档':'仅看画布')+' ×','blue'):'' )+h('文档列表　<small>'+list.length+'</small>',B('sort',(['最近修改','最早修改','名称'][S.order||0])+I('sort',19)))+rows(list,docs().length?'没有符合条件的文档':'还没有文档')+(!docs().length?primary('blank','写第一篇文档'):'')}
function heat(){
 let dates=Array.from({length:140},(_,i)=>{let d=new Date;d.setDate(d.getDate()-139+i);return d.toLocaleDateString('sv-SE')})
 return '<div class="heat"><b>创作足迹</b>　<small>近 20 周</small>'+I('sleep')+'<div class="stats">'+[[docs().length,'文档'],[ideas().length,'灵感'],[S.projects.length,'项目']].map(([n,t])=>'<span>'+n+'<small>'+t+'</small></span>').join('')+'</div><div class="months">'+[0,34,68,102,136].map(i=>'<span>'+Number(dates[i].slice(5,7))+'月</span>').join('')+'</div><div class="dots">'+dates.map(d=>B('footprint:'+d,'',S.activity.includes(d)?'active':'',d+(S.activity.includes(d)?' 有创作':' 无创作'))).join('')+'</div><small>活跃 '+dates.filter(d=>S.activity.includes(d)).length+' 天</small></div>'
}
function me(){return title('我的',icon('settings','settings','设置'))+B('profile',avatar()+'<span><h2>'+esc(S.name)+'</h2><small>'+esc(S.bio)+'</small></span>'+I('edit'),'profile')+heat()+line('activityRange','clock','日期与范围','统计明细')+line('favorites','save','我的收藏',[...docs(),...ideas()].filter(x=>x.fav).length)+line('history','clock','历史记录')+line('trash','trash','回收站')+'<hr>'}

function editable(x){if(x.kind==='board')return title(x.project||'自由画布',icon('menu:'+id,'more','更多操作'),true)+'<input id="name" placeholder="无标题" value="'+esc(x.title)+'">';
 return title(x.project||'本机文档',icon('undo','undo','撤销')+icon('redo','redo','重做')+icon('export','exportFile','导出')+B('finish','完成','blue finish')+icon('menu:'+id,'more','更多操作'),true)+'<small class="status">'+I('check',17)+'<span id="status">'+(failed?'未保存':'已保存到本机')+'</span></small><input id="name" placeholder="无标题" value="'+esc(x.title)+'">'
}
function editor(x){
 return editable(x)+toolbar()+'<div id="article" contenteditable="true" role="textbox" aria-label="文档正文" aria-multiline="true">'+richBlocks(x)+'</div><textarea id="paper" placeholder="开始写作…" hidden>'+esc(x.body)+'</textarea><div class="tools">'+B('ai',I('ai',21)+'唤起小折 · 聊聊思路缺口'+next,'helper')+'<div>'+[['heading','标题'],['insert','插入灵感'],['photo','插入图片'],['link','插入链接'],['outline','大纲'],['more','更多']].map(([k,t])=>icon('tool:'+k,k,t)).join('')+'</div></div>'
}
function detail(x){return title('灵感详情',icon('menu:'+id,'more','更多操作'),true)+'<div class="detail">'+art(x)+'<h2>'+esc(x.title)+'</h2><small>'+desc(x)+'</small>'+(x.url?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">打开原始链接 ↗</a>'+B('linkMenu','打开方式','blue'):'')+(x.kind==='audio'?'<audio controls src="'+esc(x.src)+'"></audio>'+line('transcribe','mic','语音转写','本地处理'):'')+(x.kind==='attach'?primary('viewOriginal','打开附件')+B('download','下载文件','blue'):'')+'<div class="memoBubble"><textarea id="memo" rows="1" placeholder="添加一点自己的想法…">'+esc(x.body)+'</textarea></div></div>'+primary('insert','插入文档')+foldLinks(x)+(x.origin&&docs().some(d=>d.id===x.origin)?line('open:'+x.origin,'doc','查看原文档',find(x.origin).title):'')+(x.tag?'<small>'+esc(x.tag)+'</small>':'')+docs().filter(d=>d.id!==x.origin&&(d.foldSourceIds?.includes(x.id)||d.body?.split('\n').includes('@fold:'+x.id))).map(d=>line('jumpRef:'+d.id,'doc',d.title||'无标题','引用了这条灵感')).join('')+line('extract','ai','提取灵感')+line('keywords','ai','提取关键词')+(x.kind==='photo'?line('cropPhoto','photo','裁切与尺寸')+(x.original?line('restorePhoto','undo','恢复原图'):''):line('cover','photo','更换封面'))+(x.kind==='photo'?line('imageAI','ai','分析图片'):'')+line('move','move',x.project||'收集箱')}
function board(x){return '<header class="paperHead boardActions">'+icon('back','back','返回')+'<input id="name" aria-label="画布名称" value="'+esc(x.title)+'" placeholder="自由画布">'+(x.foldKey?'<div class="viewSwitch" role="tablist" aria-label="切换视图"><button type="button" class="on" aria-selected="true">自由</button>'+B('structure:'+x.foldKey,'结构','')+'</div>':'')+'<button data-board="undo" aria-label="撤销">'+I('undo',21)+'</button><button data-board="redo" aria-label="重做">'+I('redo',21)+'</button>'+icon('canvasMenu','more','画布菜单')+'</header><div class="board bg'+([0,1,2].includes(x.bg)?x.bg:0)+(x.grid===false?' plain':'')+'"><canvas></canvas>'+x.notes.map(boardObject).join('')+'</div><div class="boardbar"></div>'}
function search(){return title('全局搜索',icon('filter','filter','筛选范围'),true)+'<div class="search">'+I('search')+'<input id="query" placeholder="搜索标题、正文和备注">'+icon('clear','close','清空')+'</div>'+B('smartFind',I('star',16)+'小折找找','blue smartFind')+'<div id="results"></div>'}
function results(){showSearch()}

let service=null
restoreServices()
function modelPage(){
 const ready=service&&!service.locked
 const summary=ready?service.name||service.host:'选择模型服务'
 const setup=B('configure','<span><small>'+(ready?'当前服务':'小折的模型')+'</small><b>'+esc(summary)+'</b><em>'+(ready?'服务设置':'添加模型服务')+' →</em></span>'+I('cat',94),'foldLead')
 const tasks=jobNames.map((t,i)=>line('assign:'+i,['doc','photo','note','mic','search','camera','docs','idea'][i],t,service?.tasks[i]||'未选择')).join('')
 return title('模型服务','',true)+'<div class="servicePage">'+setup+
 (modelBook.size?line('services','model','管理已保存的服务',modelBook.size+' 个'):'')+line('topic:7','help','如何给小折分配模型？')+
 (ready?line('modelInfo','outline','模型详情')+h('任务分配')+tasks+h('生成设置')+line('prefs','settings','模型参数')+line('failurePrefs','restore','连接失败时',service.noSwitch?'不切换模型':'先询问我')+B('disconnect','断开连接','blue'):'')+
 (modelBook.size&&!ready?'<p class="hint" role="status">已保留服务地址和模型设置。选择已保存的服务，重新输入密钥即可连接。</p>':'')+'</div>'
}
function configure(adding=false,entry=service){
 if(adding)entry=null
 sheet('连接模型服务','<form class="connection">'+'<label>服务名称<input name="label" maxlength="48" value="'+esc(entry?.name||'')+'"></label><label>接口协议<select name="protocol"><option value="compat">OpenAI 兼容</option><option value="custom">自定义服务（兼容请求格式）</option></select></label>'+B('presets','服务商预设','blue')+'<label>接口地址<input name="endpoint" type="url" placeholder="https://example.com/v1" required autocomplete="off"></label><label>API Key<input type="password" spellcheck="false" autocapitalize="off" name="token" autocomplete="off" placeholder="本地服务可留空"></label><button type="button" class="blue reveal">显示密钥</button><small role="status">仅向填写的地址请求模型列表</small>'+primary('submit','测试并连接')+'</form>')
 const form=dlg.querySelector('form'),btn=form.querySelector('.primary'),status=form.querySelector('small')
 btn.type='submit'
 form.elements.endpoint.value=entry?.url||''
 form.elements.protocol.value=entry?.protocol||'compat'
 const advanced=document.createElement('details')
 advanced.innerHTML='<summary>高级设置</summary><label>超时（秒）<input name="seconds" type="number" min="5" max="300" value="'+(entry?.timeout||60)+'"></label><label>模型列表路径<input name="listPath" value="'+esc(entry?.listPath||'/models')+'"></label><label>聊天路径<input name="chatPath" value="'+esc(entry?.chatPath||'/chat/completions')+'"></label><div class="headerRows"></div><button type="button" class="blue">＋ 添加请求头</button>'
 btn.before(advanced)
 const protocol=form.elements.protocol,choices=document.createElement('div')
 choices.className='protocolSwitch'
 choices.innerHTML='<button type="button">OpenAI 兼容</button><button type="button">自定义路径</button>'
 protocol.hidden=true
 protocol.parentElement.after(choices)
 const preset=form.querySelector('[data-act=presets]')
 preset.type='button'
 preset.className='line presetLine'
 preset.innerHTML=I('model',25)+'<b>服务商预设</b><small>选择服务商</small>'+next
 form.prepend(preset)
 const syncProtocol=()=>{
  Array.from(choices.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===protocol.selectedIndex))
  for(const el of [form.elements.listPath,form.elements.chatPath])el.parentElement.hidden=protocol.value!=='custom'
  if(protocol.value==='custom')advanced.open=true
 }
 protocol.onchange=syncProtocol
 Array.from(choices.children).forEach((b,i)=>b.onclick=()=>{protocol.selectedIndex=i;syncProtocol();form.oninput()})
 syncProtocol()
 form.elements.label.placeholder='例如：我的写作助手'
 status.className='connectStatus'
 const key=form.elements.token.parentElement
 key.className='tokenField';key.firstChild.textContent='API 密钥'
 const reveal=form.querySelector('.reveal'),tokenInput=form.elements.token
 tokenInput.placeholder='无需密钥的服务可留空'
 const field=document.createElement('div');field.className='privateEntry'
 key.after(field);field.append(key,reveal)
 const syncReveal=()=>{
  const open=tokenInput.type==='text'
  reveal.innerHTML=layerIcon(open?'hidden':'eye')
  reveal.ariaLabel=reveal.title=open?'隐藏密钥':'显示密钥'
  reveal.setAttribute('aria-pressed',String(open))
 }
 reveal.onclick=()=>{tokenInput.type=tokenInput.type==='password'?'text':'password';syncReveal()}
 syncReveal()

 const protocolLabel=protocol.parentElement
 protocolLabel.className='protocolRow';protocolLabel.after(choices)
 const endpoint=form.elements.endpoint.parentElement
 const group=document.createElement('div');group.className='endpointGroup'
 endpoint.before(group);group.append(endpoint,field)
 const disclosure='密钥不会保存，重新打开或刷新网页后需再填写。'
 status.textContent=disclosure
 const inspect=new MutationObserver(()=>{status.classList.toggle('hasError',status.textContent!==disclosure)})
 inspect.observe(status,{childList:true})
 advanced.after(status)
 const footer=document.createElement('div');footer.className='connectFooter';btn.before(footer);footer.append(btn)


 const addHeader=(key='',value='')=>{
  const el=document.createElement('div');el.className='pair'
  el.innerHTML='<input placeholder="X-Project" aria-label="名称"><input type="password" placeholder="值" aria-label="值"><button type="button" class="blue">移除</button>'
  el.firstChild.value=key;el.children[1].value=value;el.lastChild.onclick=()=>{el.remove();form.oninput()};advanced.querySelector('.headerRows').append(el)
 }
 advanced.lastChild.onclick=()=>addHeader()
 for(const [k,v] of Object.entries(entry?.headers||{}))addHeader(k,v)
 let revision=0
 form.oninput=event=>{
  if(status.textContent!==disclosure)status.textContent=disclosure
  revision++;form.querySelector('.manual')?.remove()
  if(event?.target===form.elements.endpoint){
   preset.querySelector('small').textContent=({'https://api.openai.com/v1':'OpenAI','https://api.deepseek.com/v1':'DeepSeek','http://localhost:11434/v1':'Ollama','http://127.0.0.1:8080/v1':'本机小模型（llama.cpp）'})[form.elements.endpoint.value]||'选择服务商'
   form.elements.token.value=''
   for(const row of advanced.querySelector('.headerRows').children)row.children[1].value=''
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(btn.disabled)return
  const current=revision
  let u
  try{u=new URL(form.elements.endpoint.value)}catch{status.textContent='请填写完整的接口地址';return}
  const token=form.elements.token.value.trim()
  if((u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))||u.username||u.password||u.search||u.hash){status.textContent='请填写 HTTPS 或本机接口地址';return}
  const url=u.href.replace(/\/+$/,'').replace(/\/models$/,'')
  const protocol=form.elements.protocol.value,custom=protocol==='custom'
  const listPath=custom?form.elements.listPath.value.trim():'/models',chatPath=custom?form.elements.chatPath.value.trim():'/chat/completions'
  if(![listPath,chatPath].every(p=>/^\/[a-z0-9_-][a-z0-9_/-]*$/i.test(p))){status.textContent='请检查接口路径';return}
  const timeout=Number(form.elements.seconds.value)||60,headers={}
  for(const row of advanced.querySelector('.headerRows').children){
   const k=row.firstChild.value.trim(),v=row.children[1].value
   if(!/^x-[a-z0-9_-]+$/i.test(k)||/[\r\n]/.test(v)){status.textContent='请求头名称请以 X- 开头';return}
   headers[k]=v
  }
  const connect=ids=>{
   const same=entry?.url===url
   if(entry&&!same)modelBook.delete(entry.url)
   const next=connection(url,u.host,ids,jobNames.map((_,i)=>same&&ids.includes(entry.tasks[i])?entry.tasks[i]:''),token)
   service={...next,...(same?entry:{}),url,host:u.host,tasks:next.tasks,ids,token,headers,timeout,listPath,chatPath,protocol,locked:false,name:form.elements.label.value.trim()||u.host}
   temporaryModel='';rememberService();dlg.close();render()
  }
  form.querySelector('.manual')?.remove()
  btn.disabled=true;btn.textContent='正在连接…'
  try{
   const res=await fetch(url+listPath,{headers:{...headers,...(token?{Authorization:'Bearer '+token}:{})},redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(timeout*1000)})
   if(!res.ok){status.textContent='连接失败，请检查地址和密钥 ('+res.status+')';return}
   const ids=[...new Set((await res.json()).data.map(m=>m.id).filter(v=>typeof v==='string'&&v.trim()))]
   if(!ids.length){status.textContent='服务没有返回可用模型';return}
   if(!dlg.open||!form.isConnected||current!==revision)return
   form.elements.token.value=''
   connect(ids)
  }catch{status.textContent='暂时联系不上呢，请检查接口地址和跨域设置 ^^'}
  finally{btn.disabled=false;btn.textContent='测试并连接'
   if(current===revision&&form.isConnected&&dlg.open&&!form.querySelector('.manual')){
    const manual=document.createElement('button');manual.type='button';manual.className='manual blue';manual.textContent='手动添加模型'
    manual.onclick=()=>ask('手动添加模型','',v=>{connect([v]);service.tasks[0]=v;rememberService();render()})
    footer.prepend(manual)
   }
  }
 }
}

function sub(){if(view==='boards'||view==='templates')return gallery(view==='boards');let x=find(id),all=[...docs(),...ideas()]
 switch(view){
 case 'editor':return window.foldEngine?modernEditor(x):editor(x)
 case 'viewer':return title(x.title||'文档',B('saveOriginal:'+x.id,'保存','blue')+icon('menu:'+x.id,'more','更多操作'),true)+'<div class="docViewer"><div class="pages">正在打开…</div></div>'
 case 'board':return board(x)
 case 'detail':return detail(x)
 case 'groups':return title('灵感分组',B('makegroup','新建分组','blue'),true)+(S.groups.length?groupStrip():none('还没有灵感分组'))
 case 'projects':return title('全部项目',B('createProject','新建项目','blue'),true)+(S.projects.length?'':none('还没有项目'))+S.projects.map(g=>line('project:'+g,'folder',g,docs().filter(d=>d.project===g).length+' 份')).join('')
 case 'project':return projectPage()
 case 'group':return projectPage(true)
 case 'profile':return profilePage()
 case 'favorites':return title('我的收藏',all.some(v=>v.fav)?B('batch:favorites','管理','blue'):'',true)+rows(all.filter(x=>x.fav),'还没有收藏')
 case 'history':return title('历史记录',S.history.some(i=>find(i)&&!find(i).deleted)?icon('manageHistory','more','管理浏览记录'):'',true)+rows(S.history.map(find).filter(x=>x&&!x.deleted),'还没有浏览记录')
 case 'trash':{const items=[...S.docs,...S.ideas].filter(x=>x.deleted);return title('回收站',items.length?B('manageTrash','管理','blue'):'',true)+rows(items,'回收站是空的')+(items.length?'<div class="pair">'+B('recoverAll','全部恢复','blue')+B('purgeAll','清空回收站','danger')+'</div>':'')}
 case 'search':return search()
 case 'alerts':return notifyPage()
 case 'settings':return title('设置','',true)+h('外观与编辑')+line('theme','settings','深色模式',S.theme==='dark'?'开':'关')+line('size','heading','编辑器字号',S.size+' px')+line('defaultFolder','folder','默认保存位置',S.projects.includes(S.destination)?S.destination:'本机文档')+h('服务与数据')+line('serviceHub','tools','桌面引擎连接')+line('managePacks','folder','资源管理')+line('models','model','模型服务',service?'已配置':'未配置')+line('backup','backup','数据与备份')+h('引导与帮助')+line('tips','idea','小折提示',S.tipsOff?'关':'开')+line('tipsReset','clock','重新显示功能提示')+line('help','help','使用帮助')+line('about','home','关于折页')
 case 'models':return modelPage()
 case 'backup':return title('数据与备份',B('range','导出范围','blue'),true)+h('本机存储')+'<p>'+docs().length+' 份文档　'+ideas().length+' 条灵感</p>'+line('backupfile','backup','导出备份','JSON')+line('restore','restore','从备份恢复')+line('backups','clock','备份记录')+'<p class="hint">当前数据暂且只在本机，建议定期保存备份!^^</p>'
 case 'tools':return title('文件工具',B('conversions','转换记录','blue'),true)+fileOptions()+(service?line('ocr','camera','文字识别','视觉模型'):'')+h('文档导入')+line('importtext','attach','导入文档正文','文本、Office、PDF')
 default:return aboutFold()
 }}
let renderToken=0
function render(direction=1,compat=false){
 const token=++renderToken
 motion.before();retireEditor();document.body.classList.remove('writing');
 document.documentElement.dataset.theme=S.theme
 document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
 document.documentElement.style.setProperty('--size',S.size+'px')
 document.body.dataset.page=view;document.onselectionchange=null
 document.body.classList.toggle('sub',!labels[view]||selecting)
 document.title=(labels[view]||find(id)?.title||'折页')+' · FOLD'
 if(!nav.childElementCount)nav.innerHTML=['home','idea','new','docs','me'].map(k=>k==='new'?B('new',I('add',31)+'<span>新建</span>','plus','新建'):B(k,'<i>'+I(k,26)+I(k+'On',26)+'</i><span>'+labels[k]+'</span>')).join('')
 for(const link of nav.querySelectorAll('button:not(.plus)')){
  const active=link.dataset.act===view
  link.classList.toggle('on',active)
  if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current')
 }
 sidebar()
 if(view==='editor'&&!window.foldEngine&&!compat){
  main.innerHTML=title('正在打开文档…','',true)
  motion.after(direction)
  loadLibrary('editor').then(()=>{
   if(token!==renderToken)return
   render(direction)
   if(!find(id)?.title)$('#name')?.focus()
  },()=>{
   if(token!==renderToken)return
   render(direction,true)
   if(!find(id)?.title)$('#name')?.focus()
   toast('编辑器未下载，已使用兼容模式')
  })
  return
 }
 main.innerHTML=({signup:signupPage,home,idea,docs:documents,me,intro:welcome,guide:welcome,custom:pinPage}[view]||sub)()
 syncNotifications()
 if(view==='custom')wirePins()
 if(view==='detail'){const memo=$('#memo');memo.oninput=()=>{memo.style.height='auto';memo.style.height=memo.scrollHeight+'px'};memo.oninput()}
 if(view==='search'){$('#query').value=searchText;results();if(direction>0&&!searchText)$('#query').focus({preventScroll:true})}
 if(view==='editor'){
  const x=find(id),body=$('#article')
  body.style.textAlign=['left','center','right'][x.align]||'left'
  body.style.color=['inherit','var(--blue)','var(--muted)'][x.ink]||'inherit'
  body.style.lineHeight=$('#paper').style.lineHeight=String(Number(S.leading)||1.8)
  try{if(window.foldEngine)setupEditor(x);else bindRich(x)}catch(err){console.error(err);retireEditor();main.innerHTML=editor(x);bindRich(x);toast('已使用兼容编辑模式')}
  if(resuming&&x.cursor&&x.cursor.at>0&&direction>0&&!x.body.startsWith('@fold:')&&x.cursor.writing){if(editorSession&&x.cursor.pos)editorSession.commands.setTextSelection(x.cursor.pos);else body.position(x.cursor.at);getSelection().anchorNode?.parentElement?.scrollIntoView({block:'nearest'})}
 }
 resuming=false
 if(view==='viewer')mountFileViewer(find(id),main.querySelector('.docViewer .pages'))
 if(view==='board')document.querySelectorAll('.sticky').forEach((n,i)=>{let p=find(id).notes[i];n.style.left=p.x+'%';n.style.top=p.y+'px'});if(view==='board'){paintBoard(find(id));for(const pic of main.querySelectorAll('.board img'))pic.onload=()=>{if(pic.isConnected)paintBoard(find(id))}}
 motion.after(direction);enhancePage()
}
let resuming=false
function openItem(x){resuming=view==='home';if(!x)return toast('原件已移除');if(x.deleted)return menu(x);S.history=[x.id,...S.history.filter(i=>i!==x.id)].slice(0,100);if(S.docs.includes(x))S.last=x.id;persist();go(S.docs.includes(x)?(x.kind==='board'?'board':x.kind==='attach'?'viewer':'editor'):'detail',x.id)}
function fresh(kind,title='',body='',refs=[],foldSourceIds){let x={kind,foldSourceIds,title,body,edited:date(),refs:structuredClone(refs),notes:[],project:view==='project'?id:S.projects.includes(S.destination)?S.destination:'',time:'刚刚',id:uid()};S.docs.unshift(x);openItem(x);persist(true);if(!title)$('#name')?.focus()}
function capture(kind,title,extra={},insert=false){let x={id:uid(),kind,title,edited:date(),time:'刚刚',body:'',project:'',...extra};if(insert){const d=find(typeof insert==='string'?insert:id);if(!d||d.deleted||d.kind!=='doc')return toast('文档已关闭，请重新插入');x.attachment=true;dlg.close();return putRef(d,x)}S.ideas.unshift(x);persist(true);dlg.close();if(kind==='audio')return go('detail',x.id);{go('idea','',true);toast('先帮你收起来啦！^^')}}
function putRef(d,x){
 d.refs??=[]
 if(!d.refs.some(v=>v.id===x.id))d.refs.push(structuredClone(x))
 const paper=view==='editor'&&id===d.id?$('#paper'):null
 if(paper&&editorSession)return insertReference(d,x)
 const at=paper?paper.selectionEnd:d.body.length
 const head=d.body.slice(0,at),tail=d.body.slice(at)
 const marker=(head&&!head.endsWith('\n')?'\n':'')+'@fold:'+x.id+'\n'
 if(!paper&&d.content&&d.plain===d.body){
  checkpoint(d,true)
  d.content=structuredClone(d.content)
  d.content.content.push({type:'foldRef',attrs:{key:x.id}})
  d.plain=d.body=foldText(d.content)
 }else d.body=head+marker+tail
 d.time='刚刚';persist(true)
 if(!paper)return openItem(d)
 render()
 const line=[...main.querySelectorAll('.reference')].filter(v=>v.dataset.act==='source:'+x.id)[head.split('@fold:'+x.id).length-1]
 line?.scrollIntoView({block:'nearest'})
 motion.play(line,[{opacity:.25,scale:.96},{opacity:1,scale:1}],270)
}
function menu(x){sheet(x.title||'无标题',x.deleted?line('recover:'+x.id,'clock','恢复')+line('purge:'+x.id,'trash','永久删除'):line('pinItem:'+x.id,'home',x.pinned?'取消置顶':'置顶到工作台')+line('rename:'+x.id,'edit','重命名')+line('fav:'+x.id,'save',x.fav?'取消收藏':'加入收藏')+line('moveto:'+x.id,'folder',S.docs.includes(x)?'移动到项目':'移动分组')+(x.kind==='doc'&&view!=='editor'?line('exportDoc:'+x.id,'exportFile','导出文档'):x.kind==='attach'?line('saveOriginal:'+x.id,'attach','保存原件'):x.kind!=='doc'?line('copy:'+x.id,'note','复制内容'):'')+'<hr>'+(view==='history'?line('omit:'+x.id,'clock','从历史记录移除'):line('delete:'+x.id,'trash','移入回收站')))}

function chooseFile(accept,cb,camera){file.value='';if(accept)file.accept=accept;else file.removeAttribute('accept');if(camera)file.setAttribute('capture','environment');else file.removeAttribute('capture');file.onchange=async()=>{let f=file.files[0];if(!f)return;try{await cb(f)}catch{alertLog('导入失败','请检查文件格式和读取权限。',accept===documentAccept?'importtext':'tools');toast('文件读取失败，请检查格式')}};file.click()}
function media(f,kind,name,ins){const target=ins?id:false;let r=new FileReader;r.onload=()=>capture(kind,name,{src:r.result},target);r.readAsDataURL(f)}
function download(url,name){if(window.foldNative&&/^(data|blob):/.test(url))return fetch(url).then(r=>r.blob()).then(b=>window.foldNative.save(b,name)).catch(()=>toast('无法保存文件'));let a=document.createElement('a');a.href=url;a.download=name;a.click()}
function blob(data,name){
 const type=outputMime(name)
 const bytes=new Blob([data],{type})
 if(window.foldNative)return window.foldNative.save(bytes,name)
 const url=URL.createObjectURL(bytes);download(url,name);setTimeout(()=>URL.revokeObjectURL(url),60000)
}
function write(focus=true){if(focus)$('#article')?.restore()}
function changed(){let x=find(id);x.edited=date();x.days=[...new Set([...(x.days||[]),date()])].slice(-140);x.time='刚刚';if(S.docs.includes(x)){S.docs=[x,...S.docs.filter(v=>v!==x)];S.last=id}if($('#status'))$('#status').textContent='保存中…';persist(true)}
document.addEventListener('input',e=>{let n=e.target;if(n.id==='paper')find(id).cursor={at:n.selectionEnd,scroll:n.scrollTop,writing:true};if(n.id==='quick')setDraft(n.value);if(n.id==='query'){searchText=n.value;results()};if(n.id==='name'&&view==='board')return;if(['paper','name','memo'].includes(n.id)){checkpoint(find(id));find(id)[n.id==='name'?'title':'body']=n.value;changed()}if(n.dataset.line){let x=find(id);checkpoint(x);let a=x.body.split('\n');a[n.dataset.line]=a[n.dataset.line].replace(/^\[.\]/,n.checked?'[x]':'[ ]');x.body=a.join('\n');$('#paper').value=x.body;changed()}})
function valid(s){
 if(!s||s.version!==1||!Array.isArray(s.docs)||!Array.isArray(s.ideas)||!['projects','groups','history','activity'].every(k=>Array.isArray(s[k])&&s[k].every(v=>typeof v==='string'))||typeof s.name!=='string'||!Number.isFinite(s.size))return false
 let safe=x=>x&&/^[\w-]+$/.test(x.id)&&typeof x.title==='string'&&typeof x.body==='string'&&['text','link','sun','type','audio','photo','attach','palette','doc','board'].includes(x.kind)&&(!x.url||/^https?:\/\//i.test(x.url)&&new URL(x.url))&&(!x.src||x.src.startsWith('data:'))
 const safeNote=n=>n&&Number.isFinite(n.x)&&Number.isFinite(n.y)&&(!n.folded||(Array.isArray(n.folded.items)&&n.folded.items.every(item=>item&&Number.isFinite(item.dx)&&Number.isFinite(item.dy))))
 const safeBoard=x=>x.kind!=='board'||(Array.isArray(x.notes)&&x.notes.every(safeNote)&&(!x.inkLayers||Array.isArray(x.inkLayers))&&(!x.strokes||Array.isArray(x.strokes)))
 const safeWork=w=>!w||(typeof w==='object'&&Array.isArray(w.blocks)&&Array.isArray(w.refs)&&w.refs.every(safe)&&(!w.board||safeBoard(w.board)))
 if(s.foldDrafts!==undefined&&(!Array.isArray(s.foldDrafts)||!s.foldDrafts.every(safeWork)))return false
 return [...s.docs,...s.ideas].every(x=>safe(x)&&(!x.refs||x.refs.every(safe))&&safeBoard(x)&&safeWork(x.work))
}

const picklist=(xs,act)=>xs.map(x=>line(act+':'+x.id,x.kind==='sun'?'photo':Object.hasOwn(icons,x.kind)?x.kind:'note',x.title||'无标题')).join('')||none('还没收集过呢')
let pending
function targets(xs){chosen=xs;let doc=S.docs.includes(find(xs[0]));sheet(doc?'移动到项目':'移动分组',line('newTarget:'+(doc?'doc':'idea'),'project',doc?'新建项目':'新建分组')+[...doc?S.projects:S.groups,''].map(g=>line('movegroup:'+g,'folder',g||(doc?'本机文档':'收集箱'))).join(''))}
async function act(raw){
 let [a,...tail]=raw.split(':'),p=tail.join(':'),x=find(p),cur=find(id)
 if(modelExtras(a,p)||studioAction(a,p)||extraUI(a,p)||shellAction(a,p)||interceptEditor(a,p))return
 if(labels[a])return go(a,'',true)
 if(['groups','projects','search','tools','alerts','favorites','history','trash','backup','settings','models','about'].includes(a))return go(a)
 const handled=extraAction(a,p,cur);if(handled!==false)return handled
 if(a==='boardTool')return boardTool(cur,p)
 if(a==='convertFile')return fileFlow(p)
 switch(a){
 case 'jumpTasks':dlg.close();return main.querySelector('[data-act="assign:0"]')?.scrollIntoView({block:'center'})
 case 'managePacks':return managePacks()
 case 'serviceHub':return serviceHub()
 case 'configure':return configure()

 case 'disconnect':return sheet('断开模型服务？','<p>这次连接的密钥和设置会清除，文档和灵感都会保留 ^^</p>'+primary('disconnectNow','断开连接'))
 case 'disconnectNow':if(service){service.token='';service.headers={};service.locked=true;rememberService()}temporaryModel='';service=null;dlg.close();return render()
 case 'assign':return modelPicker(+p)
 case 'setmodel':{
  const prev=service.tasks[tail[0]],next=['',...service.ids][tail[1]]
  const apply=()=>{service.tasks[tail[0]]=next;rememberService();dlg.close();render()}
  if(!prev||prev===next)return apply()
  sheet('切换模型？','<p>'+esc(prev)+' → '+esc(next||'未选择')+'</p>'+primary('switchModel','确认切换'))
  dlg.querySelector('.primary').onclick=e=>{e.stopPropagation();apply()};return
 }
 case 'new':return create()
 case 'cancel':cancelLayer();return
 case 'back':return back()
 case 'submit':return
 case 'tab':{
  if(tab===+p)return
  tab=+p;remember()
  const anchor=main.querySelector('.tabs'),temp=document.createElement('template')
  temp.innerHTML=view==='idea'?idea():documents()
  const fresh=temp.content.querySelector('.tabs')
  if(!anchor||!fresh)return render()
  Array.from(anchor.children).forEach((el,i)=>el.classList.toggle('on',i===tab))
  motion.filterChanged()
  while(anchor.nextSibling)anchor.nextSibling.remove()
  while(fresh.nextSibling)anchor.parentNode.append(fresh.nextSibling)
  return
 }

 case 'jumpRef':{
  const key=id
  openItem(x)
  requestAnimationFrame(()=>[...main.querySelectorAll('.reference')].find(el=>el.dataset.act==='source:'+key)?.scrollIntoView({block:'center'}))
  return
 }
 case 'open':if(view==='search')keepQuery();return openItem(x)
 case 'menu':return menu(x)
 case 'quick':{let s=$('#quick').value.trim();if(s)setDraft('');return s?capture('text',s):toast('想到了什么？^^')}
 case 'blank':return fresh('doc')
 case 'canvas':return openBoards()
 case 'createProject':return ask('新建项目','',g=>{if(S.projects.includes(g))return toast('已经有这个项目啦');S.projects.unshift(g);persist(true);go('project',g)},'项目名称')
 case 'project':case 'group':return go(a,p)
 case 'makegroup':return ask('新建分组','',g=>{if(!S.groups.includes(g))S.groups.unshift(g);persist();render()},'分组名称')
 case 'select':if(selecting){history.back();return}selecting=true;chosen=[];pushMode('select');render();return
 case 'pick':chosen=chosen.includes(p)?chosen.filter(v=>v!==p):[...chosen,p];break

 case 'source':if(cur?.refs?.find(v=>v.id===p&&v.attachment&&v.kind==='photo'))return photoTools(cur,p);if(x&&!x.deleted)return openItem(x);{const v=cur.refs?.find(v=>v.id===p);if(!v)return toast('找不到这份素材');return sheet(v.attachment?'文档附件':'摘录',art(v)+(v.url?'<a href="'+esc(v.url)+'" target="_blank" rel="noopener noreferrer">打开链接</a>':'')+(v.attachment?primary('collectAttachment:'+p,'存为灵感'):''))}
 case 'collectAttachment':{const v=cur.refs.find(v=>v.id===p);if(v&&!ideas().some(n=>n.id===p)){S.ideas.unshift({...v,attachment:false,origin:id,time:'刚刚'});persist(true)}dlg.close();return toast('收进灵感箱啦 ^^')}
 case 'related':return sheet('相关灵感',picklist(ideas(),'open'))
 case 'insert':return sheet('插入文档',line('withDoc','doc','新建文档')+picklist(docs().filter(d=>d.kind==='doc'),'put'))
 case 'withDoc':return fresh('doc',cur.title,'@fold:'+cur.id,[cur])
 case 'put':return putRef(x,cur)
 case 'ref':dlg.close();return putRef(cur,x)
 case 'photo':case 'camera':case 'attach':return chooseFile(a==='attach'?'*/*':'image/*',f=>media(f,f.type.startsWith('image/')?'photo':'attach',f.name,p==='insert'),a==='camera')
 case 'download':return cur.kind==='attach'?saveAttachment(cur):download(cur.src,cur.title)
 case 'link':return linkEntry(null,p==='insert')
 case 'mic':return captureVoice()
 case 'docmenu':return sheet('文档管理',line('batch:docs','check','批量管理')+line('blank','doc','空白文档')+line('createProject','project','新建项目')+line('tools','tools','文件工具')+line('trash','trash','回收站'))
 case 'rename':{
  let original=x.title
  ask('重命名',original,s=>{
   const item=find(p)
   if(item.kind==='attach'&&fileSuffix(item.title)!==fileSuffix(s))return confirmFormatChange(item,s)
   item.title=s;persist();render()
  },'',s=>{
   const item=find(p)
   if(!item||item.deleted)return '内容已删除，无法改名'
   if(item.kind==='attach'&&(!/\.[a-z0-9]{1,12}$/i.test(s)||/[\\\/]/.test(s)))return '请填写文件名和后缀，例如 笔记.md'
   if(item.kind==='attach'&&fileSuffix(item.title)!==fileSuffix(s)&&!formatRoute(item.title,s))return '暂不支持此转换。可选后缀：'+(formatTargets(item.title)||'无，请保留原后缀')
   if(item.title!==original&&item.title!==s){
    original=item.title
    return '其他窗口已改为「'+original+'」，再次点击完成将覆盖该名称'
   }
  })
  if(x.kind==='attach')dlg.querySelector('form').dataset.convert='1'
  return
 }
 case 'copy':{let text=x.kind==='board'?x.notes.map(n=>n.t).join('\n\n'):[x.url||x.title,x.body].filter(Boolean).join('\n');if(!text){dlg.close();return toast('还没有可复制的内容')}try{await navigator.clipboard.writeText(text);dlg.close();toast('已复制')}catch{sheet('手动复制','<textarea readonly>'+esc(text)+'</textarea>');dlg.querySelector('textarea').select()}return}
 case 'omit':{const at=S.history.indexOf(p);if(at<0)return;S.history.splice(at,1);updateLocal();offerUndo('已移除记录',()=>{if(!S.history.includes(p)&&find(p))S.history.splice(at,0,p)});return}
 case 'fav':{const before=x.fav;x.fav=!before;updateLocal();offerUndo(x.fav?'已收藏':'已取消收藏',()=>{const item=find(p);if(item)item.fav=before});return}
 case 'moveto':return targets([p])
 case 'move':return selecting&&!chosen.length?toast('先选几条灵感吧'):targets(selecting?chosen:[id])

 case 'delete':case 'remove':if(a==='remove'&&!chosen.length)return toast('先选几条灵感吧');return sheet('移入回收站？',primary('confirm:'+(a==='delete'?p:chosen.join(',')),'移入回收站'))
 case 'confirm':{const items=p.split(',').map(find).filter(Boolean);items.forEach(x=>x.deleted=Date.now());selecting=false;chosen=[];persist();dlg.close();if(cur?.deleted){if(history.state?.layer&&routeKey>0){history.replaceState({...history.state,layer:false},'');history.go(-2)}else back();return}render();offerUndo('已移入回收站',()=>items.forEach(x=>delete x.deleted));return}

 case 'purge':return sheet('永久删除？','<p>这次我也找不回来了，文档里的摘录会保留哦</p>'+primary('erase:'+p,'永久删除'))
 case 'erase':S.docs=S.docs.filter(v=>v!==x);S.ideas=S.ideas.filter(v=>v!==x);break
 case 'askclear':return sheet('清空浏览记录？','<p>文档和灵感我都会留着哦 ^^</p>'+primary('clearhistory','清空记录'))
 case 'clearhistory':S.history=[];break
 case 'clear':searchText='';$('#query').value='';results();$('#query').focus();return
 case 'filter':return sheet('搜索范围',['全部','文档','灵感'].map(t=>line('scope:'+t,'filter',t,scope===t?'✓':'')).join(''))
 case 'scope':scope=p;dlg.close();return results()

 case 'theme':S.theme=S.theme==='light'?'dark':'light';break
 case 'size':return ask('编辑器字号',String(S.size),s=>{S.size=Math.max(14,Math.min(28,+s||16));persist();render()})

 case 'restore':return act('showBackup')

 case 'originalFile':return chooseFile('',saveOriginal)
 case 'saveOriginal':return saveAttachment(x)
 case 'viewOriginal':return openOriginal(cur)
 case 'importtext':return chooseFile(documentAccept,importDocument)
 case 'pickpdf':case 'picktext':return sheet('选择文档',picklist(docs().filter(v=>v.kind==='doc'),a==='pickpdf'?'saveTextPdf':'txt'))
 case 'finish':if(cur?.cursor)cur.cursor.writing=false;persist();dlg.close();render();return;case 'export':case 'exportDoc':{const tid=a==='exportDoc'?p:id;return sheet('导出',(a==='export'?line('exportPreview','doc','预览'):'')+line('md:'+tid,'doc','导出 Markdown','.md')+line('docx:'+tid,'doc','导出 Word','.docx')+line('saveTextPdf:'+tid,'doc','下载 PDF','仅文字')+line('txt:'+tid,'note','导出纯文本','.txt')+line('pdf:'+tid,'send','打印文档')+(a==='export'?line('share','send','分享方式'):''))}
 case 'md':{dlg.close();const content='# '+(x.title||'无标题')+'\n\n'+(x.body||'').replace(/@fold:([\w-]+)/g,(_,key)=>x.refs?.find(r=>r.id===key)?.title||'');return blob(content,outputName(x.title,'md'))}
 case 'docx':{dlg.close();const content='# '+(x.title||'无标题')+'\n\n'+(x.body||'').replace(/@fold:([\w-]+)/g,(_,key)=>x.refs?.find(r=>r.id===key)?.title||'');try{const data=await toWord(content);const name=outputName(x.title,'docx');blob(data,name);toast('已生成 '+name)}catch(err){toast(err.user||'Word 生成失败')}return}
 case 'txt':dlg.close();return blob(x.body.replace(/@fold:([\w-]+)/g,(_,key)=>x.refs?.find(r=>r.id===key)?.title||''),outputName(x.title,'txt'))
 case 'saveTextPdf':{
  const name=outputName(x.title||'文档','pdf')
  const body=(x.body||'').replace(/@fold:([\w-]+)/g,(_,key)=>x.refs?.find(r=>r.id===key)?.title||'')
  try{const data=await textPages([x.title,body].filter(Boolean).join('\n\n'));blob(data,name);toast('已生成 '+name)}catch(err){toast(err.user||'PDF 生成失败')}return
 }
 case 'pdf':dlg.close();if(view!=='editor'||id!==p)openItem(x);render();await Promise.all([...main.querySelectorAll('img')].map(im=>im.decode().catch(()=>{})));return window.print()
 case 'foldback':{let n=$('#paper'),s=n.value.slice(n.selectionStart,n.selectionEnd);if(!s.trim())s=cur.body.split('\n').find(v=>v.trim()&&!v.startsWith('@fold:'))||'';return ask('折回灵感',s,v=>{S.ideas.unshift({id:uid(),kind:'text',title:v,body:'',origin:id,project:'',time:'刚刚'});persist(true);toast('收进灵感箱啦！^^')},'摘录一段文字')}case 'undo':case 'redo':if(view==='board')return toast('直接拖动便签调整位置');return $('#article').historyStep(a)
 case 'tool':if(p==='insert')return sourceSheet('ref');if(p==='photo'||p==='link')return act(p+':insert');if(p==='more')return documentTools();if(p==='heading')return act('format');if(p==='outline')return sheet('文档大纲',cur.body.split('\n').map((s,i)=>s.startsWith('## ')?line('goto:'+i,'heading',s.slice(3)):'').join('')||'还没有标题');write();document.execCommand('insertText',false,'\n## ');return
 case 'goto':dlg.close();write();{let offset=cur.body.split('\n').slice(0,+p).join('\n').length+(+p?1:0);$('#article').position(offset);getSelection().anchorNode?.parentElement?.scrollIntoView({block:'center'})}return
 case 'note':if(cur.notes[p]?.source&&find(cur.notes[p].source)&&!find(cur.notes[p].source).deleted)return openItem(find(cur.notes[p].source));return noteFont(cur,p)
 }
 dlg.close();persist();render()
}
dlg.addEventListener('close',()=>{if(!dlg.open)recorderUI?.dispose()})
document.addEventListener('click',e=>{
 if(e.target===dlg){let r=dlg.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)return cancelLayer()}
 let b=e.target.closest('[data-act]');if(b){if(b.dataset.act==='submit'||Date.now()<last)return;act(b.dataset.act).catch(err=>{console.error(err);toast('操作没完成，请检查权限和文件')});return}
 
})
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing&&view==='profile'&&!dlg.open&&e.target?.matches?.('#nickname,#signature')){e.preventDefault();act('saveProfile');return}
 if(e.key==='Escape'&&!dlg.open){if($('.workPanel'))act('hidePanel');else if(selecting)history.back();else if(view==='editor'&&document.body.classList.contains('writing'))act('finish');else if(history.state?.depth)back()}
})


// Fold motion. Retargetable damped oscillator adapted from 形与界限 / deck-physics.js.
const motion=(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),mobile=matchMedia('(max-width:699px)')
 const ease='cubic-bezier(.2,.8,.22,1)',pop='cubic-bezier(.22,1.44,.36,1)'
 const quiet=()=>reduced.matches||document.hidden
 const animations=new Set()
 function play(el,frames,duration,delay=0,easing=ease){
  if(!el||quiet())return
  const a=el.animate(frames,{duration,delay,easing,fill:'backwards'})
  animations.add(a);a.onfinish=a.oncancel=()=>animations.delete(a)
  return a
 }
 function spring(paint,omega=24,z=.82){
  let x=0,v=0,target=0,frame=0,time=0,end
  function stop(){cancelAnimationFrame(frame);frame=0;end=null}
  function settle(){let fn=end;stop();x=target;v=0;paint(x,v);fn?.()}
  function step(t){
   const dt=Math.min(.05,Math.max(0,(t-time)/1000));time=t
   const d=omega*z,w=omega*Math.sqrt(1-z*z),a=x-target,b=(v+d*a)/w
   const c=Math.cos(w*dt),s=Math.sin(w*dt),e=Math.exp(-d*dt),u=a*c+b*s
   x=target+e*u;v=e*(w*(b*c-a*s)-d*u)
   // Stop at the target from either direction, including an interrupted close.
   const reached=a>0?x<=target+.5:a<0?x>=target-.5:Math.abs(x-target)<.5
   if(quiet()||(end&&reached)||(Math.abs(v)<4&&Math.abs(x-target)<.4))return settle()
   paint(x,v);frame=requestAnimationFrame(step)
  }
  return {stop,settle,get x(){return x},set(n,speed=0){stop();target=x=n;v=speed;paint(x,v)},
   to(n,done){target=n;end=done;if(quiet())return settle();if(!frame){time=performance.now();frame=requestAnimationFrame(step)}}}
 }
 let prev='',key='',oldTab=0,bar,drag,leaving=false,oldRows=new Map(),picked=[],scroll=0
 const underline=spring((x,v)=>{if(bar){bar.style.translate=x+'px 0';bar.style.scale=(1+Math.min(.65,Math.abs(v)/1500))+' 1'}},25,.78)
 function marker(instant){
  const box=main.querySelector('.tabs'),on=box?.querySelector('.on')
  if(!on){bar=null;underline.stop();return}
  bar=box.querySelector('i')||document.createElement('i');if(!bar.isConnected)box.append(bar)
  const x=on.offsetLeft+on.offsetWidth/2-10
  if(instant)underline.set(x);else{bar.style.translate=underline.x+'px 0';underline.to(x)}
 }
 function before(){
  scroll=scrollY;oldRows.clear()
  if(quiet())return
  if(prev&&(prev!==view||key!==id||oldTab!==tab)){
   const box=main.getBoundingClientRect(),items=[]
   for(const n of main.children){
    if(n.hidden||n.matches('footer,.tools,.board')||prev===view&&key===id&&n.matches('header,.tabs'))continue
    const r=n.getBoundingClientRect()
    if(r.bottom<0||r.top>innerHeight)continue
    items.push([n,r,getComputedStyle(n).opacity])
   }
   ghost?.remove()
   if(items.length){
    ghost=document.createElement('main')
    ghost.className='outgoing';ghost.inert=true;ghost.setAttribute('aria-hidden','true')
    ghost.style.cssText='inset:'+box.y+'px auto auto '+box.x+'px!important;width:'+box.width+'px;height:'+box.height+'px'
    for(const [n,r,op] of items){
     const c=n.cloneNode(true)
     c.style.cssText+=';position:absolute;top:'+(r.y-box.y)+'px;left:'+(r.x-box.x)+'px;width:'+r.width+'px;margin:0;opacity:'+op
     for(const item of [c,...c.querySelectorAll('[id]')])item.removeAttribute('id')
     ghost.appendChild(c)
    }
    document.body.appendChild(ghost)
   }
  }
  if(prev!==view)return
  for(const b of main.querySelectorAll('.entry,.card')){
   const r=b.getBoundingClientRect()
   if(r.bottom>0&&r.top<innerHeight)oldRows.set(b.dataset.act.split(':')[1],r)
  }
 }
 function after(direction){
  const changed=prev!==view||key!==id,switched=!changed&&oldTab!==tab
  const root=Object.keys(labels),cross=root.includes(prev)&&root.includes(view)
  const sign=switched?Math.sign(tab-oldTab):cross?Math.sign(root.indexOf(view)-root.indexOf(prev)):direction
  marker(changed||!bar);exitPage(sign,cross||switched)
  if(!quiet()){
   if(changed||switched){
    const nodes=[...main.children].filter(n=>!n.hidden&&!n.matches('.tools,footer')&&(!switched||!n.matches('header,.tabs')))
    const dx=prev?sign*(cross||switched?12:24):0
    const visible=nodes.filter(el=>{const r=el.getBoundingClientRect();return r.top<=innerHeight+scroll&&r.bottom>=0})
    for(const el of visible)play(el,[{opacity:.08,translate:dx+'px '+(prev?'0':'10px')},{opacity:1,translate:'0 0'}],switched?180:220)
    if(changed&&cross){
     for(const img of nav.querySelectorAll('i img'))for(const anim of img.getAnimations())anim.cancel()
     play(nav.querySelector('.on i img:last-child'),[{scale:'.8',rotate:'-7deg'},{scale:'1.13',rotate:'3deg',offset:.5},{scale:'1',rotate:'0deg'}],310)
     play(main.querySelector('.hero>.ico'),[{translate:'0 5px'},{translate:'0 0'}],290)
     play(main.querySelector('.tools'),[{translate:'0 14px',opacity:0},{translate:'0 0',opacity:1}],260,35)
    }
   }else{
    const measured=[...main.querySelectorAll('.entry,.card')].map(b=>[b,b.dataset.act.split(':')[1],b.getBoundingClientRect()]).filter(([, ,r])=>r.top<=innerHeight&&r.bottom>=0)
    for(const [b,k,r] of measured){
     const was=oldRows.get(k)
     if(was&&Math.abs(was.top-r.top)>3&&Math.abs(was.top-r.top)<innerHeight*.8)
      play(b.closest('.row')||b,[{translate:(was.left-r.left)+'px '+(was.top-r.top)+'px'},{translate:'0 0'}],300)
     if(!was)play(b,[{scale:'.96',opacity:.6},{scale:'1',opacity:1}],240,0,pop)
     if(chosen.includes(k)&&!picked.includes(k))play(b.querySelector('u'),[{scale:'.45'},{scale:'1'}],260,0,pop)
    }
   }

  }
  prev=view;key=id;oldTab=tab;picked=chosen.slice()
 }
 let lastShade=''
 const panel=spring(y=>{
  const h=Math.max(1,panelHeight),f=Math.min(1,Math.max(0,y/h))
  dlg.style.transform=mobile.matches?'translate3d(0,'+y+'px,0)':'translate3d(0,'+(f*20)+'px,0) scale('+(1-f*.05)+')'
  dlg.style.opacity=mobile.matches?'1':String(1-f)
  const shade=(.38*(1-f)).toFixed(3)
  if(shade!==lastShade){lastShade=shade;dlg.style.setProperty('--shade',shade);document.documentElement.style.setProperty('--sheet-depth',(1-f).toFixed(3))}
 },28,.85)
 let panelHeight=1,heightTween
 function reset(){heightTween?.cancel();
  drag=null;leaving=false;lastShade='';panel.stop()
  dlg.style.removeProperty('transform');dlg.style.removeProperty('opacity');dlg.style.removeProperty('--shade');dlg.style.removeProperty('will-change')
  document.documentElement.classList.remove('sheet-open');document.documentElement.style.removeProperty('--sheet-depth')
 }
 function open(was,oldHeight,dir=1){
  dlg.classList.remove('released');if(!dlg.open)dlg.showModal()
  heightTween?.cancel();drag=null;leaving=false
  if(!was){
   document.documentElement.classList.add('sheet-open')
   panelHeight=dlg.offsetHeight;lastShade=''
   dlg.style.willChange='transform'
   panel.set(quiet()?0:panelHeight)
   panel.to(0,()=>dlg.style.removeProperty('will-change'))
  }else{
   if(panel.x){panelHeight=dlg.offsetHeight;panel.set(0)}
   dlg.style.removeProperty('will-change')
   let n=0
   for(const child of dlg.children){if(n++>=10)break;play(child,[{transform:'translate3d('+(dir*10)+'px,0,0)',opacity:.55},{transform:'translate3d(0,0,0)',opacity:1}],135)}
  }
 }
 function dismiss(speed=0){
  if(!dlg.open||leaving)return
  panelHeight=dlg.offsetHeight;leaving=true;drag=null
  panel.set(panel.x,Math.max(0,Math.min(speed,2200)))
  panel.to(panelHeight,()=>{dlg.classList.add('released');dlg.close();reset()})
 }
 dlg.addEventListener('cancel',e=>{e.preventDefault();cancelLayer()})
 dlg.addEventListener('close',()=>{if(!dlg.open)reset()})
 dlg.addEventListener('pointerdown',e=>{
  if(!e.target.closest('header')&&e.clientY>dlg.getBoundingClientRect().top+24)return
  if(!mobile.matches||!e.isPrimary||e.button!==0||e.target.closest('button,input,textarea,select')||(!leaving&&(e.clientY<dlg.getBoundingClientRect().top||e.clientY>dlg.getBoundingClientRect().top+75||dlg.scrollTop>0)))return
  if(leaving&&e.clientY<dlg.getBoundingClientRect().top-100)return
  panelHeight=dlg.offsetHeight;leaving=false;panel.stop();drag={id:e.pointerId,start:e.clientY-panel.x,y:e.clientY,t:e.timeStamp,v:0}
  dlg.setPointerCapture(e.pointerId)
 })
 function move(e){
  if(!drag||e.pointerId!==drag.id)return
  const delta=e.clientY-drag.start,dt=e.timeStamp-drag.t
  if(dt>0)drag.v=drag.v*Math.exp(-dt/40)+1000*(e.clientY-drag.y)/dt*(1-Math.exp(-dt/40))
  drag.t=e.timeStamp;drag.y=e.clientY
  panel.set(delta<0?-14*(1-Math.exp(delta/65)):delta,drag.v)
 }
 dlg.addEventListener('pointermove',move)
 function release(e){
  if(!drag||drag.id!==e.pointerId)return
  if(e.type==='pointerup')move(e)
  const v=drag.v;drag=null
  if(e.type==='pointerup'&&panel.x+Math.max(-100,Math.min(190,v*.15))>panelHeight*.28){if(layers.length||recorderUI){panel.to(0);cancelLayer()}else dismiss(v)}
  else panel.to(0)
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])dlg.addEventListener(type,release)
 function halt(){
  for(const a of animations)a.cancel()
  underline.settle()
  if(dlg.open){drag=null;if(leaving)panel.settle();else panel.set(0)}
 }
 reduced.addEventListener('change',halt)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)halt()})
 window.addEventListener('resize',()=>{if(bar){bar.remove();marker(true)}if(dlg.open){panelHeight=dlg.offsetHeight;if(!drag&&!leaving)panel.set(0)}})
 return {before,after,open,dismiss,play,spring,isLeaving:()=>leaving,filterChanged(){oldTab=tab;marker(quiet())}}
})()
// The rail is independent of layout and never reserves inline space.
const rail=document.createElement('div')
rail.id='rail';rail.setAttribute('aria-hidden','true');document.body.append(rail)
let railTimer,grab,railFrame=0,railH=0,railExtent=0,railSize=32
function paintRail(){
 railFrame=0
 if(rail.hidden||railExtent<=1)return
 rail.style.transform='translate3d(0,'+(Math.max(0,scrollY)*(railH-railSize)/railExtent)+'px,0)'
}
function syncRail(){
 railH=document.documentElement.clientHeight;railExtent=document.documentElement.scrollHeight-railH
 rail.hidden=railExtent<=1
 if(rail.hidden)return
 railSize=Math.max(32,railH*railH/(railExtent+railH))
 rail.style.height=railSize+'px'
 paintRail()
}
window.addEventListener('scroll',()=>{
 if(!railFrame)railFrame=requestAnimationFrame(paintRail)
 rail.classList.add('scrolling');clearTimeout(railTimer)
 railTimer=setTimeout(()=>rail.classList.remove('scrolling'),650)
},{passive:true})
new ResizeObserver(syncRail).observe(main)
window.addEventListener('resize',syncRail)
rail.onpointerdown=e=>{rail.setPointerCapture(e.pointerId);grab=[e.clientY,scrollY]}
rail.onpointermove=e=>{if(grab)scrollTo(0,grab[1]+(e.clientY-grab[0])*(document.documentElement.scrollHeight-innerHeight)/Math.max(1,innerHeight-rail.offsetHeight))}
rail.onlostpointercapture=()=>{grab=null}

let ghost
function exitPage(sign,light){
 const el=ghost
 if(!el||el.dataset.started)return
 el.dataset.started='1'
 el.style.background='transparent'
 const a=motion.play(el,[{translate:'0 0',opacity:1},{translate:-sign*(light?16:32)+'px 0',opacity:0}],155)
 if(a)a.finished.catch(()=>{}).finally(()=>el.remove())
 else el.remove()
}


