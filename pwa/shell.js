'use strict'
const bootCover=document.querySelector('#splash')
if(location.pathname!=='/'||matchMedia('(prefers-reduced-motion: reduce)').matches)bootCover?.remove()
else if(bootCover){
 const shown=performance.now()
 const watch=new MutationObserver(()=>{
  if(!main.childNodes.length)return
  watch.disconnect()
  requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(()=>{
   bootCover.classList.add('ready')
   setTimeout(()=>bootCover.remove(),270)
  },Math.max(0,490-(performance.now()-shown)))))
 })
 watch.observe(document.querySelector('main'),{childList:true})
 setTimeout(()=>{watch.disconnect();bootCover.remove()},6500)
}
const paths={templates:"templates",boards:"boards",signup:"welcome/profile",groups:'ideas/groups',projects:'documents/projects',home:'home',idea:'ideas',docs:'documents',me:'me',settings:'settings',profile:'profile',tools:'tools',models:'settings/models',backup:'settings/backup',about:'about',group:'group',project:'project',favorites:'favorites',history:'history',trash:'trash',search:'search',alerts:'notifications',editor:'document',viewer:'file',detail:'idea',board:'board',intro:'intro',guide:'guide',custom:'shortcuts'}
const keyed=['editor','viewer','detail','board','project','group','intro','guide']
let pendingRoot=null,finishTour=null,layerCache=null
const doneKey='fold.welcome.v1'
function pathFor(v,d='',t=0){return '/'+paths[v]+(keyed.includes(v)?'/'+encodeURIComponent(d):'')+(t?'?tab='+t:'')}
function parsePage(){
 const path=location.pathname.slice(1)
 if(preparing&&!training&&!path.startsWith('intro/'))return {view:path==='welcome/profile'?'signup':'intro',id:path==='welcome/profile'?'':'1',tab:0}
 if(!preparing&&path==='welcome/profile')return {view:'home',id:'',tab:0}
 let v=Object.keys(paths).find(k=>keyed.includes(k)?path.startsWith(paths[k]+'/'):paths[k]===path)
 let d=''
 if(!v)v=path||localStorage.getItem(doneKey)?'home':'intro'
 if(keyed.includes(v))try{d=decodeURIComponent(path.slice(paths[v].length+1))}catch{}
 if(v==='intro'||v==='guide')d=String(Math.min(3,Math.max(1,parseInt(d)||1)))
 if(['editor','viewer','detail','board'].includes(v)){
  const x=find(d)
  if(!x||x.deleted){v=v==='detail'?'idea':'docs';d=''}
  else v=S.ideas.includes(x)?'detail':x.kind==='board'?'board':x.kind==='attach'?'viewer':'editor'
 }
 if((v==='project'&&!S.projects.includes(d))||(v==='group'&&!S.groups.includes(d))){v=v==='project'?'docs':'idea';d=''}
 const t=['docs','idea'].includes(v)?Number(new URLSearchParams(location.search).get('tab')):0
 return {view:v,id:d,tab:[0,1,2].includes(t)?t:0}
}
function startApp(){
 if(location.pathname==='/'&&location.search==='?first'&&location.hostname==='127.0.0.1'){
  history.replaceState({entry:uid(),depth:0,fold:0,preview:true},'', '/intro/1')
 }
 const info=parsePage()
 routeKey=history.state?.fold||0;routeSerial=routeKey
 if(history.state?.layer&&history.state.panel!=='new'){history.back();return}
 if(!history.state?.entry)history.replaceState({entry:uid(),fold:routeKey,depth:0},'',pathFor(info.view,info.id,info.tab))
 restoreRoute(1,true)
 if(typeof flushExternalQueue==='function')flushExternalQueue()
}
let currentEntry=''
function saveHere(){
 if(!currentEntry||!S)return
 const p=snapshot()
 routes.set(currentEntry,p)
 try{sessionStorage.setItem('fold.page.'+currentEntry,JSON.stringify(p))}catch{}
}
function restoreRoute(dir,boot=false){
 currentEntry=history.state.entry
 const p=routes.get(currentEntry)||JSON.parse(sessionStorage.getItem('fold.page.'+currentEntry)||'null')
 const path=parsePage()
 ;({view,id,tab}=path)
 if(!preparing&&(view==='intro'||view==='guide')&&localStorage.getItem(doneKey)&&!history.state?.replay&&!history.state?.preview){view='home';id=''}
 if(view==='guide'){view='intro';id='3'}
 const target=pathFor(view,id,tab)
 if(location.pathname+location.search!==target)history.replaceState(history.state,'',target)
 const saved=p?.view===view&&p.id===id?p:null
 searchText=saved?.searchText||'';scope=saved?.scope||'全部';chosen=[];selecting=false
 render(dir);scrollTo(0,saved?.y||0)
 if($('.strip'))$('.strip').scrollLeft=saved?.strip||0
 if(saved?.editing&&$('#article'))$('#article').position(saved.editing[1])
 if(history.state?.mode){
  if(history.state.mode==='select'&&dir<0)history.replaceState({...history.state,mode:null},'')
  else restoreMode(history.state.mode)
 }
 if(history.state?.layer&&history.state.panel==='new')act('new')
}
function go(v,d='',root=false,t=0,replacePage=false){
 if(!Object.hasOwn(paths,v))return
 if(v!==view||d!==id)temporaryModel=''
 if(preparing&&!training&&!['intro','signup'].includes(v))return
 const state=history.state||{}
 if(!replacePage&&root&&v===view&&!id&&!state.layer){scrollTo({top:0,behavior:'smooth'});return}
 saveHere()
 if(dlg.open)dlg.close()
 layerCache=null
 if($('aside button'))$('aside').textContent=''
 const top=Object.hasOwn(labels,v)
 if(top&&!replacePage&&(state.depth||state.layer)){
  pendingRoot=()=>go(v,d,true,t,true)
  history.go(-((state.depth||0)+(state.layer?1:0)))
  return
 }
 const replace=state.layer||replacePage||top||(v===view&&!["intro","guide"].includes(v))
 const next={entry:uid(),fold:++routeSerial,depth:top?0:(state.depth||0)+(replacePage||v===view&&!state.layer&&!['intro','guide'].includes(v)?0:1)}
 if(['intro','guide'].includes(v)){
  next.preview=state.preview;next.replay=state.replay||(!state.preview&&!!localStorage.getItem(doneKey))
  next.start=state.start??(['intro','guide'].includes(view)?0:next.depth)
 }
 routeKey=next.fold;currentEntry=next.entry
 history[replace?'replaceState':'pushState'](next,'',pathFor(v,d,t))
 view=v;id=d;tab=t;chosen=[];selecting=false;filter='全部';scope='全部';searchText=''
 render();if(!document.body.classList.contains('writing'))scrollTo(0,0);saveHere()
}
function confirmProfileExit(){
 if(view!=='profile'||dlg.open||!$('#nickname'))return false
 const face=$('.profile')
 if($('#nickname').value===S.name&&$('#signature').value===S.bio&&!face.dataset.dirty)return false
 sheet('放弃修改？','<p>资料还没保存，要继续编辑吗？^^</p>'+primary('discardProfile','放弃修改'))
 dlg.querySelector('[data-act=cancel]').textContent='继续编辑'
 return true
}
function back(){
 if(confirmProfileExit())return
 if(dlg.open){cancelLayer();return}
 if(history.state?.depth>0){history.back();return}
 const parent={boards:'home',templates:'home',editor:'docs',viewer:'docs',board:'docs',detail:'idea',project:'projects',group:'groups',groups:'idea',projects:'docs',settings:'me',profile:'me',favorites:'me',history:'me',trash:'me',models:'settings',backup:'settings',about:'settings'}
 if(!Object.hasOwn(labels,view))go(parent[view]||'home','',false,0,true)
}
function closeWelcome(follow=false){
 if(!preparing)localStorage.setItem(doneKey,'yes')
 const state=history.state
 const n=state.depth-(state.start||0)
 const replay=state.replay
 const apply=()=>{if(preparing){training=follow;go(follow?'home':'signup','',false,0,true);if(follow)startTour();return}go(replay&&!follow?'settings':'home','',false,0,true);if(follow)startTour()}
 if(!follow&&replay&&state.start>0){history.go(-(n+1));return}
 if(n>0){finishTour=apply;history.go(-n)}else apply()
}
addEventListener('pagehide',saveHere)
addEventListener('popstate',e=>{
 if(!S)return
 const st=e.state||{}
 if(training&&!st.layer){document.querySelector('.foldTour')?.remove();endPractice();return}
 if(pendingRoot){const apply=pendingRoot;pendingRoot=null;apply();return}
 if(finishTour){const finish=finishTour;finishTour=null;finish();return}
 if(st.entry===currentEntry){
  if(!st.layer&&!dlg.open){if(selecting&&!st.mode)history.replaceState(st,'',pathFor(view,id,tab));restoreMode(st.mode);return}
  if(st.layer){
   if(layerCache&&layerCache.entry===currentEntry){
    dlg.replaceChildren(...layerCache.nodes);layers.splice(0,layers.length,...layerCache.layers);motion.open(false,0)
   }else if(st.panel==='new')act('new')
   else history.back()
  }else if(dlg.open){
   if(layers.length||recorderUI?.confirmLeave){history.pushState({...st,layer:true},'');cancelLayer()}
   else{layerCache={entry:currentEntry,nodes:[...dlg.childNodes],layers:[]};motion.dismiss()}
  }
  return
 }
 saveHere();if(dlg.open)dlg.close()
 const dir=st.fold<routeKey?-1:1
 routeKey=st.fold||0;routeSerial=Math.max(routeSerial,routeKey)
 restoreRoute(dir)
})
function fieldError(field,message){
 if(!field)return
 const wrap=field.closest('label')||field
 let note=wrap.nextElementSibling
 if(!note?.matches('.fieldError')){note=document.createElement('small');note.className='fieldError';note.id='err-'+uid();note.role='alert';wrap.after(note)}
 field.setAttribute('aria-invalid','true');field.setAttribute('aria-describedby',note.id)
 note.textContent=message;field.focus()
 field.addEventListener('input',()=>{note.remove();field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby')},{once:true})
}
document.addEventListener('invalid',e=>{
 e.preventDefault()
 const f=e.target
 const prompt=dlg.querySelector('header h2')?.textContent||''
 fieldError(f,f.type==='url'?'填一下完整的接口地址吧 ^^':f.type==='number'?'请输入 '+f.min+' 到 '+f.max+' 的数字':prompt==='便签'?'先写点什么吧 ^^':'这里还空着呢 ^^')
},true)
document.addEventListener('submit',e=>{
 const f=[...e.target.elements].find(n=>!n.disabled&&(n.required||n.hasAttribute('data-required'))&&!n.value.trim())
 if(f){e.preventDefault();e.stopImmediatePropagation();fieldError(f,'这里还空着呢 ^^')}
},true)
const quickLinks={templates:['create','模板库'],backup:['backup','数据与备份'],convertList:['convert','格式转换'],ocr:['camera','图片识字'],mic:['mic','录音笔记'],search:['search','搜索'],favorites:['save','收藏'],history:['clock','历史记录'],tools:['tools','文件工具'],canvas:['board','新建画布'],blank:['doc','写文档'],alerts:['bell','通知'],trash:['trash','回收站'],settings:['settings','设置']}
function pins(){return (JSON.parse(localStorage.getItem('fold.pins')||'[]')).filter(k=>Object.hasOwn(quickLinks,k))}
function sidebar(){
 let box=nav.querySelector('.pinbox')
 if(!box){box=document.createElement('section');box.className='pinbox';nav.append(box)}
 const list=pins()
 box.innerHTML=list.map(k=>B(k,I(quickLinks[k][0],21)+'<span>'+quickLinks[k][1]+'</span>',view===k?'on':'',quickLinks[k][1])).join('')+B('custom',I('settings',19)+'<span>自定义侧栏</span>','pinEdit','自定义侧栏')
 syncNotifications()
 for(const b of box.querySelectorAll('button:not(.pinEdit)'))dragPin(b,b.dataset.act)
 nav.ondragover=e=>{if(e.dataTransfer.types.includes('application/fold-pin')){e.preventDefault();nav.classList.add('dropNav')}}
 nav.ondragleave=e=>{if(!nav.contains(e.relatedTarget))nav.classList.remove('dropNav')}
 nav.ondrop=e=>{e.preventDefault();nav.classList.remove('dropNav');placePin(e.dataTransfer.getData('application/fold-pin'),e.target.closest('button')?.dataset.act)}
}
function placePin(k,before){
 if(!Object.hasOwn(quickLinks,k)||k===before)return
 const list=pins().filter(i=>i!==k)
 if(before!=='remove')list.splice(list.includes(before)?list.indexOf(before):list.length,0,k)
 localStorage.setItem('fold.pins',JSON.stringify(list));sidebar()
 if(view==='custom'){main.innerHTML=pinPage();wirePins()}
}
function dragPin(el,k){
 el.draggable=true;el.dataset.pin=k
 el.ondragstart=e=>{e.dataTransfer.setData('application/fold-pin',k);e.dataTransfer.effectAllowed='move'}
 el.ondragend=()=>nav.classList.remove('dropNav')
 el.onpointerdown=e=>{
  if(e.pointerType==='mouse'||(el.matches('.pinRow')&&!e.target.closest('.pinHandle')))return
  const x=e.clientX,y=e.clientY
  let moved=false
  el.setPointerCapture(e.pointerId)
  el.onpointermove=v=>{if(Math.hypot(x-v.clientX,y-v.clientY)>10){moved=true;el.style.transform='translate('+(v.clientX-x)+'px,'+(v.clientY-y)+'px)';el.style.pointerEvents='none'}}
  el.onpointerup=el.onpointercancel=v=>{
   el.style.transform='';el.style.pointerEvents=''
   if(!moved||v.type==='pointercancel')return
   last=Date.now()+350
   const target=document.elementFromPoint(v.clientX,v.clientY)
   if(target?.closest('nav,.pinList'))placePin(k,target.closest('[data-pin]')?.dataset.pin)
  }
 }
}
function pinPage(){
 const list=pins()
 const row=k=>'<div class="pinRow" data-pin="'+k+'"><span class="pinHandle" aria-hidden="true">⠿</span>'+I(quickLinks[k][0])+'<b>'+quickLinks[k][1]+'</b>'+(list.includes(k)?B('pinUp:'+k,'上移','blue')+B('unpin:'+k,'移除','muted'):B('pin:'+k,'添加','blue'))+'</div>'
 return title('自定义侧栏','',true)+'<p class="hint">把常用功能拖到左边，也可以点添加。<br>四个主入口会留在原位哦 ^^</p>'+h('常用')+'<div class="pinList">'+(list.map(row).join('')||'<p class="hint">还没有固定的功能</p>')+'</div>'+h('更多功能')+Object.keys(quickLinks).filter(k=>!list.includes(k)).map(row).join('')
}
function wirePins(){
 for(const el of main.querySelectorAll('[data-pin]')){
  dragPin(el,el.dataset.pin)
  el.ondragover=e=>e.preventDefault()
  el.ondrop=e=>{e.preventDefault();placePin(e.dataTransfer.getData('application/fold-pin'),el.dataset.pin)}
 }
}

function welcome(){
 const n=+id
 const copy=[
 ['你好，我是小折。','随手记下的，慢慢写成篇。'],
 ['先收起来，晚点再写。','图片、链接、录音，都能收进灵感箱。'],
 ['准备好动笔了吗？','我可以陪你走一遍，也可以直接开写 ^^']
 ][n-1]
 const pic=[
 '<div class="introCat">'+I('cat',184)+I('star',24)+'</div>',
 '<div class="fan">'+I('photo',50)+I('mic',50)+I('link',50)+'</div>',
 '<div class="introCat">'+I('sleep',176)+I('star',22)+'</div>'
 ][n-1]
 return '<div class="welcome"><div class="welcomeTop">'+(n>1||history.state?.replay?icon('back','back','上一步'):'<b>折页 FOLD</b>')+B('skip','跳过','muted')+'</div><section class="introBody"><div class="introVisual">'+pic+'</div><h1>'+copy[0]+'</h1><p>'+copy[1]+'</p></section><div class="introActions"><div class="steps">'+[1,2,3].map(i=>'<i class="'+(n===i?'now':'')+'"></i>').join('')+'</div>'+(n===3?primary('follow','跟着引导')+B('skip','立刻体验','blue'):primary('nextIntro','下一步'))+'</div></div>'
}
function shellAction(a,p){
 switch(a){
 case 'pin':placePin(p);break
 case 'unpin':placePin(p,'remove');break
 case 'pinUp':{const list=pins(),i=list.indexOf(p);if(i>0)placePin(p,list[i-1]);break}
 case 'custom':go('custom');break
 case 'replay':go('intro','1');break
 case 'nextIntro':go('intro',String(+id+1));break
 case 'follow':closeWelcome(true);break
 case 'skip':closeWelcome();break
 default:return false
 }
 return true
}
function startTour(){
 const steps=[
 ['nav [data-act="idea"]','先去灵感箱','挑张喜欢的图，咱们把它折进文档里 ^^'],
 ['main [data-act="select"]','点一下「选择」','图片、随记，可以一起选。'],
 ['.grid [data-act^="pick:"]','试试这条灵感','点亮它，我先帮你选好这一条。'],
 ['footer [data-act="fold"]','折叠','点这里，把选中的灵感放在一起吧 ^^']
 ]
 const tour=document.createElement('dialog')
 tour.className='foldTour'
 tour.setAttribute('aria-labelledby','tourHeading')
 tour.innerHTML='<button class="spot"></button><div class="tourNote"><div>'+I('cat',32)+'<strong id="tourHeading"></strong><small></small></div><p></p><div><button class="exitTour">跳过</button><button class="nextTour"></button></div></div>'
 document.body.append(tour)
 const spot=tour.querySelector('.spot'),note=tour.querySelector('.tourNote'),nextBtn=tour.querySelector('.nextTour')
 let i=0,frame,active,busy=false
 function stop(){
  cancelAnimationFrame(frame);window.removeEventListener('popstate',stop)
  tour.close();tour.remove()
 }
 function fit(){
  if(!active?.isConnected)return stop()
  const r=active.getBoundingClientRect(),w=innerWidth,h=innerHeight
  if(!r.width||!r.height)return stop()
  const x=Math.max(5,r.left-5),y=Math.max(5,r.top-5),bottom=Math.min(h-5,r.bottom+5)
  spot.style.cssText='left:'+x+'px;top:'+y+'px;width:'+(Math.min(w-5,r.right+5)-x)+'px;height:'+(bottom-y)+'px'
  const a=note.offsetWidth,b=note.offsetHeight
  note.style.left=Math.max(12,Math.min(w-a-12,r.left+r.width/2-a/2))+'px'
  note.style.top=Math.max(8,Math.min(h-b-8,bottom+16+b<h?bottom+16:y-b-16))+'px'
  frame=requestAnimationFrame(fit)
 }
 function show(){
  if(!tour.isConnected)return
  const [selector,name,copy]=steps[i]
  active=document.querySelector(selector)
  if(!active){stop();if(training)endPractice();else toast('先记一条灵感，就能试试折叠啦 ^^');return}
  active.scrollIntoView({block:'nearest',behavior:'instant'})
  note.querySelector('strong').textContent=name
  note.querySelector('small').textContent=(i+1)+' / '+steps.length
  note.querySelector('p').textContent=copy
  spot.setAttribute('aria-label',name)
  nextBtn.textContent=['去灵感箱','选择','选中这条','折叠'][i]
  if(!tour.open)tour.showModal()
  cancelAnimationFrame(frame);fit();busy=false
  spot.focus({preventScroll:true})
 }
 function advance(){
  if(busy||!active?.isConnected)return
  busy=true
  cancelAnimationFrame(frame)
  const button=active
  if(++i===steps.length){stop();if(training){finishPractice();return}button.click();return}
  button.click()
  if(tour.isConnected)requestAnimationFrame(show)
 }
 spot.onclick=nextBtn.onclick=advance
 tour.querySelector('.exitTour').onclick=()=>{stop();if(training)endPractice()}
 tour.oncancel=e=>{e.preventDefault();stop();if(training)endPractice()}
 tour.onkeydown=e=>e.stopPropagation()
 window.addEventListener('popstate',stop)
 show()
}

const faces=['cat','sleep','meOn','ideaOn']
let signupFace='cat',signupPhoto='',signupName=''
function faceHTML(k){return '<span class="faceBadge">'+I(k,46)+'</span>'}
function signupPage(){
 return '<form class="signupBox"><div class="faceMain">'+(signupPhoto?'<img class="avatar" src="'+signupPhoto+'">':faceHTML(signupFace))+'</div><h1>怎么称呼你呀？</h1><div class="faceChoices">'+faces.map((k,i)=>B('face:'+k,I(k,36),!signupPhoto&&signupFace===k?'pickedFace':'',['小折','打盹','墨镜猫','灵感'][i])).join('')+B('uploadFace',I('photo',24),'','上传头像')+'</div><label>昵称<input id="firstName" placeholder="取个喜欢的名字" autocomplete="nickname" maxlength="32" value="'+esc(signupName)+'"></label><small>我先把资料留在这台设备上哦 ^^</small>'+primary('join','进入折页')+'</form>'
}
function joinDesk(){
 const field=$('#firstName'),name=field.value.trim()
 if(!name)return fieldError(field,'还不知道怎么叫你呢 ^^')
 if(!preparing||field.disabled)return
 field.disabled=true
 const account={events:[{title:'欢迎来到折页，'+name+'！',message:'我是小折，已经给你留好第一页啦 ^^ 还没想好写什么？先去工作台点「记灵感」，把刚才脑子里闪过的那句话收起来吧。',welcome:true,read:false,at:new Date().toLocaleString()}],version:1,docs:[],ideas:[],groups:[],projects:[],history:[],activity:[],name,bio:'',avatar:signupPhoto,face:signupFace,size:16,theme:S.theme||'light'}
 const tx=db.transaction('fold','readwrite')
 tx.objectStore('fold').add(account,'state')
 tx.onabort=()=>{field.disabled=false;fieldError(field,'没保存成功，请刷新后再试')}
 tx.oncomplete=()=>{S=account;preparing=false;training=false;localStorage.setItem(doneKey,'yes');routes.clear();go('home','',false,0,true)}
}
function finishPractice(){
 const first=find(chosen[0])
 sheet('折叠','<div class="practice">'+(first?art(first):'')+'<h2>我的第一篇图文</h2><p>'+esc(first?.body||first?.title||'')+'</p><small>这是练习稿，不会放进你的文档里 ^^</small></div>'+primary('endTrial','创建我的空间'))
}
function endPractice(){
 training=false;S=initial();chosen=[];selecting=false
 if(dlg.open)dlg.close()
 if(history.state.layer){finishTour=endPractice;history.back();return}
 history.replaceState({entry:uid(),depth:0,fold:++routeSerial},'', '/welcome/profile')
 restoreRoute(1)
}
function emptyDesk(){
 return title('工作台',icon('tools','tools','文件工具')+searchBtn+icon('alerts','bell','通知'))+'<section class="emptyDesk">'+I('cat',108)+'<h2>你好，'+esc(S.name)+'。</h2><p>今天从哪儿开始呀？^^</p>'+primary('blank','写第一篇文档')+B('new','记一条灵感','blue')+'</section>'+line('backup','backup','从备份恢复')
}
function pinnedSection(){
 const items=[...docs(),...ideas()].filter(x=>x.pinned)
 return items.length?h('置顶')+rows(items):''
}
function pushMode(mode){
 if(training||history.state.mode===mode)return
 const st=history.state
 history[st.mode||st.layer?'replaceState':'pushState']({...st,mode,layer:false,panel:null,depth:st.depth+(st.mode?0:1)},'')
}
function restoreMode(mode){
 if(training){endPractice();return}
 if(view==='board'){if(!mode&&$('.penDock'))return render();if(mode==='ink'&&!$('.penDock'))return pen(find(id));if(!mode)document.querySelector('.board')?.clearSelection?.();return}
 if(selecting&&mode!=='select'){selecting=false;chosen=[];render()}
 if(mode==='select'&&!selecting&&view==='idea'){selecting=true;render()}
 if($('.workPanel')&&$('.workPanel').dataset.kind!==mode){$('.workPanel').remove();document.body.classList.remove('panelOpen')}
 if(mode&&mode!=='select'&&!$('.workPanel')&&view==='editor')sidePanel(mode)
}
function sourceSheet(action){
 sheet('选择素材','<div class="sourcePick"><input type="search" aria-label="搜索素材" placeholder="搜索素材"><select aria-label="素材类型"><option value="">全部类型</option><option value="photo">图片</option><option value="text">文字</option><option value="link">链接</option><option value="audio">录音</option><option value="attach">文件</option></select></div><div class="sourceList"></div>')
 const [input,select]=dlg.querySelector('.sourcePick').children
 function update(){
 const items=ideas().filter(x=>(!select.value||select.value===(['sun','palette','type'].includes(x.kind)?'photo':x.kind))&&(x.title+' '+x.body).toLowerCase().includes(input.value.trim().toLowerCase()))
 dlg.querySelector('.sourceList').innerHTML=items.map(x=>B(action+':'+x.id,art(x)+'<span>'+esc(x.title)+'</span>','sourceTile')).join('')||none('没有找到素材')
 }
 input.oninput=select.onchange=update;update()
}
function extraUI(a,p){
 switch(a){
 case 'face':signupName=$('#firstName').value;signupFace=p;signupPhoto='';render();break
 case 'uploadFace':signupName=$('#firstName').value;chooseCover(v=>{signupPhoto=v;render()});break
 case 'join':joinDesk();break
 case 'endTrial':endPractice();break
 case 'pinItem':{const x=find(p);x.pinned=!x.pinned;dlg.close();persist();render();break}
 case 'tips':S.tipsOff=!S.tipsOff;persist();render();break
 case 'tipsReset':for(const k of ['models','board','custom','selection','image'])localStorage.removeItem('fold.tip.'+k);S.tipsOff=false;persist();render();toast('下次用到时再见 ^^');break
 case 'resetKind':S.kindFilter=0;persist();render();break
 case 'newTarget':{const pool=p==='doc'?S.projects:S.groups;ask(p==='doc'?'新建项目':'新建分组','',v=>{if(!pool.includes(v))pool.unshift(v);moveSelection(v)});break}
 default:return false
 }
 return true
}
function enhancePage(){
 if(view==='signup')$('.signupBox').onsubmit=e=>{e.preventDefault();joinDesk()}
 if(view==='board')mountBoard()
 if(view==='docs')orderProjects()
 if(!preparing&&view!=='board')hintFor(view)
 if(view==='home')wireHome()
 if(view==='profile')profileFaces()
}


function orderProjects(){
 let dragged
 for(const el of main.querySelectorAll('.folders button')){
  el.draggable=true
  el.ondragstart=e=>{dragged=el.dataset.act.slice(8);e.dataTransfer.setData('text/plain',dragged)}
  el.ondragover=e=>e.preventDefault()
  el.ondrop=e=>{e.preventDefault();const at=S.projects.indexOf(el.dataset.act.slice(8)),from=S.projects.indexOf(dragged);if(from<0||at===from)return;S.projects.splice(from,1);S.projects.splice(at,0,dragged);persist();render()}
 }
}
function hintFor(k){
 const tips={custom:'常用的功能，拖到左边就好 ^^',board:'拖住便签移动，双击可以改字哦 ^^',selection:'选中这段话，点「折回灵感」就能留一份 ^^',image:'点图片可以调整大小，或存为灵感 ^^'}
 if(!Object.hasOwn(tips,k)||localStorage.getItem('fold.tip.'+k)||S.tipsOff||$('.coach'))return
 const el=document.createElement('div');el.className='coach'
 el.innerHTML=I('cat',26)+'<span>'+tips[k]+'</span><button aria-label="知道了">×</button>'
 el.querySelector('button').onclick=()=>el.remove()
 const anchor=k==='selection'||k==='image'?$('#name'):main.querySelector('header')
 if(!anchor)return
 anchor.after(el);localStorage.setItem('fold.tip.'+k,'1')
}
document.querySelector('dialog').addEventListener('close',()=>{if(training&&!dlg.open)endPractice()})


function profileFaces(){
 const profile=main.querySelector('.profile')
 const row=document.createElement('div');row.className='faceChoices'
 for(const k of faces){
  const b=document.createElement('button');b.type='button';b.innerHTML=I(k,34)
  b.setAttribute('aria-label',['小折','打盹','墨镜猫','灵感'][faces.indexOf(k)])
  b.onclick=()=>{profile.dataset.dirty='1';profile.dataset.face=k;profile.innerHTML=faceHTML(k)+'更换头像';for(const btn of row.children)btn.classList.toggle('pickedFace',btn===b)}
  if(!S.avatar&&S.face===k)b.classList.add('pickedFace')
  row.append(b)
 }
 profile.after(row)
}

const shortcutsHome=[['blank','doc','写文档'],['jot','idea','记灵感'],['canvas','board','自由画布'],['imports','attach','导入文件'],['ocr','camera','图片识字'],['convertList','convert','格式转换'],['mic','mic','录音笔记'],['tools','tools','全部工具']]
const patterns=[
 ['设计提案','doc','项目背景|设计目标|视觉方向|方案与验证'],
 ['灵感拼贴','board','日落色调|参考画面|配色与材质'],
 ['课程笔记','doc','课堂重点|例题与方法|课后问题'],
 ['思路整理','board','核心问题|原因|下一步'],
 ['头脑风暴','board','大胆假设|新的可能|最小尝试'],
 ['会议纪要','doc','议题|决定|跟进事项'],
 ['旅行计划','doc','目的地|行程安排|出发前清单'],
 ['视频脚本','doc','开场镜头|场景与旁白|收尾']
]
function matrix(entries){return '<div class="launchGrid">'+entries.map(([a,k,n])=>B(a,I(k,28)+'<span>'+n+'</span>')).join('')+'</div>'}
function orderedTools(){return [...new Set([...(S.homeOrder||[]),...shortcutsHome.map(t=>t[0])])].map(k=>shortcutsHome.find(t=>t[0]===k)).filter(Boolean)}
function patternCard(i){
 return B('pattern:'+i,'<div class="caseThumb" aria-hidden="true">'+casePreview(i)+'</div><b>'+patterns[i][0]+'</b><small>'+casebook[i][0]+'</small>','patternCard')
}
function home(){
 const hr=new Date().getHours(),g=hr<6?'夜深了':hr<12?'早上好':hr<18?'下午好':'晚上好'
 const d=lastSpark(),recent=[...new Set([S.last,...S.history])].map(find).filter(x=>x&&!x.deleted&&S.docs.includes(x))
 const templates=h('从模板开始',B('templates','更多'+next))+'<div class="patternStrip">'+[0,1,2].map(patternCard).join('')+'</div>'
 const galleryIdeas=ideas().length?h('最近灵感',B('idea','全部'+next))+'<div class="strip">'+ideas().slice(0,6).map(x=>B('open:'+x.id,art(x),'tile')).join('')+'</div>':''
 const cat=hr<6||hr>=22?'sleep':'cat'
 return title('工作台',searchBtn+icon('alerts','bell','通知'))+
 B('homeSpark','<div><small>'+g+'，'+esc(S.name)+'。</small><h2>'+esc(d?sparkTitle(d):'让灵感碰个面吧')+'</h2><span class="black">'+(d?'继续联想':'开始联想')+'　→</span></div><span class="deskPet">'+I(cat,130)+'</span>','deskHello')+
 matrix(orderedTools())+'<div class="homeLists">'+pinnedSection()+
 (recent.length?h('最近打开',B('history','全部'+next))+rows(recent.slice(0,4)):'') +galleryIdeas+(S.groups.some(g=>S.covers?.[g])?h('灵感分组',B('groups','全部'+next))+groupStrip():'')+
 templates+''+'</div>'
}
function wireHome(){
 const grid=$('.launchGrid')
 let drag
 for(const btn of grid.children){
  btn.draggable=true
  btn.ondragstart=e=>{drag=btn;e.dataTransfer.setData('text/plain',btn.dataset.act)}
  btn.ondragover=e=>e.preventDefault()
  btn.ondrop=e=>{e.preventDefault();if(drag)swap(drag,btn)}
  btn.onpointerdown=e=>{
   if(e.pointerType==='mouse')return
   let moving=false
   const timer=setTimeout(()=>{moving=true;btn.classList.add('lifting');btn.setPointerCapture(e.pointerId)},390)
   btn.onpointermove=v=>{if(!moving&&Math.hypot(v.x-e.x,v.y-e.y)>9)clearTimeout(timer)}
   btn.onpointercancel=btn.onpointerup=v=>{clearTimeout(timer);btn.classList.remove('lifting');if(!moving)return;last=Date.now()+350;const to=document.elementFromPoint(v.x,v.y)?.closest('button');if(v.type==='pointerup'&&to?.parentNode===grid)swap(btn,to)}
  }
 }
 function swap(a,b){const list=orderedTools().map(t=>t[0]);list.splice(list.indexOf(b.dataset.act),0,list.splice(list.indexOf(a.dataset.act),1)[0]);S.homeOrder=list;persist();render()}
}
function create(){
 sheet('新建',h('创作')+matrix([shortcutsHome[0],['newFold','fold','新建折页'],shortcutsHome[2],['templates','create','模板']])+h('收集')+matrix([shortcutsHome[1],['photo','photo','图片'],['link','link','链接'],shortcutsHome[6]])+h('文件')+matrix([['createProject','folder','新建项目'],shortcutImport(),['attach','attach','存为附件'],shortcutsHome[4]]))
}
function shortcutImport(){return ['imports','docs','导入文件']}
function openBoards(){if(view==='project')return sheet('新建画布',line('emptyBoard','add','空白画布')+patterns.map((t,i)=>t[1]==='board'?line('pattern:'+i,'board',t[0]):'').join(''));go('boards')}
function gallery(boards){
 const list=docs().filter(d=>d.kind==='board')
 return title(boards?'自由画布':'模板库','',true)+(boards?'':h('文档模板')+'<div class="patternGrid">'+patterns.map((t,i)=>t[1]==='doc'?patternCard(i):'').join('')+'</div>')+
 h(boards?'新建画布':'画布模板')+'<div class="patternGrid">'+(boards?B('emptyBoard','<div class="miniature">'+I('add',36)+'</div><b>空白画布</b>','patternCard'):'')+[1,3,4].map(patternCard).join('')+'</div>'+(boards&&list.length?h('最近画布')+rows(list):'')
}
let petIdx=0
function studioAction(a,p){
 switch(a){
 case 'spread':{
  const ed=editorSession,sel=ed.state.selection,t=ed.state.doc.textBetween(sel.from,sel.to,'\n')
  if(!t.trim())return toast('先选一段正文吧 ^^')
  const original=id
  fresh('board',find(id).title||'自由画布');find(id).notes.push({x:15,y:60,t,source:original});changed();render();break}
 case 'catChat':{
  const el=$('.deskPet'),say=['我没睡，我在构思。','想到什么啦？^^','先写一句，剩下的慢慢来。']
  el.innerHTML=I(el.querySelector('img').dataset.icon==='cat'?'sleep':'cat',130)
  motion.play(el,[{translate:'0 0'},{translate:'0 -6px'},{translate:'0 0'}],320)
  toast(say[petIdx++%say.length]);break}
 case 'templates':go('templates');break
 case 'imports':if(dlg.open)dlg.close();chooseFile(originalAccept,importSmart);break
 case 'convertList':sheet('格式转换',fileOptions());break
 case 'jot':sheet('记灵感','<div class="jotPanel"><div class="compose"><textarea id="quick" placeholder="刚刚想到了什么？"></textarea><div>'+primary('quick','保存')+'</div></div>'+matrix([['photo','photo','图片'],['camera','camera','拍照'],['link','link','链接'],shortcutsHome[6]])+'</div>');$('#quick').value=draft;$('#quick').onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();act('quick')}};$('#quick').focus();break
 case 'newFold':dlg.close();prepareFold({key:uid(),name:'',outline:'',blocks:[],refs:[]});break
 case 'emptyBoard':fresh('board','自由画布');break
 case 'pattern':{
  const [name,body,edges]=casebook[+p]
  if(!edges){fresh('doc',name,body);break}
  fresh('board',name);const x=find(id)
  x.notes=caseNotes(+p);x.connections=edges.map(([from,to])=>({from,to}))
  changed();render();break}
 case 'canvasMenu':sheet('画布',line('boardTool:settings','settings','网格与背景')+line('boardOrder','outline','图层管理')+(find(id).connections?.length?'':line('boardTool:connect','connect','连接对象'))+line('boardTool:full','fullscreen','全屏画布')+line('boardTool:export','send','导出图片')+line('boardIdea','ai','提炼主题')+(find(id).foldKey?'':line('menu:'+id,'more','管理画布')));break
 default:return false
 }
 return true
}



const casebook=[
 ['车站里的三分钟','## 项目背景\n西门站有三个出口。晚高峰观察的 18 位旅客里，7 位在扶梯口停下查地图。\n## 设计目标\n> 走出闸机，抬头就知道该往哪儿走。\n## 视觉方向\n- A 口 · 蓝色水纹，沿河步道\n- B 口 · 绿色树影，市民公园\n## 方案与验证\n[ ] 周五贴出两组等比路标\n[ ] 记录从闸机走到出口的用时'],
 ['日落后的十分钟',['河岸落日','17:42 · 老码头\n逆光拍桥，留一条亮色的河。','色彩采样','封面试样\n蓝灰底，橘红只放在日期上。'],[]],
 ['光与影 · 逆光摄影','## 课堂重点\n光源在主体背后时，先决定要保留轮廓还是暗部细节。\n## 例题与方法\n> 同一扇窗边，拍两张不同的肖像。\n- 对天空测光，人物变成剪影\n- 对脸部测光，窗外接近纯白\n## 课后问题\n[ ] 加一张白纸补光，比较发丝边缘和面部阴影。'],
 ['书店动线复盘',['问题\n为何读者总在门口停下？','观察\n推荐桌挡住了后排书架。','假设\n进门看不到分类牌。','尝试\n推荐桌靠墙，让出中间通道。','验证\n周六统计进店后走到后排的人数。'],[[0,1],[0,2],[1,3],[2,4]]],
 ['雨天也逛市集',['主题\n给雨天一个出门的理由','声音\n录下雨滴敲打不同摊棚的节奏','互动\n收集游客伞面的颜色','装置\n用透明雨伞拼一条彩色走廊','小样\n先找三家摊主试搭一米'],[[0,1],[0,2],[0,3],[3,4]]],
 ['校刊春季号 · 选题会','## 议题\n3 月 6 日　图书馆二楼\n这期封面留给谁？\n## 决定\n以「六点的校园」为主题，跟拍开门最早的三位工作人员。\n## 跟进事项\n|负责人|交付内容|截止|\n|林一|食堂采访|3 月 9 日|\n|安然|封面样张|3 月 12 日|\n[ ] 周五一起选片'],
 ['泉州 · 两天一夜','## 目的地\n住在西街附近，步行看老城。两人预算 980 元。\n## 行程安排\n|时间|地点|安排|\n|周六上午|开元寺|看东西塔|\n|周六傍晚|西街|拍屋脊日落|\n|周日上午|蟳埔村|逛渔港|\n## 出发前清单\n[x] 订好民宿\n[ ] 带相机电池、雨伞和防晒'],
 ['早餐铺开门前 · 30 秒','## 开场镜头　00–05 秒\n黑场，卷帘门拉起。切到第一束灯光落在案板上。\n## 场景与旁白　05–24 秒\n|景别|画面|声音|\n|特写|面团落下|揉面声|\n|中景|蒸笼揭盖|第一班公交进站|\n> 城市还没醒，巷口已经热了。\n## 收尾　24–30 秒\n纸袋递出，镜头停在玻璃窗上的雾气。']
]
function caseNotes(i){
 return casebook[i][1].map((t,j)=>({t,x:j%2?52:2,y:16+Math.floor(j/2)*(i===1?225:164),artKind:i===1?['sun','','palette',''][j]:'',shape:i===1?0:[1,0,2,0,1][j]}))
}
function casePreview(i){
 const [title,body,edges]=casebook[i]
 if(!edges)return '<div class="sampleDoc"><strong>'+title+'</strong>'+richBlocks({body}).replace(/<button[^>]*>/g,'<span>').replaceAll('</button>','</span>').replace(/<input[^>]*>/g,'□ ')+'</div>'
 return '<div class="sampleBoard">'+(edges.length?'<svg viewBox="0 0 100 100">'+edges.map(([a,b])=>'<path d="M'+(a%2?75:25)+' '+(16+Math.floor(a/2)*34)+' L'+(b%2?75:25)+' '+(16+Math.floor(b/2)*34)+'"/>').join('')+'</svg>':'')+caseNotes(i).map(n=>'<div class="shape'+n.shape+'">'+(n.artKind?art({kind:n.artKind}):esc(n.t))+'</div>').join('')+'</div>'
}