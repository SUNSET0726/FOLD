'use strict'
let editorSession=null
function retireEditor(){
 editorSession?.destroy();editorSession=null
 document.querySelectorAll('.floatTools,.workPanel').forEach(n=>n.remove())
 document.body.classList.remove('panelOpen','focusMode','pageMode')
}
function legacyHTML(x){
 const holder=document.createElement('div')
 holder.innerHTML=richBlocks(x)
 let list=null,table=null
 for(const child of [...holder.children]){
  if(child.matches('.tableRow')){
   if(!table){table=document.createElement('table');child.before(table)}
   const tr=table.insertRow()
   for(const cell of child.children)tr.insertCell().textContent=cell.textContent
   child.remove();continue
  }
  table=null
  if(child.matches('.task,.bullet')){
   const task=child.matches('.task'),kind=task?'taskList':'bulletList'
   if(!list||list.dataset.type!==kind){list=document.createElement('ul');list.dataset.type=kind;child.before(list)}
   const li=document.createElement('li')
   if(task){li.dataset.type='taskItem';li.dataset.checked=String(child.querySelector('input').checked);child.querySelector('input').remove()}
   li.innerHTML='<p>'+child.innerHTML+'</p>';list.append(li);child.remove();continue
  }
  list=null
  if(child.dataset.ref){child.dataset.fold=child.dataset.ref;child.replaceChildren()}
  else if(child.matches('div')){const p=document.createElement('p');if(child.innerHTML!=='<br>')p.innerHTML=child.innerHTML;child.replaceWith(p)}
  else if(child.matches('pre')){const code=document.createElement('code');code.className='language-'+child.dataset.lang;code.textContent=child.textContent;child.replaceChildren(code)}
 }
 return holder.innerHTML
}
function deskBar(){
 const tool=(key,label,tip)=>B('cmd:'+key,label,'',tip||label)
 return '<div class="formatbar" role="toolbar" aria-label="排版">'+
 '<select id="blockChoice" aria-label="段落样式"><option value="0">正文</option><option value="1">标题一</option><option value="2">标题二</option><option value="3">标题三</option></select>'+
 '<select id="familyChoice" aria-label="字体"><option value="">默认字体</option><option>宋体</option><option>楷体</option><option>Arial</option><option>Georgia</option></select>'+
 '<select id="sizeChoice" aria-label="字号">'+[12,14,16,18,20,24,28,32,36,48].map(n=>'<option '+(n===S.size?'selected':'')+'>'+n+'</option>').join('')+'</select>'+
 toolbarButtons()+tool('color','A','文字颜色')+tool('highlight','高亮')+tool('align','对齐')+tool('line','行距')+tool('bulletList','列表')+tool('orderedList','编号')+tool('taskList','待办')+tool('blockquote','引用')+tool('codeBlock','代码')+tool('table','表格')+tool('brush','格式刷')+tool('clear','清除格式')+'</div>'
}
function toolbarButtons(){
 return B('cmd:bold','<b>B</b>','','加粗')+B('cmd:italic','<em>I</em>','','斜体')+B('cmd:underline','<u>U</u>','','下划线')+B('cmd:strike','<s>S</s>','','删除线')
}
function modernEditor(x){
 return editable(x)+(x.foldSourceIds?.length?B('foldOrigins',I('idea',16)+'灵感来源 · '+x.foldSourceIds.length,'weaveOriginBtn'):'')+deskBar()+'<div id="article"></div><textarea id="paper" hidden>'+esc(x.body)+'</textarea><div class="tools">'+B('ai',I('ai',21)+'小折'+next,'helper')+'<div>'+[['heading','格式'],['insert','灵感'],['photo','图片'],['link','链接'],['outline','大纲'],['more','更多']].map(([k,t])=>icon('tool:'+k,k,t)).join('')+'</div></div><div class="editorFoot"><small id="wordTotal"></small>'+B('cmd:focus','专注')+B('cmd:page','页面')+B('cmd:minus','−','缩小')+'<small id="zoomValue">100%</small>'+B('cmd:plus','＋','放大')+'</div>'
}
function setupEditor(x){
 const host=$('#article'),paper=$('#paper')
 const initialBody=x.body
 let initialDoc
 const useJSON=x.content&&x.plain===x.body
 const content=useJSON?x.content:legacyHTML(x)
 function createRef(key){
  const div=document.createElement('div'),v=x.refs?.find(t=>t.id===key)||find(key)
  div.className='embedded';div.contentEditable='false'
  if(v)div.innerHTML=B('source:'+key,art(v)+'<small>'+esc(v.title)+' ↗</small>','reference')+(v.kind==='audio'&&v.src?'<audio controls src="'+esc(v.src)+'"></audio>':'')
  else div.textContent='灵感已移除'
  if(v?.kind==='photo')stylePhoto(div,v)
  return div
 }
 const bubble=document.createElement('div');bubble.className='floatTools';bubble.hidden=true
 bubble.innerHTML=toolbarButtons()+B('cmd:link','链接')+B('foldback','折回灵感')+B('spread','到画布')+B('ai','✦ 小折','blue')
 document.body.append(bubble)
 function selection(ed){
  if(!host.isConnected||!ed)return
  const {from,to}=ed.state.selection
  const str=ed.state.doc.textBetween(from,to,'\n')
  const pos=ed.state.doc.resolve(from)
  const index=pos.depth?pos.index(0):0
  let offset=0
  for(let i=0;i<index;i++)offset+=foldText(ed.state.doc.child(i).toJSON()).length+1
  const line=ed.state.doc.maybeChild(index)?.toJSON()
  if(line){const flat=foldText(line),piece=pos.parent.textContent
   offset+=Math.max(0,flat.indexOf(piece))+pos.parentOffset}
  if(str&&x.body.slice(offset,offset+str.length)!==str){const j=x.body.indexOf(str);if(j>=0)offset=j}
  paper.setSelectionRange(offset,offset+str.length)
  for(const b of document.querySelectorAll('[data-act^="cmd:"]')){
   const k=b.dataset.act.slice(4)
   if(k.startsWith('justify-'))b.setAttribute('aria-pressed',String(ed.isActive({textAlign:k.slice(8)})))
   if(['bold','italic','underline','strike','taskList','orderedList','bulletList','blockquote','codeBlock','highlight'].includes(k))b.setAttribute('aria-pressed',String(ed.isActive(k)))
  }
  for(const k of ['undo','redo'])main.querySelector('[data-act="'+k+'"]').disabled=!ed.can()[k]()
  $('#blockChoice').value=String(ed.getAttributes('heading').level||0)
  const attr=ed.getAttributes('textStyle')
  $('#sizeChoice').value=String(parseInt(attr.fontSize)||S.size);$('#familyChoice').value=attr.fontFamily||'';$('.formatbar').querySelectorAll('select').forEach(s=>s.refreshLabel?.())
  $('#wordTotal').textContent=ed.getText().replace(/\s/g,'').length+' 字'
  bubble.hidden=true
  if(str.trim()&&!dlg.open&&ed.isFocused){
   if(!localStorage.getItem('fold.tip.selection'))hintFor('selection')
   const r=ed.view.coordsAtPos(from)
   if(r.top>50&&r.top<innerHeight){
    bubble.hidden=false;bubble.style.top=Math.max(8,r.top-52)+'px';bubble.style.left=Math.min(innerWidth-bubble.offsetWidth-10,Math.max(10,r.left-50))+'px'
   }
  }
 }
 function change(ed,plain){
  if(!host.isConnected)return
  if(initialDoc?.eq(ed.state.doc))plain=initialBody
  if(!x.originalFold)x.originalFold={body:x.body,at:Date.now()}
  checkpoint(x);x.content=ed.getJSON();x.plain=x.body=paper.value=plain
  selection(ed)
  x.cursor={at:paper.selectionStart,pos:ed.state.selection.from,writing:true};changed()
 }
 const ed=editorSession=foldEngine({host,content,ref:createRef,change,select:selection,drop:(key,pos)=>{const v=find(key);if(v)insertReference(x,v,pos)},paste:f=>media(f,'photo',f.name,true)})
 initialDoc=ed.state.doc
 host.historyStep=k=>ed.chain().focus()[k]().run()
 host.restore=()=>ed.commands.focus()
 host.position=at=>{
  let remaining=at,place=1,done=false
  ed.state.doc.forEach((node,pos)=>{
   if(done)return
   const flat=foldText(node.toJSON())
   if(remaining<=flat.length){place=pos+1+Math.min(node.content.size,Math.max(0,remaining-Math.max(0,flat.indexOf(node.textContent))));done=true}
   remaining-=flat.length+1
  })
  ed.commands.setTextSelection(done?place:ed.state.doc.content.size-1)
 }
 host.applyStyle=p=>deskCommand(['heading','bold','italic','strike','bulletList','taskList','blockquote','codeBlock'][+p])
 host.insertMarkup=s=>ed.chain().focus().insertContent(legacyHTML({body:s})).run()
 host.addEventListener('focusin',()=>document.body.classList.add('writing'))
 host.addEventListener('focusout',()=>bubble.hidden=true)
 const prevent=e=>{if(e.target.closest('button'))e.preventDefault()}
 for(const el of [bubble,$('.formatbar'),$('.tools'),$('main header')])el.onmousedown=prevent
 $('#blockChoice').onchange=e=>+e.target.value?ed.chain().focus().setHeading({level:+e.target.value}).run():ed.chain().focus().setParagraph().run()
 bindFonts($('#familyChoice'),value=>value?ed.chain().focus().setFontFamily(value).run():ed.chain().focus().unsetFontFamily().run() )
 for(const key of ['blockChoice','sizeChoice'])stylePicker($('#'+key))
 mountPocket(ed);mountRibbon(ed,host)
 $('#sizeChoice').onchange=e=>ed.chain().focus().setFontSize(e.target.value+'px').run()
 selection(ed)
 tableControls(ed)
}
function insertReference(doc,v,pos){
 doc.refs??=[]
 if(!doc.refs.some(n=>n.id===v.id))doc.refs.push(structuredClone(v))
 const ed=editorSession
 if(v.attachment&&v.kind==='photo')hintFor('image')
 const chain=ed.chain().focus()
 if(pos!=null)chain.setTextSelection(pos)
 else if(ed.state.selection.empty){
  const at=ed.state.selection.$from
  for(let level=at.depth;level>0;level--){
   if(['bulletList','orderedList','taskList'].includes(at.node(level).type.name))
    return chain.insertContentAt(at.after(level),{type:'foldRef',attrs:{key:v.id}}).run()
  }
 }
 return chain.insertContent({type:'foldRef',attrs:{key:v.id}}).run()
}
function deskCommand(k){
 const ed=editorSession
 if(!ed)return
 const chain=$('.pocket section:not([hidden])')?ed.chain():ed.chain().focus()
 const commands={heading:'toggleHeading',bold:'toggleBold',italic:'toggleItalic',strike:'toggleStrike',underline:'toggleUnderline',bulletList:'toggleBulletList',orderedList:'toggleOrderedList',taskList:'toggleTaskList',blockquote:'toggleBlockquote',codeBlock:'toggleCodeBlock',highlight:'toggleHighlight',indent:'indent',outdent:'outdent'}
 if(k.startsWith('justify-'))return chain.setTextAlign(k.slice(8)).run()
 if(k==='codeBlock')return languageBlock(ed)
 if(commands[k]){if(dlg.open)dlg.close();chain[commands[k]](k==='heading'?{level:2}:undefined).run();return}
 if(k==='clear')return chain.unsetAllMarks().clearNodes().run()
 if(k==='table')return tableSetup()
 if(k==='link')return ask('添加链接',ed.getAttributes('link').href||'',url=>ed.chain().focus().extendMarkRange('link').setLink({href:url}).run(),'https://')
 if(k==='focus'||k==='page'){document.body.classList.toggle(k==='focus'?'focusMode':'pageMode');return}
 if(k==='minus'||k==='plus'){const z=Math.max(70,Math.min(160,parseInt($('#zoomValue').textContent)+(k==='minus'?-10:10)));$('#zoomValue').textContent=z+'%';$('#article').style.zoom=z+'%';return}
 if(k==='brush'){
  if(ed.foldBrush){chain.unsetAllMarks();for(const m of ed.foldBrush)chain.setMark(m.type,m.attrs);chain.run();ed.foldBrush=null;toast('格式已应用')}
  else{ed.foldBrush=ed.state.selection.$from.marks().map(v=>v.toJSON());toast('选中另一段，再点格式刷')}
  return
 }
 if(['align','line','color'].includes(k)){
  const el=main.querySelector('[data-act="cmd:'+k+'"]'),r=el.getBoundingClientRect()
  const pop=document.createElement('div');pop.className='floatTools popup'
  const values=k==='align'?['left','center','right','justify']:k==='line'?['1.2','1.5','1.8','2']:['#141619','#376eff','#d14837','#078461','#7957c7']
  values.forEach((value,i)=>{const btn=document.createElement('button');btn.textContent=k==='align'?['左对齐','居中','右对齐','两端'][i]:k==='color'?'●':value;if(k==='color')btn.style.color=value
   btn.onmousedown=e=>e.preventDefault()
   btn.onclick=()=>{chain[k==='align'?'setTextAlign':k==='line'?'setLineHeight':'setColor'](value).run();pop.remove()}
   pop.append(btn)})
  document.body.append(pop);pop.style.top=(r.bottom+pop.offsetHeight+8>innerHeight?Math.max(8,r.top-pop.offsetHeight-4):r.bottom)+'px';pop.style.left=Math.max(8,Math.min(innerWidth-pop.offsetWidth-8,r.left))+'px'
 }
}
document.addEventListener('pointerdown',e=>{for(const el of document.querySelectorAll('.popup'))if(!el.contains(e.target))el.remove()})
addEventListener('scroll',()=>{for(const el of document.querySelectorAll('.floatTools'))el.hidden=true},{passive:true})

function sidePanel(kind){
 const ed=editorSession
 if(!ed||innerWidth<900)return false
 const old=$('.workPanel');old?.remove()
 if(old?.dataset.kind===kind){document.body.classList.remove('panelOpen');if(history.state.mode)history.back();return true}
 const el=document.createElement('div');el.className='workPanel';el.dataset.kind=kind
 const doc=find(id)
 let content='',name=''
 if(kind==='insert'){
  name='灵感素材'
  content='<input placeholder="搜索灵感" aria-label="搜索灵感">'+(ideas().map(v=>B('ref:'+v.id,art(v)+'<span>'+esc(v.title)+'</span>','sourceTile')).join('')||none('先收集一点灵感吧 ^^'))
 }else if(kind==='outline'){
  name='文档大纲'
  ed.state.doc.descendants((n,pos)=>{if(n.type.name==='heading')content+=B('locate:'+pos,esc(n.textContent),'line')})
  content||='<p class="hint">还没有标题</p>'
 }else if(kind==='ai'){
  name='小折'
  content=writingActions.map((t,i)=>line('prompt:'+i,'ai',t)).join('')+line('onceMenu','model','切换模型')
 }else if(kind==='comments'){
  name='评论 · 本地演示';content=(doc.comments||[]).map((v,i)=>line('reply:'+i,'idea',v,'回复')).join('')+primary('reply','添加评论')
 }else if(kind==='versions'){
  name='历史版本';content=line('checkpoint','save','保存当前版本')+(doc.versions||[]).map((v,i)=>line('revision:'+i,'clock',new Date(v.at).toLocaleString(),v.title)).join('')
 }else if(kind==='replaceText'){
  name='查找替换';content='<div class="fields"><input placeholder="查找" aria-label="查找"><input placeholder="替换为" aria-label="替换为"><small></small><div class="pair"><button>上一处</button><button>下一处</button></div><div class="pair"><button>替换</button><button>全部替换</button></div></div>'
 }else return false
 el.innerHTML='<div class="grip"></div>'+title(name,icon('hidePanel','close','关闭面板'))+content
 document.body.append(el);document.body.classList.add('panelOpen');pushMode(kind)
 const grip=el.firstChild
 grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);grip.onpointermove=v=>document.body.style.setProperty('--panelWidth',Math.max(240,Math.min(innerWidth*.4,innerWidth-v.clientX))+'px');grip.onlostpointercapture=()=>grip.onpointermove=null}
 if(kind==='insert'){
  const query=el.querySelector('input')
  query.oninput=()=>el.querySelectorAll('.sourceTile').forEach(b=>b.hidden=!b.textContent.includes(query.value))
  el.querySelectorAll('.sourceTile').forEach(b=>{b.draggable=true;b.ondragstart=e=>e.dataTransfer.setData('application/fold-ref',b.dataset.act.slice(4))})
 }
 if(kind==='replaceText')wireFind(el,ed)
 return true
}
function wireFind(el,ed){
 const [q,r]=el.querySelectorAll('input'),buttons=el.querySelectorAll('.fields button')
 let index=0
 const matches=()=>{const out=[];if(q.value)ed.state.doc.descendants((n,p)=>{if(n.isText)for(let i=0;(i=n.text.indexOf(q.value,i))!==-1;i+=q.value.length)out.push({from:p+i,to:p+i+q.value.length})});return out}
 const show=(step=0)=>{const list=matches();index=list.length?(index+step+list.length)%list.length:0
 el.querySelector('small').textContent=list.length?(index+1)+' / '+list.length:'没有匹配'
 if(window.Highlight&&CSS.highlights){
  const ranges=list.map(m=>{const r=new Range(),a=ed.view.domAtPos(m.from),b=ed.view.domAtPos(m.to);r.setStart(a.node,a.offset);r.setEnd(b.node,b.offset);return r})
  CSS.highlights.set('foldhits',new Highlight(...ranges))
  if(ranges.length)CSS.highlights.set('foldcurrent',new Highlight(ranges[index]))
  else CSS.highlights.delete('foldcurrent')
 }
 if(list.length)ed.chain().setTextSelection(list[index]).scrollIntoView().run()
 buttons.forEach(b=>b.disabled=!list.length)}
 q.oninput=()=>{index=0;show()}
 buttons.forEach((btn,i)=>btn.onclick=()=>{
  if(i<2)return show(i?1:-1)
  const list=matches(),set=i===2?list.slice(index,index+1):list.reverse()
  ed.commands.command(({tr})=>{for(const m of set)tr.insertText(r.value,m.from,m.to);return true});show()
 })
 const observer=new MutationObserver(()=>{if(!el.isConnected){observer.disconnect();CSS.highlights?.delete('foldhits');CSS.highlights?.delete('foldcurrent')}})
 observer.observe(document.body,{childList:true,subtree:true})
 show();q.focus()
}
function interceptEditor(a,p){
 if(!editorSession||view!=='editor')return false
 if(a==='finish'){
  dlg.close();$('.formatbar').classList.remove('expanded');editorSession.commands.blur();document.body.classList.remove('writing')
  if(find(id)?.cursor)find(id).cursor.writing=false
  persist();return true
 }
 if(a==='cmd'){deskCommand(p);return true}
 if(a==='hidePanel'){if(history.state.mode)history.back();document.body.classList.remove('panelOpen');$('.workPanel')?.remove();return true}
 if(a==='tool'&&p==='outline'&&innerWidth<900){
  let list=''
  editorSession.state.doc.descendants((n,pos)=>{if(n.type.name==='heading')list+=line('locate:'+pos,'heading',n.textContent||'无标题')})
  sheet('文档大纲',list||'<p class="hint">还没有标题</p>');return true
 }
 if(a==='locate'){if(dlg.open)dlg.close();editorSession.chain().focus().setTextSelection(+p+1).scrollIntoView().run();return true}
 if(a==='tool'&&p==='heading'){keyboardBar();return true}
 if(a==='format'){keyboardBar();return true}
 if(a==='tool'&&p==='link'&&!editorSession.state.selection.empty){deskCommand('link');return true}
 if(a==='tool'&&['outline','insert'].includes(p))return sidePanel(p)
 if(['ai','versions','replaceText','comments'].includes(a)&&innerWidth>=900){if(dlg.open)dlg.close();return sidePanel(a)}
 if(a==='replaceText'){sheet('查找与替换','<div class="fields"><input id="needle" placeholder="查找"><input id="replacement" placeholder="替换为"><small></small><div class="pair"><button>上一处</button><button>下一处</button></div><div class="pair">'+primary('replaceOne','替换')+primary('replaceAll','替换全部')+'</div></div>');wireFind(dlg.querySelector('.fields'),editorSession);return true}
 return false
}
function keyboardBar(){
 if(dlg.open)dlg.close()
 const el=$('.formatbar');el.classList.toggle('expanded')
 if(el.classList.contains('expanded')&&innerWidth<900)document.activeElement?.blur()
 else editorSession.commands.focus()
}
let lastVpHeight=0,focusScrollTimer
function revealFocusedInput(){
 const el=document.activeElement
 if(!el||!el.matches?.('input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=button],[type=submit]),textarea:not(#paper)'))return
 if(el.closest('#article'))return
 requestAnimationFrame(()=>el.scrollIntoView({block:'center',inline:'nearest'}))
}
function viewportUpdate(){
 const v=window.visualViewport
 if(!v)return
 const ime=Math.max(0,Math.round(innerHeight-v.height-v.offsetTop))
 document.documentElement.style.setProperty('--ime',ime+'px')
 if(v.height<lastVpHeight-40||ime>40)revealFocusedInput()
 lastVpHeight=v.height
}
window.visualViewport?.addEventListener('resize',viewportUpdate)
window.visualViewport?.addEventListener('scroll',viewportUpdate)
window.addEventListener('resize',viewportUpdate)
document.addEventListener('focusin',e=>{
 if(!e.target?.matches?.('input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=button],[type=submit]),textarea:not(#paper)'))return
 if(e.target.closest('#article'))return
 clearTimeout(focusScrollTimer)
 focusScrollTimer=setTimeout(()=>{revealFocusedInput();setTimeout(revealFocusedInput,180)},200)
})

function stylePhoto(el,v){
 const button=el.querySelector('.reference')
 if(!button)return
 button.style.width=(v.width||100)+'%'
 button.style.marginInline=v.align==='left'?'0 auto':v.align==='right'?'auto 0':'auto'
 button.classList.add('docPhoto')
 const caption=button.querySelector('small')
 caption.textContent=v.caption||'';caption.hidden=!v.caption
}
function photoTools(doc,key){
 const v=doc.refs.find(n=>n.id===key)
 const ed=editorSession
 let nodePos=null
 ed.state.doc.descendants((n,pos)=>{if(n.type.name==='foldRef'&&n.attrs.key===key)nodePos=pos})
 sheet('文档图片',art(v)+'<div class="fields"><label>图片宽度 <output class="blue"></output><input type="range" min="20" max="100" value="'+(v.width||100)+'"></label><select aria-label="位置"><option value="left">靠左</option><option value="center">居中</option><option value="right">靠右</option></select><input maxlength="120" placeholder="图片说明" value="'+esc(v.caption||'')+'"><div class="pair"><button class="swap blue">替换图片</button><button class="discard danger">移除图片</button></div>'+(ideas().some(n=>n.id===key)?line('open:'+key,'idea','查看灵感'):line('collectAttachment:'+key,'idea','存为灵感'))+primary('applyImage','完成')+'</div>')
 const [width,caption]=dlg.querySelectorAll('input'),align=dlg.querySelector('select'),pic=dlg.querySelector('.picture')
 let src=v.src
 align.value=v.align||'center'
 width.oninput=align.onchange=()=>{dlg.querySelector('output').textContent=width.value+'%';rangeTrack(width);pic.style.cssText='display:block;object-fit:contain;height:auto;max-height:28vh;width:'+width.value+'%;margin-inline:'+(align.value==='right'?'auto 0':align.value==='left'?'0 auto':'auto')}
 width.oninput()
 dlg.querySelector('.swap').onclick=()=>chooseFile('image/*',file=>{const reader=new FileReader();reader.onload=()=>{pic.src=src=reader.result};reader.readAsDataURL(file)})
 dlg.querySelector('.discard').onclick=()=>{dlg.close();if(nodePos!==null)ed.chain().focus().deleteRange({from:nodePos,to:nodePos+1}).run()}
 dlg.querySelector('.primary').onclick=e=>{
  e.stopPropagation();Object.assign(v,{width:+width.value,align:align.value,caption:caption.value.trim(),src})
  for(const button of main.querySelectorAll('.reference'))if(button.dataset.act==='source:'+key){
   button.querySelector('img').src=src;stylePhoto(button.parentElement,v)
  }
  changed();dlg.close()
 }
}
function tableControls(ed){
 const box=document.createElement('div');box.className='tableControls'
 const entries={addRowAfter:'加行',addColumnAfter:'加列',mergeOrSplit:'合并 / 拆分',deleteRow:'删行',deleteColumn:'删列',deleteTable:'删除表格'}
 for(const [key,text] of Object.entries(entries)){
  const button=document.createElement('button');button.textContent=text;button.onmousedown=e=>e.preventDefault()
  button.onclick=()=>ed.chain().focus()[key]().run();box.append(button)
 }
 $('.ribbon').after(box)
 function sync(){box.hidden=!ed.isActive('table');[...box.children].forEach((el,i)=>el.disabled=!ed.can()[Object.keys(entries)[i]]())}
 ed.on('selectionUpdate',sync);ed.on('update',sync);sync()
}


const boardMemory=new WeakMap()
function recordBoard(doc){
 let h=boardMemory.get(doc)
 if(!h){h={list:[],index:-1,zoom:1};boardMemory.set(doc,h)}
 const shot=JSON.stringify([doc.notes,doc.connections||[],doc.strokes||[],inkLayers(doc)])
 if(h.list[h.index]?.content!==shot){
  h.list.splice(h.index+1);h.list.push({content:shot,layer:activeInk(doc).id})
  while(h.list.length>1&&(h.list.length>24||h.list.reduce((n,s)=>n+s.content.length,0)>12000000))h.list.shift()
  h.index=h.list.length-1
 }
 if($('.boardActions')){
  $('.boardActions [data-board=undo]').disabled=h.index<1
  $('.boardActions [data-board=redo]').disabled=h.index>=h.list.length-1
 }
 return h
}
function mountBoard(){
 const board=$('.board'),doc=find(id),mem=recordBoard(doc),items=[...board.querySelectorAll('.sticky')]
 const editable=i=>!doc.notes[i]?.locked&&!doc.notes[i]?.hidden
 items.forEach((el,i)=>{
  const n=doc.notes[i];el.style.display=n.hidden?'none':''
  if(n.locked){el.inert=true;el.style.pointerEvents='none'}
  el.style.opacity=n.alpha??1
 })
 const bar=$('.boardbar'),wrap=document.createElement('div'),sel=new Set()
 items.forEach((el,i)=>{const family=doc.notes[i].font;if(family&&/^[a-zA-Z0-9_-]+$/.test(family))el.style.fontFamily=family})
 wrap.className='boardViewport'
 board.before(wrap);wrap.append(board);recordBoard(doc)
 let multi=false,points=new Map(),pinch=0,drag=null,hold,linking=false,lastTap=0,lastIndex=-1
 const controls=document.createElement('div')
 controls.className='mapControls'
 controls.innerHTML='<button data-board="out" aria-label="缩小画布">−</button><button data-board="reset" aria-label="重置缩放">100%</button><button data-board="in" aria-label="放大画布">＋</button><button data-board="fit" aria-label="定位全部内容">'+I('fit',19)+'</button>'
 const trigger=document.createElement('button')
 trigger.dataset.board='layers';trigger.className='layerToggle';trigger.ariaLabel='图层'
 trigger.innerHTML=layerIcon('layers')
 trigger.onclick=()=>showLayers(doc)
 main.append(trigger)
 main.classList.toggle('fineBoard',matchMedia('(pointer:fine)').matches&&!(navigator.maxTouchPoints>1&&/Mac|iPad/.test(navigator.platform)))
 if(mem.panelOpen)queueMicrotask(()=>{if(board.isConnected)showLayers(doc,true)})
 wrap.after(controls)
 const tool=(k,img,text)=>'<button data-board="'+k+'">'+I(img,22)+'<span>'+text+'</span></button>'
 function show(){
  items.forEach((n,i)=>n.classList.toggle('boardSelected',sel.has(i)))
  if((multi||sel.size)&&!history.state?.mode&&!dlg.open)pushMode('objects')
  mem.chosen=[...sel]
  const one=sel.size===1,chosen=doc.notes[[...sel][0]]
  bar.innerHTML=linking?'<span>点另一个对象来连接</span>'+tool('clear','close','取消'):!sel.size&&!multi?
   tool('select','selectObject','选择')+tool('add','insert','添加')+tool('pen','pen','画笔')+tool('source','idea','素材')+(doc.foldKey?tool('foldAI','ai','小折'):'')+(doc.connections?.length?tool('edges','connect','编辑连线'):''):
   !sel.size?'<span>点选多个对象，或拖动框选</span>'+tool('clear','close','完成'):
   (one?(chosen.folded?tool('unfold','restore','展开'):tool('edit',chosen.source?'go':'edit',chosen.source?'原件':chosen.picture?'替换':'编辑'))+tool('link','connect','连接'):tool('collapse','fold','收拢')+tool('group','board','组合'))+tool('delete','trash','删除')+tool('more','more','更多')+tool('clear','check','完成')
 }
 let tx=mem.tx??0,ty=mem.ty??0
 function place(){
  mem.tx=tx;mem.ty=ty;board.style.transform='translate('+tx+'px,'+ty+'px) scale('+mem.zoom+')'
  wrap.style.backgroundPosition=tx+'px '+ty+'px';wrap.style.backgroundSize=18*mem.zoom+'px '+18*mem.zoom+'px'
  controls.querySelector('[data-board=reset]').textContent=Math.round(mem.zoom*100)+'%'
 }
 function zoom(z,x=wrap.clientWidth/2,y=wrap.clientHeight/2){
  const v=Math.min(8,Math.max(.05,z)),ratio=v/mem.zoom
  tx=x-(x-tx)*ratio;ty=y-(y-ty)*ratio;mem.zoom=v;place()
 }
 function fit(){
  const ink=inkBounds(doc),items=Array.from(board.querySelectorAll('.sticky')).filter(el=>el.style.display!=='none')
  const left=Math.min(ink.left,...items.map(n=>n.offsetLeft)),top=Math.min(ink.top,...items.map(n=>n.offsetTop))
  const w=Math.max(ink.right,...items.map(n=>n.offsetLeft+n.offsetWidth))-left,h=Math.max(ink.bottom,...items.map(n=>n.offsetTop+n.offsetHeight))-top
  if(!items.length&&!isFinite(ink.left)){tx=ty=0;mem.zoom=1}
  else{mem.zoom=Math.min(1,(wrap.clientWidth-44)/w,(wrap.clientHeight-100)/h);tx=(wrap.clientWidth-w*mem.zoom)/2-left*mem.zoom;ty=(wrap.clientHeight-h*mem.zoom)/2-top*mem.zoom}
  place()
 }
 wrap.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false})
 wrap.addEventListener('gesturechange',e=>e.preventDefault(),{passive:false})
 let lastWidth=wrap.clientWidth,lastHeight=wrap.clientHeight
 const resizeBoard=new ResizeObserver(()=>{
  if(!wrap.isConnected){resizeBoard.disconnect();return}
  if(lastWidth===wrap.clientWidth&&lastHeight===wrap.clientHeight)return
  lastWidth=wrap.clientWidth;lastHeight=wrap.clientHeight;fit();paintBoard(doc)
 })
 resizeBoard.observe(wrap)
 paintBoard(doc)
 const repaint=new ResizeObserver(()=>{if(board.isConnected)paintBoard(doc);else repaint.disconnect()})
 for(const item of items)repaint.observe(item)
 board.locate=fit
 board.clearSelection=()=>{multi=linking=false;sel.clear();show()}
 const fx=mem.fx;mem.fx=null
 if(mem.count!==items.length&&!fx)fit();else place()
 if(fx&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  if(fx.kind==='collapse'&&items[fx.pileIndex]){
   const targetEl=items[fx.pileIndex],tx=targetEl.offsetLeft,ty=targetEl.offsetTop
   targetEl.animate([{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'scale(1.03)',offset:.72},{opacity:1,transform:'none'}],{duration:260,delay:130,easing:'cubic-bezier(.2,.92,.3,1)',fill:'backwards'})
   fx.sheets.forEach((sh,idx)=>{
    const ghost=document.createElement('div')
    ghost.className='foldSheet '+(sh.cl||'')
    ghost.setAttribute('aria-hidden','true')
    ghost.style.cssText='left:'+sh.x+'px;top:'+sh.y+'px;width:'+sh.w+'px;height:'+sh.h+'px'
    ghost.innerHTML=sh.html
    board.append(ghost)
    const dx=tx-sh.x+Math.min(idx,2)*4,dy=ty-sh.y+Math.min(idx,2)*4,rot=(idx%2?1:-1)*(2+Math.min(idx,3))
    const anim=ghost.animate([
     {transform:'translate3d(0,0,0) scale(1) rotate(0deg)',opacity:1},
     {transform:'translate3d('+(dx*.88)+'px,'+(dy*.88)+'px,0) scale(.96) rotate('+rot+'deg)',opacity:.92,offset:.68},
     {transform:'translate3d('+dx+'px,'+dy+'px,0) scale(.92) rotate('+(rot*.4)+'deg)',opacity:0}
    ],{duration:300,delay:Math.min(idx*22,110),easing:'cubic-bezier(.22,.95,.32,1)',fill:'forwards'})
    anim.onfinish=anim.oncancel=()=>ghost.remove()
   })
  }else if(fx.kind==='unfold'){
   const targets=[]
   for(let k=0;k<fx.count;k++){const el=items[fx.startIndex+k];if(el)targets.push([el,fx.from.x-el.offsetLeft,fx.from.y-el.offsetTop,k])}
   for(const [el,dx,dy,k] of targets){
    const rot=(k%2?1:-1)*(2.5+Math.min(k,3))
    el.animate([
     {transform:'translate3d('+dx+'px,'+dy+'px,0) scale(.88) rotate('+rot+'deg)',opacity:.3},
     {transform:'translate3d(0,0,0) scale(1.015) rotate(0deg)',opacity:1,offset:.82},
     {transform:'none',opacity:1}
    ],{duration:320,delay:Math.min(k*26,130),easing:'cubic-bezier(.18,.96,.28,1)',fill:'backwards'})
   }
  }
 }
 if(history.state?.mode==='objects'&&mem.chosen)for(const i of mem.chosen)if(items[i]&&editable(i))sel.add(i)
 if(history.state.mode==='ink')queueMicrotask(()=>pen(doc))
 mem.count=items.length
 if(history.state.mode==='objects'&&!sel.size)multi=true
 if(!items.length&&!doc.strokes?.length&&history.state.mode!=='ink'){
  const empty=document.createElement('div');empty.className='boardStart';empty.innerHTML=I('cat',78)+'<b>从一张图或一张便签开始</b><small>点下方「添加」，也可以从灵感箱选素材 ^^</small>';wrap.append(empty)
 }
 show()
 const run=k=>{
  const i=[...sel][0]
  if(k==='clear'){if(history.state.mode==='objects')history.back();board.clearSelection();return}
  if(k==='layers')return showLayers(doc)
  if(k==='add')return act('boardAdd')
  if(k==='source')return act('boardSource')
  if(k==='foldAI'){
   const picked=sel.size?[...sel].map(j=>doc.notes[j]).filter(Boolean):doc.notes.filter(n=>!n.hidden)
   const items=picked.map((n,idx)=>({id:n.source||n.blockKey||('n'+idx),title:(n.t||'画布素材').split('\n')[0],body:n.t||'',kind:n.picture?'photo':'text'}))
   return foldSparkPanel({
    surface:'free',items,title:doc.title||'自由画布',
    onAdopt:text=>{
     doc.notes.push({...materialSpace(board),t:text})
     changed();render();toast('已放到画布上 ^^')
    }
   })
  }
  if(k==='pen'){mem.layerObject=null;main.querySelector('.layerStack')?.syncLayer();wrap.querySelector('.boardStart')?.remove();return act('boardTool:pen')}
  if(k==='fit')return fit()
  if(k==='edges')return linkObjects(doc)
  if(k==='link'){linking=true;show();return}
  if(k==='edit'){
   if(doc.notes[i]?.folded)return run('openFold')
   if(doc.notes[i].picture&&!doc.notes[i].source)return chooseCover(src=>{doc.notes[i].picture=src;changed();render()})
   return act('note:'+i)
  }
  if(k==='collapse'){
   const ids=[...sel].sort((a,b)=>doc.notes[a].y-doc.notes[b].y||doc.notes[a].x-doc.notes[b].x)
   if(ids.length<2)return toast('至少选两个对象再收拢 ^^')
   const anchorX=Math.min(...ids.map(j=>doc.notes[j].x)),anchorY=Math.min(...ids.map(j=>doc.notes[j].y))
   const local=new Map(ids.map((j,idx)=>[j,idx]))
   const foldedItems=ids.map(j=>{const n=structuredClone(doc.notes[j]);n.dx=n.x-anchorX;n.dy=n.y-anchorY;delete n.cluster;return n})
   const innerEdges=[],outerEdges=[]
   const keepMap=new Map();let nextIdx=0
   const keptNotes=[]
   doc.notes.forEach((n,j)=>{if(!local.has(j)){keepMap.set(j,nextIdx++);keptNotes.push(n)}})
   const pileIndex=keptNotes.length
   const title=(foldedItems.find(n=>n.t?.trim())?.t.trim().split('\n')[0]||'折叠卡片').slice(0,18)
   const rank=Math.max(...ids.map(j=>doc.notes[j].stackRank??1e6))
   keptNotes.push({x:anchorX,y:anchorY,t:title,stackRank:rank,folded:{items:foldedItems,connections:innerEdges}})
   for(const e of doc.connections||[]){
    const aIn=local.has(e.from),bIn=local.has(e.to)
    if(aIn&&bIn)innerEdges.push({...e,from:local.get(e.from),to:local.get(e.to)})
    else if(aIn&&keepMap.has(e.to))outerEdges.push({...e,from:pileIndex,to:keepMap.get(e.to),fromSub:local.get(e.from)})
    else if(bIn&&keepMap.has(e.from))outerEdges.push({...e,from:keepMap.get(e.from),to:pileIndex,toSub:local.get(e.to)})
    else if(keepMap.has(e.from)&&keepMap.has(e.to))outerEdges.push({...e,from:keepMap.get(e.from),to:keepMap.get(e.to)})
   }
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const sheets=ids.slice(0,8).map(j=>{
     const el=items[j]
     return el?{x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight,cl:el.className.replace(/\bboardSelected\b/g,''),html:el.innerHTML}:null
    }).filter(Boolean)
    if(sheets.length)mem.fx={kind:'collapse',pileIndex,sheets}
   }
   doc.notes=keptNotes;doc.connections=outerEdges
   mem.chosen=[pileIndex];sel.clear();sel.add(pileIndex)
   changed();render();toast('已原地收拢为折叠卡片');return
  }
  if(k==='unfold'){
   const card=doc.notes[i]
   if(!card?.folded)return
   const keepMap=new Map();let nextIdx=0
   const nextNotes=[]
   doc.notes.forEach((n,j)=>{if(j!==i){keepMap.set(j,nextIdx++);nextNotes.push(n)}})
   const base=nextNotes.length
   const restored=(card.folded.items||[]).map(item=>{
    const n=structuredClone(item)
    n.x=card.x+(n.dx||0);n.y=card.y+(n.dy||0);delete n.dx;delete n.dy
    return n
   })
   nextNotes.push(...restored)
   const nextEdges=[]
   for(const e of doc.connections||[]){
    if(e.from===i&&keepMap.has(e.to)){
     const sub=Math.min(restored.length-1,Math.max(0,e.fromSub??0))
     const copy={...e,from:base+sub,to:keepMap.get(e.to)};delete copy.fromSub;nextEdges.push(copy)
    }else if(e.to===i&&keepMap.has(e.from)){
     const sub=Math.min(restored.length-1,Math.max(0,e.toSub??0))
     const copy={...e,from:keepMap.get(e.from),to:base+sub};delete copy.toSub;nextEdges.push(copy)
    }else if(keepMap.has(e.from)&&keepMap.has(e.to)){
     nextEdges.push({...e,from:keepMap.get(e.from),to:keepMap.get(e.to)})
    }
   }
   for(const e of card.folded.connections||[]){
    if(restored[e.from]&&restored[e.to])nextEdges.push({...e,from:base+e.from,to:base+e.to})
   }
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&items[i]){
    mem.fx={kind:'unfold',from:{x:items[i].offsetLeft,y:items[i].offsetTop},startIndex:base,count:restored.length}
   }
   doc.notes=nextNotes;doc.connections=nextEdges
   mem.chosen=[];sel.clear()
   if(history.state?.mode==='objects')history.replaceState({...history.state,mode:null},'')
   changed();render();toast('已原地展开');return
  }
  if(k==='renameFold'){
   const card=doc.notes[i];if(!card?.folded)return
   ask('重命名折叠卡片',card.t||'',name=>{card.t=name;changed();render()})
   return
  }
  if(k==='saveFoldCard'||k==='openFold'){
   const card=doc.notes[i];if(!card?.folded)return
   const seed=(card.folded.items||[]).map(n=>{
    const v=n.source&&find(n.source)
    if(v&&!v.deleted)return v
    return {id:uid(),kind:n.picture?'photo':n.artKind||'text',title:n.t||'画布素材',body:'',attachment:true,src:n.picture}
   })
   if(k==='openFold'){
    const origItems=card.folded.items||[]
    const blocks=origItems.map((n,idx)=>{
     const v=seed[idx],b=foldBlock(v)
     b.text=n.t||b.text;b.adopted=structuredClone(v);b.pileIdx=idx
     return b
    })
    const cardDraft={key:card.folded.key??=uid(),name:card.t||'折叠卡片',outline:card.folded.outline||'',blocks,refs:structuredClone(seed)}
    prepareFold(cardDraft,null,updated=>{
     card.t=updated.name.trim()||'折叠卡片'
     card.folded.outline=updated.outline||''
     const nextItems=[]
     updated.blocks.forEach((b,idx)=>{
      if(b.type==='divider')return
      const prev=b.pileIdx!=null?origItems[b.pileIdx]:null
      const v=foldRef(updated,b)
      if(prev){
       const copy=structuredClone(prev)
       copy.t=b.text||v?.title||''
       if(v?.kind==='photo'&&v.src)copy.picture=v.src
       nextItems.push(copy)
      }else{
       nextItems.push({x:card.x+(idx%2?42:0),y:card.y+Math.floor(idx/2)*140,dx:idx%2?42:0,dy:Math.floor(idx/2)*140,t:b.text||v?.title||'',source:v&&!v.attachment?v.id:undefined,artKind:v?.kind,picture:v?.kind==='photo'?v.src:v?.cover})
      }
     })
     card.folded.items=nextItems
     changed()
    })
    return
   }
   const blocks=seed.map(v=>({...foldBlock(v),adopted:structuredClone(v)}))
   const work={key:uid(),name:card.t||'折叠卡片',outline:'',blocks,refs:structuredClone(seed)}
   const cover=card.picture||seed.find(v=>v.kind==='photo'||v.cover)?.src||seed.find(v=>v.cover)?.cover||''
   const ideaCard={id:uid(),kind:'text',project:'',fav:false,title:work.name,body:blocks.map(b=>b.text).filter(Boolean).join(' ').slice(0,90),cover,time:'刚刚',revision:uid(),work}
   S.ideas=[ideaCard,...S.ideas];persist(true);toast('已存入灵感箱 ^^');return
  }
  if(k==='fold')return foldBoard(doc,[...sel])
  if(k==='more'){
   const foldedOne=sel.size===1&&doc.notes[i]?.folded
   sheet(foldedOne?(doc.notes[i].t||'折叠卡片'):('已选 '+sel.size+' 项'),
    foldedOne?line('boardPick:unfold','restore','原地展开')+line('boardPick:openFold','fold','进入折叠空间')+line('boardPick:saveFoldCard','save','存入灵感箱')+line('boardPick:renameFold','edit','重命名')+line('boardPick:copy','docs','复制'):
    line('boardPick:select','check','继续多选')+line('boardPick:foldAI','ai','小折联想')+line('boardPick:copy','docs','复制')+line('boardPick:fold','fold','折成一篇'))
   dlg.querySelectorAll('[data-act^="boardPick:"]').forEach(b=>b.onclick=e=>{e.stopPropagation();dlg.close();run(b.dataset.act.split(':')[1])})
   return
  }
  if(k==='delete'){mem.chosen=[];mem.layerObject=null;
   const map=new Map();let n=0
   doc.notes=doc.notes.filter((_,j)=>{if(sel.has(j))return false;map.set(j,n++);return true})
   doc.connections=(doc.connections||[]).filter(e=>map.has(e.from)&&map.has(e.to)).map(e=>({...e,from:map.get(e.from),to:map.get(e.to)}))
   changed();render();return
  }
  if(k==='select'){multi=true;show();return}
  if(['in','out','reset'].includes(k))return zoom(k==='reset'?1:mem.zoom+(k==='in'?.1:-.1))
  if(k==='undo'||k==='redo'){
   const index=mem.index+(k==='undo'?-1:1)
   if(!mem.list[index])return
   const snapshot=mem.list[index]
   mem.index=index
   ;[doc.notes,doc.connections,doc.strokes,doc.inkLayers]=JSON.parse(snapshot.content)
   if(!doc.inkLayers.some(layer=>layer.id===doc.activeInk))doc.activeInk=snapshot.layer
  }else if(k==='copy'){
   const group=uid(),map=new Map()
   for(const i of sel){const n=doc.notes[i];map.set(i,doc.notes.length);doc.notes.push({...n,x:Math.min(53,n.x+4),y:n.y+34,cluster:group})}
   for(const v of [...doc.connections||[]])if(map.has(v.from)&&map.has(v.to))doc.connections.push({...v,from:map.get(v.from),to:map.get(v.to)})
  }else if(k==='group'){
   const group=uid(),same=doc.notes[[...sel][0]]?.cluster
   const clear=same&&[...sel].every(i=>doc.notes[i].cluster===same)
   if(!clear&&sel.size<2)return toast('再选一个对象吧 ^^')
   for(const i of sel)doc.notes[i].cluster=clear?null:group
   toast(clear?'已取消组合':'已组合')
  }else return
  changed();render()
 }
 board.runTool=run
 for(const el of [bar,controls,$('.paperHead')])el.addEventListener('click',e=>{const btn=e.target.closest('[data-board]');if(btn){e.stopPropagation();run(btn.dataset.board)}})
 wrap.addEventListener('wheel',e=>{
  e.preventDefault()
  const r=wrap.getBoundingClientRect()
  if(e.ctrlKey||e.metaKey||e.altKey||(!e.shiftKey&&!e.deltaX&&Math.abs(e.deltaY)>=50))zoom(mem.zoom*Math.exp(-e.deltaY*.003),e.x-r.left,e.y-r.top)
  else{tx-=e.deltaX;ty-=e.deltaY;place()}
 },{passive:false})
 const dist=()=>{const [a,b]=[...points.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
 function clear(){
  clearTimeout(hold);drag?.box?.remove();drag=null;items.forEach(n=>n.classList.remove('dragging'));board.classList.remove('guideX','guideY')
 }
 let tap,pendingEdge
 const status=document.createElement('small')
 status.className='boardEditing'
 status.textContent='编辑中'
 const titleInput=$('.paperHead #name')
 titleInput.after(status)
 titleInput.enterKeyHint='done'
 titleInput.title=doc.title
 const head=titleInput.parentElement
 const actions=document.createElement('div')
 actions.className='nameActions'
 actions.innerHTML='<button type="button">取消</button><button type="button">完成</button>'
 head.append(actions)
 actions.onpointerdown=e=>e.preventDefault()
 actions.onmousedown=e=>e.preventDefault()
 actions.firstChild.onclick=()=>{titleInput.value=doc.title;finishName()}
 actions.lastChild.onclick=finishName
 titleInput.onfocus=()=>{head.classList.add('renaming');titleInput.select()}
 function finishName(){
  if(document.activeElement===titleInput)titleInput.blur()
  else commitName()
 }
 titleInput.onkeydown=e=>{
  if(e.key==='Escape'||e.key==='Enter'){
   e.stopPropagation()
   if(e.isComposing||e.keyCode===229)return
   e.preventDefault()
   if(e.key==='Escape')titleInput.value=doc.title
   titleInput.blur()
  }
 }
 function commitName(){
  head.classList.remove('renaming')
  const name=titleInput.value.trim()||doc.title||'自由画布'
  titleInput.value=titleInput.title=name
  titleInput.scrollLeft=0
  if(doc.title===name||find(id)!==doc)return
  doc.title=name
  document.title=name+' · FOLD'
  changed()
 }
 head.addEventListener('focusout',e=>{
  if(head.classList.contains('renaming')&&!actions.contains(e.relatedTarget)&&e.relatedTarget!==titleInput)commitName()
 })
 const saveTitle=()=>{if(document.activeElement===titleInput)commitName()}
 titleInput.addEventListener('focus',()=>{
  window.addEventListener('pagehide',saveTitle)
  titleInput.addEventListener('blur',()=>window.removeEventListener('pagehide',saveTitle),{once:true})
 })
 // Own multi-touch as one sequence even if WebKit cancels individual pointers.
 let fingers=null
 for(const type of ['gesturestart','gesturechange','gestureend'])
  wrap.addEventListener(type,e=>e.preventDefault(),{passive:false})
 function handleTouches(e){
  const touches=Array.from(e.touches)
  if(wrap.penDown||touches.some(t=>t.touchType==='stylus')){
   fingers=null;return
  }
  if(!fingers){
   if(e.type!=='touchstart'||touches.length<2||touches.some(t=>!wrap.contains(t.target)))return
   clear();points.clear();tap=pinch=null
   wrap.querySelector('.drawing')?.cancelTouch?.()
   fingers={start:e.timeStamp,orig:new Map(),moved:false}
  }
  if(e.cancelable)e.preventDefault()
  const f=fingers
  if(e.type==='touchcancel')f.moved=true
  for(const t of [...touches,...e.changedTouches]){
   if(!f.orig.has(t.identifier))f.orig.set(t.identifier,[t.clientX,t.clientY])
   const [x,y]=f.orig.get(t.identifier)
   if(Math.hypot(t.clientX-x,t.clientY-y)>7)f.moved=true
  }
  if(!touches.length){
   fingers=null
   if(!f.moved&&e.timeStamp-f.start<350&&[2,3].includes(f.orig.size))run(f.orig.size===2?'undo':'redo')
   return
  }
  if(touches.length!==2||f.orig.size!==2)return
  const [a,b]=touches,r=wrap.getBoundingClientRect()
  const x=(a.clientX+b.clientX)/2-r.left,y=(a.clientY+b.clientY)/2-r.top
  const d=Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
  f.anchor??={x:(x-tx)/mem.zoom,y:(y-ty)/mem.zoom,scale:d/mem.zoom}
  if(f.moved){
   mem.zoom=Math.max(.05,Math.min(8,d/f.anchor.scale))
   tx=x-f.anchor.x*mem.zoom;ty=y-f.anchor.y*mem.zoom;place()
  }
 }
 for(const type of ['touchstart','touchmove','touchend','touchcancel'])
  wrap.addEventListener(type,handleTouches,{capture:true,passive:false})
 wrap.penOnly=!!mem.penOnly
 wrap.addEventListener('pointerdown',e=>{
  if(e.pointerType==='pen'){
   fingers=null;if(mem.penOnly===undefined){mem.penOnly=wrap.penOnly=true;toast('已开启笔模式 · 双指撤销，三指重做')}
   points.clear();clear();tap=null
  }else if(e.pointerType==='touch'&&(fingers||wrap.penDown||wrap.penOnly&&Math.max(e.width,e.height)>38)){
   e.preventDefault();e.stopPropagation()
  }
 },true)
 wrap.onpointerdown=e=>{
  pendingEdge=null
  if(e.button!==0)return
  const drawing=wrap.querySelector('.drawing')
  if(drawing&&e.pointerType!=='touch')return
  const el=e.target.closest('.sticky'),i=items.indexOf(el)
  if(!points.size)tap=e.pointerType==='touch'?{time:e.timeStamp,orig:new Map()}:null
  tap?.orig.set(e.pointerId,e)
  points.set(e.pointerId,e);(drawing||el||wrap).setPointerCapture(e.pointerId)
  if(drawing&&points.size===1)return
  if(points.size>2){clear();pinch=null;return}
  if(drawing)drawing.cancelTouch?.()
  if(points.size===2){clear();const [a,b]=points.values(),r=wrap.getBoundingClientRect();pinch={scale:Math.max(1,dist())/mem.zoom,x:((a.x+b.x)/2-r.x-tx)/mem.zoom,y:((a.y+b.y)/2-r.y-ty)/mem.zoom};return}
  const n=doc.notes[i],ids=n?doc.notes.map((o,j)=>editable(j)&&(j===i||n.cluster&&o.cluster===n.cluster||sel.has(i)&&sel.has(j))?j:-1).filter(j=>j>=0):[]
  drag={x:e.x,y:e.y,left:tx,top:ty,i,ids,start:ids.map(j=>({...doc.notes[j]}))}
  hold=setTimeout(()=>{if(!drag||drag.moved||linking)return;multi=true;if(i>=0)sel.add(i);drag.held=true;show()},450)
  if(multi&&i===-1){const box=document.createElement('div');box.className='marquee';board.append(box);drag.box=box}
 }
 wrap.onpointermove=e=>{
  if(!points.has(e.pointerId))return
  const origin=tap?.orig.get(e.pointerId)
  if(origin&&Math.hypot(e.x-origin.x,e.y-origin.y)>9)tap=null
  points.set(e.pointerId,e)
  if(tap&&points.size>=2)return
  if(points.size===2&&pinch){const [a,b]=points.values(),r=wrap.getBoundingClientRect();mem.zoom=Math.max(.05,Math.min(8,dist()/pinch.scale));tx=(a.x+b.x)/2-r.x-pinch.x*mem.zoom;ty=(a.y+b.y)/2-r.y-pinch.y*mem.zoom;place();return}
  if(!drag)return
  const d=drag,dx=(e.x-d.x)/mem.zoom,dy=(e.y-d.y)/mem.zoom
  if(Math.abs(dx)+Math.abs(dy)<5&&!d.moved)return
  d.moved=true;clearTimeout(hold)
  if(d.box){
   const x=Math.min(e.x,d.x),y=Math.min(e.y,d.y),r=board.getBoundingClientRect()
   d.box.style.cssText='left:'+((x-r.x)/mem.zoom+board.scrollLeft)+'px;top:'+((y-r.y)/mem.zoom+board.scrollTop)+'px;width:'+Math.abs(dx)+'px;height:'+Math.abs(dy)+'px'
   sel.clear();items.forEach((el,i)=>{const a=el.getBoundingClientRect();if(editable(i)&&a.right>x&&a.left<Math.max(e.x,d.x)&&a.bottom>y&&a.top<Math.max(e.y,d.y))sel.add(i)});show();return
  }
  if(d.i<0){tx=d.left+e.x-d.x;ty=d.top+e.y-d.y;place();return}
  const w=board.clientWidth
  board.classList.remove('guideX','guideY')
  d.ids.forEach((i,j)=>{
   const el=items[i],n=doc.notes[i],v=d.start[j]
   let x=v.x*w/100+dx,y=v.y+dy
   if(doc.snap){x=Math.round(x/18)*18;y=Math.round(y/18)*18}
   if(d.ids.length===1)for(const other of items)if(other!==el){
    if(Math.abs(other.offsetLeft-x)<5){x=other.offsetLeft;board.style.setProperty('--gx',x+'px');board.classList.add('guideX')}
    if(Math.abs(other.offsetTop-y)<5){y=other.offsetTop;board.style.setProperty('--gy',y+'px');board.classList.add('guideY')}
   }
   n.x=x*100/w;n.y=y
   el.style.left=n.x+'%';el.style.top=n.y+'px';el.classList.add('dragging')
  });paintBoard(doc)
 }
 wrap.onpointerup=wrap.onpointercancel=e=>{
  if(!points.delete(e.pointerId))return
  if(e.type==='pointercancel')tap=null
  if(!points.size&&tap&&[2,3].includes(tap.orig.size)&&e.timeStamp-tap.time<300){
   const action=tap.orig.size===2?'undo':'redo'
   tap=null;clear();run(action);return
  }
  if(drag?.moved&&drag.i>=0)changed()
  if(drag&&!drag.moved&&!drag.held&&e.type==='pointerup'){
   const i=drag.i
   if(i<0){
    const hit=!multi&&!linking&&board.edgeAt?.(e)
    if(hit)pendingEdge=hit
    else run('clear')
   }
   else if(linking){
    const from=[...sel][0]
    if(i!==from){(doc.connections??=[]).push({from,to:i,bend:false});changed();paintBoard(doc);run('clear')}
   }else if(multi||e.shiftKey){multi=true;sel.has(i)?sel.delete(i):sel.add(i);show()}
   else{
    mem.layerObject=i;main.querySelector('.layerStack')?.syncLayer()
    sel.clear();sel.add(i);show()
    if(lastIndex===i&&Date.now()-lastTap<320)run('edit')
    lastTap=Date.now();lastIndex=i
   }
  }
  clear()
 }
 wrap.addEventListener('click',e=>{
  if(pendingEdge){
   e.stopPropagation()
   linkObjects(doc,pendingEdge);pendingEdge=null;return
  }
  if(e.target.closest('.sticky')){e.stopPropagation();if(!e.detail){sel.clear();sel.add(items.indexOf(e.target.closest('.sticky')));show()}}},true)
}

function foldBoard(doc,ids){
 const spatial=ids.slice().sort((a,b)=>doc.notes[a].y-doc.notes[b].y||doc.notes[a].x-doc.notes[b].x)
 const edges=(doc.connections||[]).filter(e=>ids.includes(e.from)&&ids.includes(e.to))
 const chain=[]
 function visit(i){if(chain.includes(i))return;chain.push(i);edges.filter(e=>e.from===i).forEach(e=>visit(e.to))}
 spatial.filter(i=>!edges.some(e=>e.to===i)).forEach(visit);spatial.forEach(visit)
 const options=[spatial,ids,chain]
 sheet('折成一篇','<div class="fields"><input aria-label="文档标题" value="'+esc(doc.title||'画布笔记')+'"><select aria-label="排列方式"><option>从上到下</option><option>按点选顺序</option>'+(edges.length?'<option>沿连接线</option>':'')+'</select><div class="sortItems"></div>'+primary('makePaper','进入折叠工作台')+'</div>')
 const select=dlg.querySelector('select'),list=dlg.querySelector('.sortItems')
 select.onchange=()=>{list.innerHTML=options[select.selectedIndex].map(i=>'<div>'+esc(doc.notes[i].t||'图片')+'</div>').join('')}
 select.onchange()
 dlg.querySelector('.primary').onclick=e=>{
  e.stopPropagation()
  const seed=options[select.selectedIndex].map(i=>{
   const n=doc.notes[i],v=n.source&&find(n.source)
   if(v&&!v.deleted)return v
   return {id:uid(),kind:n.picture?'photo':n.artKind||'text',title:n.t||'画布图片',body:'',attachment:true,src:n.picture}
  })
  const name=dlg.querySelector('input').value.trim()||'画布笔记'
  prepareFold(null,seed)
  const field=dlg.querySelector('.weavePage input');field.value=name;field.dispatchEvent(new Event('input'))
 }
}



function mountRibbon(ed,host){
 const bar=$('.formatbar'),tools=$('.tools'),r=document.createElement('div')
 r.className='ribbon';r.dataset.tab='start'
 bar.before(r)
 r.innerHTML='<div class="ribbonNav"><button data-tab="start">开始</button><button data-tab="insert">插入</button><button data-tab="layout">段落</button><button data-tab="view">视图</button></div>'
 const tabs=r.firstChild
 r.append(bar,tools)
 tabs.append(tools.querySelector('.helper'))
 tools.querySelector('div').insertAdjacentHTML('beforeend',B('cmd:table',I('table',22),'icon','表格')+B('cmd:codeBlock',I('codeBlock',22),'icon','代码块'))
 const extra=document.createElement('div');extra.className='viewStrip'
 extra.innerHTML=B('tool:outline','大纲')+B('replaceText','查找替换')+B('versions','版本历史')+B('cmd:page','页面边距')+B('cmd:focus','专注')
 r.append(extra)
 for(const [i,k] of ['left','center','right','justify'].entries()){
  const b=document.createElement('button');b.dataset.act='cmd:justify-'+k;b.textContent=['左对齐','居中','右对齐','两端对齐'][i]
  bar.append(b)
 }
 for(const b of bar.querySelectorAll(':scope > [data-act]')){
  const k=b.dataset.act.slice(4)
  const graphic=k.startsWith('justify-')?'align'+['left','center','right','justify'].indexOf(k.slice(8)):k==='line'?'spacing':k
  if(icons[graphic]){
   const label=b.getAttribute('aria-label')||b.textContent
   b.setAttribute('aria-label',label);b.innerHTML=I(graphic,20)
  }
  b.dataset.section=['bulletList','orderedList','taskList','line','blockquote'].includes(k)||k.startsWith('justify-')?'layout':['table','codeBlock','align'].includes(k)?'other':'start'
 }
 r.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()}
 tabs.onclick=e=>{if(e.target.dataset.tab)r.dataset.tab=e.target.dataset.tab}
 host.addEventListener('keydown',e=>{
  if(e.isComposing||e.altKey||!(e.ctrlKey||e.metaKey)||dlg.open)return
  const k=e.key.toLowerCase(),align={l:'left',e:'center',r:'right',j:'justify'}[k]
  if(e.shiftKey&&k!=='z')return
  const action={s:()=>persist(true),f:()=>act('replaceText'),h:()=>act('replaceText'),k:()=>deskCommand('link'),y:()=>ed.commands.redo(),z:()=>e.shiftKey?ed.commands.redo():ed.commands.undo(),b:()=>deskCommand('bold'),i:()=>deskCommand('italic'),u:()=>deskCommand('underline')}[k]
  if(!align&&!action)return
  e.preventDefault();e.stopImmediatePropagation()
  if(align)ed.commands.setTextAlign(align);else action()
 },true)
}
// Existing strokes without a layer belong to the original drawing.
// Bottom to top. Never reorder notes: connection endpoints use their indices.
function boardStack(doc){
 const ink=inkLayers(doc)
 return [...doc.notes,...ink].map((v,k)=>({
  v,isInk:k>=doc.notes.length,i:k<doc.notes.length?k:k-doc.notes.length,
  rank:v.stackRank??(k<doc.notes.length?1e6:2e6)
 })).sort((a,b)=>a.rank-b.rank)
}
function inkLayers(doc){
 return doc.inkLayers?.length?doc.inkLayers:[{id:'base',name:'手绘 1'}]
}
function activeInk(doc){
 const layers=inkLayers(doc)
 return layers.find(v=>v.id===doc.activeInk)||layers[0]
}
function visibleInk(doc){
 const buckets=new Map(inkLayers(doc).filter(l=>!l.hidden).map(l=>[l.id,[]]))
 for(const s of doc.strokes||[])if(s.brush)buckets.get(s.layer||'base')?.push(s)
 return inkLayers(doc).flatMap(l=>(buckets.get(l.id)||[]).map(s=>({...s,brush:{...s.brush,opacity:s.brush.opacity*(l.alpha??1)}})))
}

function layerIcon(key){
 const asset={name:'rename',copy:'copy',close:'close',add:'insert'}[key]
 if(asset)return I(asset,21)

 const paths={
  layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  eye:'M2 12Q12 -2 22 12Q12 26 2 12ZM15 12a3 3 0 1 0-6 0a3 3 0 1 0 6 0',
  hidden:'M3 3l18 18M9 6q7-2 13 6l-3 3M5 8l-3 4q6 8 13 6',
  locked:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3M12 15v2',
  unlock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0M12 15v2',
  up:'M5 14l7-7 7 7',down:'M5 10l7 7 7-7',add:'M12 4v16M4 12h16',close:'M6 6l12 12M6 18L18 6',
  grip:'M6 9h12M6 15h12',name:'M4 20l1-5L17 3l4 4L9 19zM14 6l4 4',
  copy:'M9 9h11v12H9zM5 16H4V3h11v2'
 }
 return '<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
}
function inkPreview(canvas,strokes){
 canvas.width=128;canvas.height=96
 if(!strokes.length)return
 const ctx=canvas.getContext('2d'),b=inkBounds({strokes:strokes.map(s=>({...s,layer:'base'}))})
 const z=Math.min(112/Math.max(1,b.right-b.left),80/Math.max(1,b.bottom-b.top))
 ctx.translate(64,48);ctx.scale(z,z);ctx.translate(-(b.left+b.right)/2,-(b.top+b.bottom)/2)
 for(const s of strokes){ctx.fillStyle=s.color;ctx.globalAlpha=s.brush.opacity;ctx.fill(new Path2D(inkPath(s)))}
}
function showLayers(doc,restore=false){
 const mem=boardMemory.get(doc),trigger=main.querySelector('.layerToggle')
 if(!trigger)return
 if(dlg.open)dlg.close()
 const existing=main.querySelector('.layerStack')
 if(existing){if(!restore)existing.dismiss();return}
 doc.inkLayers=inkLayers(doc)
 const panel=document.createElement('div');panel.setAttribute('role','region')
 panel.className='layerStack';panel.ariaLabel='图层管理'
 main.append(panel);mem.panelOpen=true;trigger.setAttribute('aria-expanded','true')
 panel.dismiss=()=>{mem.panelOpen=false;panel.remove();trigger.setAttribute('aria-expanded','false')}
 panel.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();panel.dismiss()}}
 panel.addEventListener('pointerdown',e=>e.stopPropagation())
 function button(parent,key,label,fn){
  const b=document.createElement('button');b.type='button';b.ariaLabel=label;b.title=label;b.innerHTML=layerIcon(key)
  b.onclick=e=>{e.stopPropagation();fn()};parent.append(b);return b
 }
 function update(){
  mem.scroll=panel.querySelector('.layerList')?.scrollTop||0
  mem.chosen=[];changed();render()
 }
 function draw(){
  panel.innerHTML='<div class="layerHead">'+I('board',23)+'<strong>图层</strong></div><div class="layerList"></div><div class="layerProps"><div class="layerTools"></div><label>不透明度<input type="range" aria-label="不透明度"><output></output></label></div>'
  const head=panel.firstChild,list=head.nextSibling,props=panel.lastChild,tools=props.firstChild
  const ink=doc.inkLayers
  const object=doc.notes[mem.layerObject]
  const current=object||activeInk(doc),arr=object?doc.notes:ink,index=arr.indexOf(current)
  button(head,'add','新建手绘层',()=>{
   const v={id:uid(),name:'手绘 '+(ink.length+1)}
   ink.splice(ink.indexOf(activeInk(doc))+1,0,v);doc.activeInk=v.id;mem.layerObject=null;update()
  })
  const remove=button(head,'close',object?'删除素材':ink.length===1?'清空手绘层':'删除手绘层',()=>{
   if(current.locked)return
   if(object){
    doc.notes.splice(index,1)
    doc.connections=(doc.connections||[]).filter(e=>e.from!==index&&e.to!==index).map(e=>({...e,from:e.from-(e.from>index),to:e.to-(e.to>index)}))
    mem.layerObject=null
   }else{
    doc.strokes=(doc.strokes||[]).filter(s=>!s.brush||(s.layer||'base')!==current.id)
    if(ink.length>1){ink.splice(index,1);doc.activeInk=ink[Math.max(0,index-1)].id}
   }
   update()
  })
  remove.innerHTML=I('trash',21);remove.className='removeLayer';remove.disabled=!!current.locked
  button(head,'close','关闭图层',panel.dismiss)
  const stack=boardStack(doc)
  function move(i,j){
   if(i===j||!stack[j]||stack[i].v.locked)return
   stack.splice(j,0,stack.splice(i,1)[0])
   stack.forEach(({v},k)=>v.stackRank=k)
   update()
  }
  const title=v=>v.name||(v.sticker?'贴纸':v.picture?'图片':v.t)||(v.sticker?'贴纸':v.picture?'图片':v.shape?'形状':'便签')
  function rename(row,current){
   const field=row.querySelector('.layerName')
   if(!field)return
   const input=document.createElement('input');input.className='layerRename';input.maxLength=48;input.value=title(current)
   field.replaceWith(input);input.focus();input.select()
   input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')input.blur();if(e.key==='Escape'){input.value='';input.blur()}}
   input.onblur=()=>{if(input.value.trim()){current.name=input.value.trim();changed()}field.textContent=title(current);row.querySelector('.layerCaption').textContent=field.textContent;input.replaceWith(field)}
  }
  function duplicate(current,arr,index,isInk){
   const copy={...structuredClone(current),name:title(current)+' 副本',locked:false}
   if(!isInk){copy.x+=2;copy.y+=14;delete copy.cluster;mem.layerObject=arr.push(copy)-1}
   else{
    mem.layerObject=null;copy.id=uid();doc.activeInk=copy.id;ink.splice(index+1,0,copy)
    const strokes=doc.strokes??=[]
    strokes.push(...strokes.filter(s=>s.brush&&(s.layer||'base')===current.id).map(s=>({...s,layer:copy.id})))
   }
   update()
  }
  tools.remove()
  let opened
  const shut=()=>{opened?.classList.remove('revealLayer');opened=null}
  list.addEventListener('pointerdown',e=>{if(opened&&!opened.contains(e.target))shut()},true)
  const slider=props.querySelector('input'),value=props.querySelector('output')
  slider.value=Math.round(100*(current.alpha??1));slider.disabled=!!current.locked;value.value=slider.value+'%'
  slider.oninput=()=>{
   current.alpha=slider.value/100;value.value=slider.value+'%'
   list.querySelector('.pickedLayer small').textContent=(object?'素材':'手绘')+' · '+value.value
   if(object)main.querySelectorAll('.board .sticky')[index].style.opacity=current.alpha
   else renderInk($('.board'),doc)
  }
  slider.onchange=()=>changed()
  function group(){
   const heading=document.createElement('div');heading.className='layerLabel';heading.textContent='拖动左侧手柄调整层级';list.append(heading)
   for(let pos=stack.length-1;pos>=0;pos--){
    const {v,i,isInk}=stack[pos],arr=isInk?ink:doc.notes,label=isInk?'手绘':'素材',row=document.createElement('div')
    row.dataset.pos=pos
    row.className='layerRow'+(v===current?' pickedLayer':'');row.dataset.index=i;row.dataset.kind=label
    list.append(row)
    const eye=button(row,v.hidden?'hidden':'eye',v.hidden?'显示':'隐藏',()=>{v.hidden=!v.hidden;update()})
    eye.className='layerEye';eye.setAttribute('aria-pressed',String(!v.hidden))
    const pick=document.createElement('button');pick.className='layerPick'
    pick.innerHTML='<span class="layerPreview"></span><span class="layerText"><b class="layerName"></b><small></small></span>'
    const preview=pick.firstChild
    if(isInk){
     const canvas=document.createElement('canvas');preview.append(canvas);canvas.dataset.ink=v.id
     inkPreview(canvas,(doc.strokes||[]).filter(s=>s.brush&&(s.layer||'base')===v.id))
    }else{
     const el=main.querySelectorAll('.board .sticky')[i]
     if(el){if(el.classList.contains('visualNote')){preview.innerHTML=el.innerHTML;preview.classList.add('picturePreview')}
      else{preview.classList.add('textPreview');preview.textContent=v.t||'';preview.style.fontFamily=el.style.fontFamily}
}
    }
    pick.querySelector('b').textContent=title(v);pick.querySelector('small').textContent=label+' · '+Math.round((v.alpha??1)*100)+'%'
    if(v.locked)pick.insertAdjacentHTML('beforeend',layerIcon('locked'))
    pick.onclick=()=>{
     if(opened){shut();return}
     if(v===current)return reveal()
     mem.layerObject=isInk?null:i
     if(isInk){doc.activeInk=v.id;persist()}
     mem.scroll=list.scrollTop;draw()
    }
    row.append(pick)
    const handle=button(row,'grip','拖动排序',()=>{});handle.className='layerGrip';handle.disabled=!!v.locked
    const tray=document.createElement('div')
    tray.className='layerTray'
    const reveal=()=>{shut();opened=row;row.classList.add('revealLayer')}
    const action=(key,text,fn)=>{
     const el=button(tray,key,text,()=>{shut();fn()})
     el.append(text);el.removeAttribute('title')
    }
    action(v.locked?'locked':'unlock',v.locked?'解锁':'锁定',()=>{v.locked=!v.locked;update()})
    action('name','重命名',()=>rename(row,v))
    action('copy','复制',()=>duplicate(v,arr,i,isInk))
    const badge=document.createElement('span');badge.className='layerCaption';badge.textContent=title(v)
    row.append(tray,badge)
    row.oncontextmenu=e=>{if(e.target.closest('input'))return;e.preventDefault();reveal()}
    pick.ariaLabel=title(v)+'，左滑或右键管理图层'
    pick.onkeydown=e=>{
     if(e.target!==pick)return
     if(e.key==='ArrowLeft'||e.key==='ContextMenu'){e.preventDefault();reveal();tray.firstChild.focus()}
     if(e.key==='F2'){e.preventDefault();shut();rename(row,v)}
     if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(pos,pos+(e.key==='ArrowUp'?1:-1))}
    }
    row.onkeydown=e=>{if(opened===row&&e.key==='Escape'){e.stopPropagation();shut();pick.focus()}}
    let swipe,blockUntil=0
    row.addEventListener('click',e=>{if(performance.now()<blockUntil&&!e.target.closest('.layerTray')){e.stopPropagation();e.preventDefault()}},true)
    row.onpointerdown=e=>{
     if(e.button||!e.isPrimary||e.target.closest('.layerGrip,input'))return
     swipe={x:e.clientX,y:e.clientY,id:e.pointerId,open:opened===row}
    }
    row.onpointermove=e=>{
     if(swipe?.id!==e.pointerId)return
     const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y
     if(!swipe.active){
      if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(dx)){swipe=null;return}
      if(Math.abs(dx)<8)return
      swipe.active=true;row.setPointerCapture(e.pointerId);row.classList.add('sliding')
     }
     swipe.dx=dx
     row.style.setProperty('--slide',Math.min(0,Math.max(-168,(swipe.open?-168:0)+dx))+'px')
    }
    row.onpointerup=row.onpointercancel=e=>{
     if(swipe?.id!==e.pointerId)return
     if(swipe.active){
      row.classList.remove('sliding');row.style.removeProperty('--slide');blockUntil=performance.now()+280
      if(e.type==='pointerup'&&(swipe.open?swipe.dx<40:swipe.dx< -36))reveal();else shut()
     }
     swipe=null
    }
    handle.onpointerdown=e=>{
     handle.setPointerCapture(e.pointerId)
     row.classList.add('sorting')
     let dest
     handle.onpointermove=p=>{
      dest?.classList.remove('dropHere')
      dest=document.elementFromPoint(p.clientX,p.clientY)?.closest('.layerRow')
      if(!list.contains(dest))dest=null
      dest?.classList.add('dropHere')
     }
     handle.onlostpointercapture=handle.onpointerup=handle.onpointercancel=p=>{
      handle.onpointermove=handle.onlostpointercapture=handle.onpointerup=handle.onpointercancel=null
      row.classList.remove('sorting');dest?.classList.remove('dropHere')
      if(dest&&p.type==='pointerup')move(pos,+dest.dataset.pos)
     }
    }
   }
  }
  group()
  list.scrollTop=mem.scroll||0
 }
 draw()
 panel.syncLayer=draw
 panel.refreshInk=()=>{
  if(mem.layerObject!=null){mem.layerObject=null;draw();return}
  const layer=activeInk(doc)
  const c=Array.from(panel.querySelectorAll('canvas')).find(el=>el.dataset.ink===layer.id)
  if(c)inkPreview(c,(doc.strokes||[]).filter(s=>s.brush&&(s.layer||'base')===layer.id))
 }
}

document.addEventListener('keydown',e=>{
 if(view!=='board'||dlg.open||e.isComposing||e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable=true]')||document.querySelector(':popover-open'))return
 const board=main.querySelector('.board'),key=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey
 if(!board?.runTool||e.altKey)return
 const action=cmd?(key==='z'?(e.shiftKey?'redo':'undo'):key==='y'?'redo':null):({l:'layers','=':'in','+':'in','-':'out','0':'reset',f:'fit'})[key]
 if(action){e.preventDefault();if(!e.repeat||['in','out'].includes(action))board.runTool(action);return}
 if(cmd||e.repeat)return
 const rubber=main.querySelector('.rubberToggle')
 if(key==='b'||key==='e'){
  e.preventDefault()
  if(!rubber){board.runTool('pen');if(key==='e')kitReady.then(()=>requestAnimationFrame(()=>{if(board.isConnected)main.querySelector('.rubberToggle')?.click()}))}
  else if((key==='e')!==(rubber.getAttribute('aria-pressed')==='true'))rubber.click()
 }
 if(key==='['||key===']'){
  const size=main.querySelector('.inkRail input')
  if(!size||size.disabled)return
  e.preventDefault();key==='['?size.stepDown():size.stepUp()
  for(const type of ['input','change'])size.dispatchEvent(new Event(type,{bubbles:true}))
 }
},true)
