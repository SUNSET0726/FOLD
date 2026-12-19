const typeKit={MaShanZheng:'马善政毛笔楷书',LongCang:'龙藏手写',ZCOOLKuaiLe:'站酷快乐体'}
const kitReady=import('/vendor/index.mjs').then(m=>{window.freeStroke=m.getStroke;if(document.querySelector('.board'))renderInk($('.board'),find(id))})
function restoreFonts(){
 for(const f of S.localFonts||[]){
  typeKit[f.key]=f.name
  try{document.fonts.add(new FontFace(f.key,f.src||f.bytes))}catch{}
 }
}
function bindFonts(select,apply,current=''){
 for(const [key,label] of Object.entries(typeKit))select.add(new Option(label,key))
 select.add(new Option('＋ 导入字体','import'))
 if(current)select.value=current
 stylePicker(select)
 select.onchange=()=>{
  if(select.value!=='import'){current=select.value;apply(current);return}
  select.value=select.id==='familyChoice'?select.dataset.last||current:current
  chooseFile('.woff,.woff2,.otf,.ttf',async f=>{
   if(f.size>32*1024*1024)return toast('请选择 32 MB 以内的字体')
   const key='Local'+Date.now(),bytes=await f.arrayBuffer(),name=f.name.replace(/\.[^.]+$/,'')
   const src=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve('url('+r.result+')');r.onerror=reject;r.readAsDataURL(f)})
   const face=await new FontFace(key,src).load()
   document.fonts.add(face);typeKit[key]=name
   ;(S.localFonts??=[]).push({key,name,src});persist()
   if(!select.isConnected)return
   select.add(new Option(name,key),select.length-1);select.value=current=key;select.refreshLabel();apply(key)
  })
 }
}
function noteFont(doc,p){
 let font=doc.notes[p]?.font||''
 ask('便签',doc.notes[p]?.t||'',t=>{
  if(p==='new')doc.notes.push({...materialSpace($('.board')),t,font})
  else Object.assign(doc.notes[p],{t,font})
  changed();render()
 },'写点什么…')
 const s=document.createElement('select'),input=dlg.querySelector('form input')
 s.setAttribute('aria-label','便签字体');s.add(new Option('默认字体',''));input.after(s)
 bindFonts(s,v=>input.style.fontFamily=font=v,font);input.style.fontFamily=font
}
function artShelf(doc){
 sourceSheet('useSource')
 const shelf=document.createElement('div')
 shelf.className='artShelf'
 dlg.querySelector('.sourcePick').before(shelf)
 const pack='Cat_face Ribbon Cherry_blossom Love_letter Cherries Camera Teddy_bear Cloud Tulip Headphone Strawberry Crescent_moon Paw_prints Sparkles'.split(' ')
 function draw(){
  shelf.innerHTML='<div><b>贴纸</b><button type="button">＋ 导入素材</button></div><div class="artTiles"></div><b>我的灵感</b>'
  shelf.querySelector('button').onclick=()=>chooseFile('image/png,image/jpeg,image/webp',async f=>{
   const bitmap=await createImageBitmap(f),ratio=Math.min(1,1400/Math.max(bitmap.width,bitmap.height))
   const c=document.createElement('canvas');c.width=bitmap.width*ratio;c.height=bitmap.height*ratio;c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
   ;(S.localArt??=[]).unshift({name:f.name,src:c.toDataURL('image/webp',.92)});persist();draw()
  })
  const list=[...(S.localArt||[]),...pack.map((k,i)=>({name:'猫咪 蝴蝶结 樱花 情书 樱桃 相机 小熊 云朵 郁金香 耳机 草莓 月亮 猫爪 闪星'.split(' ')[i],src:'/vendor/journal-'+k+'.png',builtin:true}))]
  for(const item of list){
   const b=document.createElement('button'),im=new Image();im.src=item.src;im.alt=item.name;b.append(im)
   shelf.querySelector('.artTiles').append(b)
   b.onclick=async()=>{
    let picture=item.src
    if(item.builtin){
     await im.decode()
     const c=document.createElement('canvas');c.width=c.height=384
     const g=c.getContext('2d');g.drawImage(im,12,12,360,360);picture=c.toDataURL()
    }
    doc.notes.push({...materialSpace($('.board')),picture,t:'',sticker:true});changed();updateLocal()
   }
  }
 }
 draw()
 if(!ideas().length){dlg.querySelector('.sourcePick').hidden=true;dlg.querySelector('.sourceList').hidden=true;shelf.lastChild.hidden=true}
}
const nibs=[
 {name:'钢笔',size:5,thinning:.72,opacity:1,smoothing:.6},
 {name:'毛笔',size:14,thinning:.94,opacity:1,smoothing:.75,taper:24},
 {name:'签字笔',size:3,thinning:.12,opacity:1,smoothing:.45},
 {name:'荧光笔',size:22,thinning:0,opacity:.31,smoothing:.35}
]
function inkBounds(doc){
 const b={left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity}
 for(const s of visibleInk(doc))for(const [x,y] of s.points){
  const r=s.brush.size
  b.left=Math.min(b.left,x-r);b.right=Math.max(b.right,x+r);b.top=Math.min(b.top,y-r);b.bottom=Math.max(b.bottom,y+r)
 }
 return b
}
function inkPath(s,last=true){
 const p=s.brush
 const points=freeStroke(s.points,{size:p.size,thinning:p.thinning,smoothing:p.smoothing,streamline:.4,last,simulatePressure:!s.pen,end:{taper:p.taper||0}})
 if(!points.length)return ''
 let d='M'+points[0]
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length]
  d+='Q'+a+' '+((a[0]+b[0])/2).toFixed(2)+' '+((a[1]+b[1])/2).toFixed(2)
 }
 return d+'Z'
}
function renderInk(board,doc){
 if(!window.freeStroke||!doc)return
 board.querySelectorAll('.inkLayer').forEach(el=>el.remove())
 const objects=board.querySelectorAll('.sticky'),planes=new Map()
 boardStack(doc).forEach(({v,isInk,i},k)=>{
  if(!isInk){if(objects[i])objects[i].style.zIndex=k+2;return}
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.classList.add('inkLayer');svg.style.zIndex=k+2
  planes.set(v.id,svg);board.append(svg)
 })
 board.inkPlanes=planes
 for(const s of visibleInk(doc))appendInk(planes.get(s.layer||'base'),s)
}
function appendInk(svg,s){
 const path=document.createElementNS(svg.namespaceURI,'path')
 path.setAttribute('fill',s.color);path.setAttribute('opacity',s.brush.opacity)
 if(s.points.length)path.setAttribute('d',inkPath(s))
 svg.append(path);return path
}
async function pen(doc){
 await kitReady
 const board=$('.board'),wrap=$('.boardViewport'),bar=$('.boardbar')
 if(!board||find(id)!==doc||wrap.querySelector('.drawing'))return
 pushMode('ink')
 const pad=document.createElement('div')
 pad.className='drawing';wrap.append(pad);bar.classList.add('penDock')
 let brush={...(S.penStyle||nibs[0])},color=S.penColor||'#3971ff',trace,path,pointer,frame
 let erasing=false,eraseStart,lastDot,down,oldHistory
 const rail=document.createElement('div')
 rail.className='inkRail'
 rail.innerHTML='<label>粗细<input type="range" min="1" max="60" aria-label="画笔粗细"><output></output></label><label>浓度<input type="range" min="1" max="100" aria-label="画笔不透明度"><output></output></label>'
 bar.after(rail)
 const [size,alpha]=rail.querySelectorAll('input')
 const showBrush=()=>{
  size.value=brush.size;alpha.value=Math.round(brush.opacity*100)
  size.nextElementSibling.value=size.value;alpha.nextElementSibling.value=alpha.value+'%'
  for(const el of [size,alpha]){
   el.disabled=erasing;el.style.setProperty('--progress',100*(el.value-el.min)/(el.max-el.min)+'%')
  }
  bar.querySelector('span').textContent=erasing?'整笔擦除':brush.name+' · '+brush.size
 }
 rail.oninput=()=>{brush.size=+size.value;brush.opacity=+alpha.value/100;S.penStyle={...brush};showBrush()}
 rail.onchange=()=>persist()
 for(const el of [size,alpha]){
  const set=e=>{
   const r=el.getBoundingClientRect()
   const ratio=Math.max(0,Math.min(1,(r.bottom-10-e.clientY)/(r.height-20)))
   el.value=Math.round(+el.min+ratio*(el.max-el.min))
   rail.oninput()
  }
  el.onpointerdown=e=>{if(!e.isPrimary||el.disabled)return;e.preventDefault();el.setPointerCapture(e.pointerId);set(e)}
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))set(e)}
  el.onlostpointercapture=()=>persist()
 }
 const toggle=()=>{erasing=!erasing;sync();toast(erasing?'橡皮擦 · 擦除整笔':'已切回画笔')}
 const sync=()=>{
  bar.innerHTML='<button class="nibMenu"><i></i><span></span></button><button class="penColor" aria-label="笔触颜色"><input type="hidden" aria-label="颜色"></button><button class="penEnd">完成</button>'
  const rubber=document.createElement('button')
  rubber.className='rubberToggle';rubber.setAttribute('aria-pressed',String(erasing))
  rubber.ariaLabel=erasing?'切回画笔':'橡皮擦'
  rubber.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 14 14 3l7 7-10 10H9z"/><path d="M8 9l7 7M11 20h10" stroke="var(--blue)"/></svg>'
  rubber.onclick=toggle
  bar.querySelector('.penEnd').before(rubber)
  bar.querySelector('span').textContent=erasing?'整笔擦除':brush.name+' · '+brush.size
  showBrush();bar.querySelector('i').innerHTML=I('pen',23)
  bar.querySelector('.nibMenu').ariaLabel='笔刷设置'
  const picker=bar.querySelector('input');picker.value=color
  picker.oninput=()=>{rememberInk(color,picker.value);S.penColor=color=picker.value;bar.querySelector('.penColor').style.setProperty('--ink',color)}
  picker.parentElement.style.setProperty('--ink',color)
  picker.onchange=()=>persist()
  picker.parentElement.onclick=()=>foldColor(picker.parentElement,color,value=>{
   picker.value=value;picker.oninput();picker.onchange()
  })
  bar.querySelector('.nibMenu').onclick=()=>{if(erasing)toggle();options()}
  bar.querySelector('.penEnd').onclick=()=>{persist();if(history.state.mode==='ink')history.back();else render()}
 }
 function options(){
  sheet('笔刷','<div class="nibOptions"><div class="nibList"></div><label>笔刷粗细 <output></output><input type="range" min="1" max="60"></label><div class="pair"><button>导入笔刷</button><button>导出笔刷</button></div><button class="primary">完成</button></div>')
  const form=dlg.querySelector('.nibOptions'),range=form.querySelector('input'),list=form.firstChild
  const mode=document.createElement('button')
  mode.className='penSwitch';mode.setAttribute('role','switch')
  mode.innerHTML=I('pen',22)+'<span>仅用笔绘制</span><i></i>'
  const modeLabel=()=>mode.setAttribute('aria-checked',String(!!wrap.penOnly))
  const pair=form.querySelector('.pair')
  pair.firstChild.insertAdjacentHTML('afterbegin',I('importFile',20))
  pair.lastChild.insertAdjacentHTML('afterbegin',I('exportFile',20))
  mode.onclick=()=>{boardMemory.get(doc).penOnly=wrap.penOnly=!wrap.penOnly;modeLabel()}
  modeLabel();form.querySelector('.pair').before(mode)
  const update=()=>{
   range.value=brush.size;rangeTrack(range);form.querySelector('output').value=brush.size+' px'
   for(const b of list.children)b.setAttribute('aria-pressed',String(b.dataset.name===brush.name))
   S.penStyle={...brush};sync()
  }
  function sample(v){
   const b=document.createElement('button');b.dataset.name=v.name;b.textContent=v.name
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 190 64')
   appendInk(svg,{brush:{...v,size:Math.min(26,v.size)},color,pen:true,points:Array.from({length:61},(_,i)=>[18+i*2.5,32+Math.sin(i/9)*12,.14+.83*Math.sin(i*Math.PI/60)])})
   b.append(svg);b.insertAdjacentHTML('beforeend',I('check',18));list.append(b);b.onclick=()=>{erasing=false;brush={...v};update();persist()}
  }
  ;[...nibs,...S.localNibs||[]].forEach(sample);update()
  range.oninput=()=>{brush.size=+range.value;update()};range.onchange=()=>persist()
  form.querySelector('.pair').firstChild.onclick=()=>chooseFile('.json',async f=>{
   if(f.size>16384)return toast('请选择折页笔刷 JSON')
   let v
   try{v=JSON.parse(await f.text())}catch{}
   if(!v||typeof v.name!=='string'||!v.name.trim()||!['size','thinning','opacity','smoothing'].every(k=>Number.isFinite(v[k])))return toast('请选择折页笔刷 JSON')
   const limit=(n,min=0,max=1)=>Math.min(max,Math.max(min,n))
   brush={name:v.name.trim().slice(0,10),size:Math.round(limit(v.size,1,48)),opacity:limit(v.opacity,.05),thinning:limit(v.thinning),smoothing:limit(v.smoothing),taper:limit(Number(v.taper)||0,0,60)}
   ;(S.localNibs??=[]).push({...brush});sample(brush);update();persist()
  })
  form.querySelector('.pair').lastChild.onclick=()=>blob(JSON.stringify(brush,null,2),brush.name+'.json')
  form.querySelector('.primary').onclick=()=>dlg.close()
 }
 sync()
 function move(e){
  if(pointer!==e.pointerId||!trace)return
  const box=board.getBoundingClientRect(),z=box.width/board.offsetWidth,evs=e.getCoalescedEvents?.()
  for(const ev of evs?.length?evs:[e]){
   const x=(ev.clientX-box.x)/z,y=(ev.clientY-box.y)/z,prev=trace.points.at(-1)
   if(prev&&Math.hypot(prev[0]-x,prev[1]-y)*z<.4)continue
   trace.points.push([+x.toFixed(2),+y.toFixed(2),trace.pen?ev.pressure:.5])
  }
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(trace)path.setAttribute('d',inkPath(trace,false))})
 }

 function erase(e){
  const r=board.getBoundingClientRect(),z=r.width/board.offsetWidth,x=(e.clientX-r.left)/z,y=(e.clientY-r.top)/z
  const keep=(doc.strokes||[]).filter(s=>!s.brush||(s.layer||'base')!==activeInk(doc).id||!s.points.some(([u,v],i,p)=>{
   const [a,b]=p[i-1]||p[i],dx=u-a,dy=v-b
   const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)))
   return Math.hypot(x-a-t*dx,y-b-t*dy)<12/z+s.brush.size/2
  }))
  if(keep.length!==doc.strokes?.length){doc.strokes=keep;renderInk(board,doc)}
 }
 let holdColor,lens,sampled
 function sampleInk(e){
  const pixel=document.createElement('canvas');pixel.width=pixel.height=1
  const ctx=pixel.getContext('2d'),rect=board.getBoundingClientRect(),z=rect.width/board.offsetWidth
  ctx.fillStyle=getComputedStyle(document.body).backgroundColor;ctx.fillRect(0,0,1,1)
  const x=(e.clientX-rect.left)/z,y=(e.clientY-rect.top)/z
  const objects=board.querySelectorAll('.sticky')
  for(const {v,isInk,i} of boardStack(doc)){
   if(v.hidden)continue
   if(isInk){
    for(const stroke of board.inkPlanes.get(v.id).children){
     if(stroke.isPointInFill(new DOMPoint(x,y))){
      ctx.fillStyle=stroke.getAttribute('fill');ctx.globalAlpha=+stroke.getAttribute('opacity');ctx.fillRect(0,0,1,1)
     }
    }
   }else{
    const img=objects[i]?.querySelector('img')
    if(!img?.naturalWidth||!/^(data:|blob:|\/|https?:)/.test(img.getAttribute('src'))||(!img.src.startsWith('data:')&&new URL(img.src).origin!==location.origin))continue
    const r=img.getBoundingClientRect()
    if(e.clientX>=r.x&&e.clientX<r.right&&e.clientY>=r.y&&e.clientY<r.bottom){
     ctx.globalAlpha=v.alpha??1
     ctx.drawImage(img,(e.clientX-r.x)*img.naturalWidth/r.width,(e.clientY-r.y)*img.naturalHeight/r.height,1,1,0,0,1,1)
    }
   }
  }
  sampled='#'+[...ctx.getImageData(0,0,1,1).data].slice(0,3).map(n=>n.toString(16).padStart(2,'0')).join('')
  const box=pad.getBoundingClientRect()
  lens.style.left=e.clientX-box.left+'px';lens.style.top=e.clientY-box.top+'px'
  lens.style.setProperty('--sample',sampled)
 }
 function stopSampling(){clearTimeout(holdColor);lens?.remove();lens=null}
 function cancel(){
  stopSampling()
  if(eraseStart){doc.strokes=eraseStart;eraseStart=null;renderInk(board,doc)}
  if(trace){trace=null;path.remove()}
  pointer=null;wrap.penDown=false
 }
 pad.cancelTouch=()=>{if(!wrap.penDown)cancel()}
 pad.onpointerdown=e=>{
  const pen=e.pointerType==='pen'
  if(pen)cancel()
  if(pointer!=null||!e.isPrimary||(!pen&&wrap.penOnly&&e.pointerType==='touch')||!(e.button===0||pen&&e.button===5))return
  const layer=activeInk(doc)
  if(layer.hidden||layer.locked)return toast(layer.hidden?'请先显示当前手绘层':'当前手绘层已锁定')
  e.preventDefault();pad.setPointerCapture(pointer=e.pointerId);wrap.penDown=pen
  down=e
  const mem=boardMemory.get(doc)
  oldHistory=wrap.penDown?{list:mem.list.slice(),index:mem.index}:null
  if(erasing||e.button===5){eraseStart=doc.strokes||[];erase(e);return}
  holdColor=setTimeout(()=>{
   if(pointer!==e.pointerId||!trace||!pad.isConnected)return
   trace=null;path.remove();lens=document.createElement('div');lens.className='inkLens'
   lens.style.setProperty('--original',color);pad.append(lens);sampleInk(e)
  },420)
  trace={layer:layer.id,color,brush:{...brush},pen,points:[]}
  path=appendInk(board.inkPlanes.get(layer.id),trace);move(e)
 }
 pad.oncontextmenu=e=>e.preventDefault()
 pad.onpointermove=e=>{
  if(pointer!==e.pointerId)return
  if(lens)return sampleInk(e)
  if(Math.hypot(e.x-down.x,e.y-down.y)>6)clearTimeout(holdColor)
  eraseStart?erase(e):move(e)
 }
 pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=e=>{
  if(pointer!==e.pointerId)return
  if(e.type!=='pointerup')return cancel()
  clearTimeout(holdColor)
  if(lens){
   rememberInk(color,sampled);S.penColor=color=sampled
   stopSampling();pointer=null;wrap.penDown=false;lastDot=null;sync();persist();return
  }
  const dot=e.button===0&&wrap.penDown&&e.timeStamp-down.timeStamp<190&&Math.hypot(e.x-down.x,e.y-down.y)<7&&(!trace||trace.points.length<10)
  pointer=null;wrap.penDown=false
  if(dot&&lastDot&&e.timeStamp-lastDot.timeStamp<340&&Math.hypot(e.x-lastDot.x,e.y-lastDot.y)<22&&lastDot.index===boardMemory.get(doc).index){
   cancel()
   if(lastDot.saved){
    const mem=boardMemory.get(doc);Object.assign(mem,lastDot.history)
    doc.strokes=lastDot.before;renderInk(board,doc);changed()
   }
   lastDot=null;main.querySelector('.layerStack')?.refreshInk();toggle();return
  }
  const before=eraseStart||[...doc.strokes||[]]
  if(trace){
   pointer=e.pointerId;move(e);pointer=null
   path.setAttribute('d',inkPath(trace));(doc.strokes??=[]).push(trace);trace=null;renderInk(board,doc)
  }
  eraseStart=null
  const saved=before.length!==(doc.strokes?.length||0)
  if(saved){changed();main.querySelector('.layerStack')?.refreshInk()}
  lastDot=dot?{x:e.x,y:e.y,timeStamp:e.timeStamp,index:boardMemory.get(doc).index,before,saved,history:oldHistory}:null
 }

}

function stylePicker(select){
 const note=!select.id,font=note||select.id==='familyChoice',size=select.id==='sizeChoice'
 const trigger=document.createElement('button'),panel=document.createElement('div')
 trigger.type='button';trigger.className='typeTrigger';trigger.setAttribute('aria-label',select.getAttribute('aria-label'))
 trigger.setAttribute('aria-expanded','false')
 select.hidden=true;select.after(trigger)
 select.refreshLabel=()=>trigger.textContent=select.selectedOptions[0]?.text||'默认字体'
 select.refreshLabel()
 panel.className='typePicker'+(font?' fonts':' styles')
 panel.popover='auto';trigger.after(panel)
 panel.ontoggle=()=>trigger.setAttribute('aria-expanded',String(panel.matches(':popover-open')))
 panel.onmousedown=e=>e.preventDefault()
 trigger.onclick=()=>{
  if(panel.matches(':popover-open'))return panel.hidePopover()
  panel.replaceChildren()
  const head=document.createElement('div'),close=document.createElement('button')
  head.textContent=select.getAttribute('aria-label');close.type='button';close.textContent='完成';close.onclick=()=>panel.hidePopover()
  head.append(close);panel.append(head)
  const sample=note?select.form.elements.value.value:editorSession.state.doc.textBetween(editorSession.state.selection.from,editorSession.state.selection.to,' ')
  for(const opt of select.options){
   const b=document.createElement('button'),label=document.createElement('span')
   b.type='button';label.textContent=opt.text;b.append(label);b.setAttribute('aria-pressed',String(opt.selected))
   if(opt.value==='import')b.className='importType'
   else if(font){
    const preview=document.createElement('span')
    preview.style.fontFamily=opt.value||'inherit'
    preview.textContent=(sample.trim()||'写下此刻 Aa').slice(0,12)
    b.append(preview)
   }else if(!size)label.style.fontSize=[16,23,20,18][+opt.value]+'px'
   b.onclick=()=>{panel.hidePopover();select.value=opt.value;select.dispatchEvent(new Event('change'));select.refreshLabel()}
   panel.append(b)
  }
  panel.showPopover()
  if(innerWidth>=900){
   const r=trigger.getBoundingClientRect()
   panel.style.left=Math.max(8,Math.min(innerWidth-panel.offsetWidth-10,r.left))+'px'
   panel.style.top=Math.max(8,Math.min(innerHeight-panel.offsetHeight-10,r.bottom+6))+'px'
  }
  panel.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
 }
}
function mountPocket(ed){
 const dock=document.createElement('div')
 dock.className='pocket';$('.tools').after(dock)
 const btn=(k,t,label=t)=>{
  const graphic=({add:'insert',insert:'idea',para:'bulletList',text:'color',fonts:'fontSize'})[k]||k
  const image=icons[graphic]&&!['undo','redo','more'].includes(k)
  return '<button type="button" data-key="'+k+'" aria-label="'+esc(label)+'">'+(image?I(graphic,22):t)+'</button>'
 }
 const group=(...items)=>'<div>'+items.join('')+'</div>'
 dock.innerHTML=group(btn('keys','⌨','键盘'),btn('text','A','文字格式'),btn('para','☷','段落'),btn('fonts','T','字体'),btn('add','＋','插入'),btn('undo',I('undo',20),'撤销'),btn('redo',I('redo',20),'重做'),btn('more',I('more',20),'更多'))+'<section hidden></section>'
 const panel=dock.lastChild
 let mode=''
 function draw(){
  panel.hidden=!mode
  dock.firstChild.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.key===mode))
  const size=parseInt(ed.getAttributes('textStyle').fontSize)||S.size
  const head=ed.getAttributes('heading').level||0
  const styles=group(btn('bold','<b>B</b>','加粗'),btn('italic','<i>I</i>','斜体'),btn('underline','<u>U</u>','下划线'),btn('strike','<s>S</s>','删除线'),btn('highlight','高亮'))
  panel.innerHTML=mode==='text'?styles+group(...['正文','标题 1','标题 2','标题 3'].map((t,i)=>btn('h'+i,t)))+group('<span>字号</span>',btn('smaller','−','减小字号'),'<b>'+size+'</b>',btn('larger','＋','增大字号'))+group('<span>文字颜色</span>',...['#15171f','#4075ff','#df5345','#299568','#9551c9'].map(c=>btn(c,'<i style="background:'+c+'"></i>',c)))+group(btn('brush','格式刷'),btn('clear','清除格式')):
  mode==='para'?group(...['左对齐','居中','右对齐','两端'].map((v,i)=>btn('align'+i,v)))+group(btn('orderedList','编号'),btn('bulletList','列表'),btn('taskList','待办'),btn('indent','缩进'),btn('outdent','减少'))+group('<span>'+I('spacing',19)+' 行距</span>',...['1.2','1.5','1.8','2'].map(v=>btn('line'+v,v)))+group(btn('blockquote','引用'),btn('codeBlock','代码')):
  mode==='fonts'?[...$('#familyChoice').options].map(o=>btn('font'+o.index,esc(o.text))).join(''):
  mode==='add'?group(btn('insert','灵感'),btn('photo','图片'),btn('link','链接'),btn('table','表格'))+group(btn('outline','大纲'),btn('ai','小折')):''
  for(const b of panel.querySelectorAll('button')){
   const k=b.dataset.key
   if(k.startsWith('font')){
    const opt=$('#familyChoice').options[+k.slice(4)]
    if(opt.value!=='import')b.style.fontFamily=opt.value
    b.classList.toggle('on',(ed.getAttributes('textStyle').fontFamily||'')===opt.value)
   }else b.classList.toggle('on',k==='h'+head||ed.isActive(k)||k.startsWith('align')&&ed.isActive({textAlign:['left','center','right','justify'][+k.at(-1)]}))
  }
 }
 dock.onmousedown=e=>e.preventDefault()
 dock.onclick=e=>{
  const k=e.target.closest('button')?.dataset.key
  if(!k)return
  if(['text','para','fonts','add'].includes(k)){
   mode=mode===k?'':k;ed.commands.blur();draw();panel.scrollTop=0;return
  }
  if(k==='keys'){mode='';draw();ed.commands.focus();return}
  if(['more','insert','photo','link','outline','ai','table'].includes(k)){mode='';draw();return act(k==='ai'?k:k==='table'?'cmd:table':'tool:'+k)}
  const chain=ed.chain()
  if(k.startsWith('font')){
   const o=$('#familyChoice').options[+k.slice(4)]
   if(o.value==='import'){$('#familyChoice').value='import';$('#familyChoice').onchange();mode='';draw();return}
   o.value?chain.setFontFamily(o.value).run():chain.unsetFontFamily().run()
  }else if(/^h\d$/.test(k))k==='h0'?chain.setParagraph().run():chain.setHeading({level:+k[1]}).run()
  else if(k==='larger'||k==='smaller')chain.setFontSize(Math.min(96,Math.max(8,(parseInt(ed.getAttributes('textStyle').fontSize)||S.size)+(k==='larger'?1:-1)))+'px').run()
  else if(k.startsWith('#'))chain.setColor(k).run()
  else if(k.startsWith('align'))chain.setTextAlign(['left','center','right','justify'][+k.at(-1)]).run()
  else if(k.startsWith('line'))chain.setLineHeight(k.slice(4)).run()
  else if(k==='undo'||k==='redo')chain[k]().run()
  else deskCommand(k)
  draw()
 }
 ed.on('focus',()=>{if(mode&&dock.isConnected){mode='';draw()}})
}
function rangeTrack(el){
 const pct=100*(+el.value-Number(el.min||0))/(Number(el.max||100)-Number(el.min||0))
 el.style.setProperty('--progress',pct+'%')
}
document.addEventListener('input',e=>{if(e.target.matches('input[type=range]'))rangeTrack(e.target)},true)
new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1){if(n.matches('input[type=range]'))rangeTrack(n);n.querySelectorAll('input[type=range]').forEach(rangeTrack)}}).observe(document.body,{childList:true,subtree:true})


;(()=>{
 let start,dist=0,armed=false,busy=false,wheelTimer,suppress=0
 const hint=document.createElement('div')
 hint.className='foldPull'
 hint.innerHTML=`<svg viewBox="0 0 44 36" width="44" height="36" aria-hidden="true">
 <g class="peekCat" fill="currentColor"><path d="M8 24V7L15 11H24L31 7V22Q31 30 19 30Q8 30 8 24Z"/>
 <g class="peekEyes" stroke="var(--bg)" stroke-linecap="round" stroke-width="2.6"><path d="M15 16v3M24 16v3"/></g>
 <path class="smileEyes" d="M13 18q2-4 4 0 M22 18q2-4 4 0" stroke="var(--bg)" stroke-width="2" stroke-linecap="round" fill="none"/></g>
 <path fill="var(--bg)" stroke="var(--blue)" stroke-width="2.3" stroke-linejoin="round" d="M4 23H29L35 29V33H4Z M29 23V29H35"/>
 <path class="paperCheck" d="M10 28l3 2 6-5" stroke="var(--blue)" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
 <path class="paperInk" d="M9 28h11" stroke="var(--blue)" stroke-width="2" stroke-linecap="round"/>
 <path class="peekStar" d="M36 1Q37 7 43 8Q37 9 36 15Q35 9 29 8Q35 7 36 1" fill="var(--blue)"/></svg><span></span>`
 hint.style.height='0';hint.setAttribute('role','status');document.body.append(hint)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let edgeSpring,wheelDistance=0
 function caption(label){
  const el=hint.lastChild
  if(el.textContent===label)return
  el.textContent=label
  if(!reduced.matches){
   el.getAnimations().forEach(a=>a.cancel())
   el.animate([{opacity:0,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:280,easing:'ease-out'})
  }
 }
 function follow(y){
  edgeSpring??=motion.spring(v=>{
   const h=Math.max(0,v),active=h>.2
   hint.style.height=(active?h:0)+'px'
   hint.style.opacity=active?Math.min(1,h/40):0
   document.body.classList.toggle('pullActive',active)
   document.body.style.setProperty('--pull-space',(active?h:0)+'px')
  },28,.84)
  edgeSpring.to(y)
 }
 function eligible(t){return labels[view]&&!selecting&&!dlg.open&&scrollY<=1&&main.scrollTop<=1&&!t.closest('input,textarea,nav,dialog,[contenteditable],.lifting')}
 function reset(){
  clearTimeout(wheelTimer);start=null;dist=wheelDistance=0;armed=busy=false
  follow(0);document.body.classList.remove('pulling')
 }
 function begin(e,kind){
  if(busy)return
  start=eligible(e.target)?{x:e.clientX,y:e.clientY,kind,page:view,target:e.target}:null
 }
 function move(e,p,kind){
  if(!start||busy||start.kind!==kind)return
  const dy=p.clientY-start.y,dx=Math.abs(p.clientX-start.x)
  if(start.page!==view||!eligible(start.target)||dy< -4||dx>Math.max(9,dy))return reset()
  if(dy<5&&!dist)return
  if(e.cancelable)e.preventDefault()
  document.body.classList.add('pulling')

  dist=108*(1-Math.exp(-Math.max(0,dy)/115))
  armed=dist>=(armed?45:54)
  follow(Math.min(58,dist*1.1))
  hint.dataset.phase=armed?'ready':'pull'
  caption(armed?'松开刷新':'下拉刷新')
 }
 async function finish(){
  if(!start||busy)return
  if(dist>6&&start.kind!=='wheel')suppress=performance.now()+240
  if(!armed||!labels[view]||!db||failed||view!==start.page)return reset()
  busy=true;start=null
  const before=S,page=view,entry=history.state?.entry
  const pause=ms=>new Promise(done=>setTimeout(done,ms))
  const reading=pause(1000)
  const stillHere=()=>page===view&&entry===history.state?.entry&&!dlg.open
  caption('正在刷新');follow(58)
  hint.dataset.phase='loading'
  try{
   const data=await new Promise((resolve,reject)=>{
    const request=db.transaction('fold').objectStore('fold').get('state')
    request.onerror=reject;request.onsuccess=()=>resolve(request.result)
   })
   if(page!==view||entry!==history.state?.entry||S!==before||dlg.open)return
   if(data){S=hydrateState(data);render(0)}
   await reading
   if(!stillHere())return
   hint.dataset.phase='done'
   caption('刷新成功')
   await pause(1250)
  }catch{
   if(!stillHere())return
   hint.dataset.phase='error'
   caption('刷新失败')
   await pause(1500)
  }
  finally{reset()}
 }
 document.addEventListener('touchstart',e=>{if(e.touches.length===1)begin(e.touches[0],'touch');else if(!busy)reset()},{passive:true})
 document.addEventListener('touchmove',e=>{if(e.touches.length===1)move(e,e.touches[0],'touch')},{passive:false,capture:true})
 document.addEventListener('touchcancel',()=>{if(start)reset()})
 document.addEventListener('touchend',finish)
 document.addEventListener('mousedown',e=>{if(e.button===0)begin(e,'mouse')})
 window.addEventListener('mousemove',e=>{if(e.buttons===1)move(e,e,'mouse')})
 window.addEventListener('mouseup',finish)
 window.addEventListener('blur',()=>{if(start)reset()})
 document.addEventListener('dragstart',e=>{if(start&&(!e.target.closest('.launchGrid')||dist>5||e.clientY-start.y>Math.abs(e.clientX-start.x)))e.preventDefault();else if(start)reset()},true)
 document.addEventListener('click',e=>{if(performance.now()<suppress){e.preventDefault();e.stopImmediatePropagation()}},true)
 document.addEventListener('wheel',e=>{
  if(busy||e.ctrlKey||e.deltaY>=0||Math.abs(e.deltaX)>-e.deltaY||!eligible(e.target)||start&&start.kind!=='wheel')return
  if(!start)begin(e,'wheel')
  if(!start)return
  wheelDistance-=e.deltaY*(e.deltaMode?16:1)
  move(e,{clientX:start.x,clientY:start.y+wheelDistance},'wheel')
  clearTimeout(wheelTimer);wheelTimer=setTimeout(finish,140)
 },{passive:false})
})()

;(()=>{
 const root=document.documentElement
 const track=e=>{
  if(root.dataset.pointer!==e.pointerType)root.dataset.pointer=e.pointerType
 }
 for(const k of ['pointerover','pointerdown','pointermove'])document.addEventListener(k,track,true)
 document.addEventListener('keydown',e=>{if(e.key==='Tab'||e.key.startsWith('Arrow'))root.dataset.pointer='keyboard'},true)
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'&&!e.target.closest(allowed))e.preventDefault()
 })
 const allowed='input,textarea,[contenteditable=true],#article,pre,.reference,.selectText'
 document.addEventListener('selectstart',e=>{if(!(e.target.closest?.(allowed)||e.target.parentElement?.closest(allowed)))e.preventDefault()})
})()


// Keep the original form fields as the source of truth for existing actions.
function foldPanel(owner,title,build){
 const panel=document.createElement('section')
 panel.className='foldChoices';panel.popover='auto';panel.setAttribute('role','dialog')
 panel.setAttribute('aria-label',title)
 const button=(text,action,label=text)=>{
  const el=document.createElement('button')
  el.type='button';el.textContent=text;el.ariaLabel=label
  el.onclick=e=>{e.stopPropagation();action()}
  return el
 }
 const close=()=>{if(panel.matches(':popover-open'))panel.hidePopover()}
 const head=document.createElement('div'),name=document.createElement('strong'),content=document.createElement('div')
 head.className='choiceHead';name.textContent=title
 head.append(name,button('取消',close));panel.append(head,content)
 panel.addEventListener('keydown',e=>e.stopPropagation())
 panel.onclick=e=>e.stopPropagation()
 panel.ontoggle=()=>{
  if(!panel.matches(':popover-open')){
   owner.setAttribute('aria-expanded','false');panel.remove()
  }
 }
 build(content,button,close)
 ;(owner.closest('dialog')||document.body).append(panel)
 owner.setAttribute('aria-expanded','true')
 panel.showPopover()
 const selected=content.querySelector('[aria-pressed=true]')||content.querySelector('button:enabled')
 selected?.focus({preventScroll:true})
 if(selected)content.scrollTop=Math.max(0,selected.offsetTop-content.clientHeight/2)
}
function foldOptions(field){
 const title=field.ariaLabel||field.closest('label')?.firstChild?.textContent?.trim().slice(0,18)||'选择选项'
 foldPanel(field,title,(list,button,close)=>{
  list.className='choiceRows'
  for(const option of field.options){
   if(option.hidden)continue
   const row=button(option.label,()=>{
    close()
    if(field.selectedIndex===option.index)return
    field.selectedIndex=option.index
    for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}))
   })
   row.disabled=option.disabled;row.setAttribute('aria-pressed',option.selected)
   list.append(row)
  }
 })
}
function foldCalendar(field){
 const initial=field.value.split('-').map(Number)
 const cursor=new Date(initial[0],initial[1]-1,1)
 foldPanel(field,field.parentElement.firstChild.textContent,(box,button,close)=>{
  box.className='choiceCalendar'
  const draw=()=>{
   const y=cursor.getFullYear(),m=cursor.getMonth()
   const month=document.createElement('div'),days=document.createElement('div')
   const move=n=>{cursor.setMonth(m+n);draw()}
   month.append(button('‹',()=>move(-1),'上个月'),y+' 年 '+(m+1)+' 月',button('›',()=>move(1),'下个月'))
   for(const name of '一二三四五六日'){
    const label=document.createElement('small');label.textContent=name;days.append(label)
   }
   for(let i=1;i<=new Date(y,m+1,0).getDate();i++){
    const value=[y,m+1,i].map(v=>String(v).padStart(2,'0')).join('-')
    const day=button(i,()=>{field.value=value;close();field.dispatchEvent(new Event('change',{bubbles:true}))},value)
    if(i===1)day.style.gridColumnStart=(cursor.getDay()+6)%7+1
    day.setAttribute('aria-pressed',value===field.value);days.append(day)
   }
   box.replaceChildren(month,days)
  }
  draw()
 })
}
function rememberInk(old,next){
 S.recentInk=[...new Set([next,old,...S.recentInk||[]])].slice(0,8)
}
function foldColor(owner,color,apply){
 foldPanel(owner,'笔触颜色',(box,button,close)=>{
  box.className='discStudio'
  const wheel=document.createElement('div'),hue=document.createElement('i'),cursor=document.createElement('i'),disc=document.createElement('canvas')
  const row=document.createElement('div'),hex=document.createElement('input'),compare=document.createElement('div')
  const orig=button('',()=>load(color),'恢复原色'),sample=document.createElement('i')
  const save=button('使用颜色',()=>{apply(hex.value);close()})
  hex.ariaLabel='十六进制颜色';hex.maxLength=7;hex.spellcheck=false
  compare.append(orig,sample);orig.style.background=color
  row.append(compare,hex,save)
  wheel.className='colorWheel';wheel.append(disc,hue,cursor)
  const recent=document.createElement('div'),title=document.createElement('small')
  title.textContent=S.recentInk?.length?'最近使用与常用色':'常用色';recent.className='inkSwatches'
  for(const c of [...new Set([color,...S.recentInk||[],'#151823','#ffffff','#6879ed','#ef5481','#ff9954','#ffce55','#23ae96'])].slice(0,8)){
   const el=button('',()=>load(c),c);el.style.background=c;recent.append(el)
  }
  box.append(wheel,row,title,recent)
  disc.width=disc.height=400
  const ctx=disc.getContext('2d'),pixels=ctx.createImageData(400,400)
  let h=0,s=0,v=0,last=-1,mode
  function pure(){
   return [5,3,1].map(k=>1-Math.max(0,Math.min((k+h*6)%6,4-(k+h*6)%6,1)))
  }
  function square(x,y){
   const inverse=(a,b)=>{const t=2+a*a-b*b,k=2*Math.SQRT2*a;return (Math.sqrt(Math.max(0,t+k))-Math.sqrt(Math.max(0,t-k)))/2}
   return [inverse(x,y),inverse(y,x)]
  }
  const sat=new Float32Array(160000),light=new Float32Array(160000)
  for(let k=0;k<160000;k++){
   const x=(k%400-199.5)/200,y=(Math.floor(k/400)-199.5)/200
   if(x*x+y*y>1)continue
   const [u,w]=square(x,y)
   sat[k]=(1+u)/2;light[k]=(1-w)*127.5;pixels.data[k*4+3]=255
  }
  function paint(){
   const rgb=pure()
   if(last!==h){
    last=h
    for(let i=0;i<160000;i++){
     const a=sat[i],l=light[i]
     for(let c=0;c<3;c++)pixels.data[i*4+c]=l*(1-a+a*rgb[c])
    }
    ctx.putImageData(pixels,0,0)
   }
   const value='#'+rgb.map(c=>Math.round(255*v*(1-s+s*c)).toString(16).padStart(2,'0')).join('')
   save.disabled=false;hex.value=value;sample.style.background=cursor.style.background=value
   const x=2*s-1,y=1-2*v
   cursor.style.left=50+37*x*Math.sqrt(1-y*y/2)+'%';cursor.style.top=50+37*y*Math.sqrt(1-x*x/2)+'%'
   hue.style.left=50+45*Math.sin(h*2*Math.PI)+'%';hue.style.top=50-45*Math.cos(h*2*Math.PI)+'%'
   hue.style.background='hsl('+h*360+' 100% 50%)'
  }
  function load(value){
   if(!/^#[0-9a-f]{6}$/i.test(value)){save.disabled=true;return}
   const [r,g,b]=value.slice(1).match(/../g).map(c=>parseInt(c,16)/255)
   v=Math.max(r,g,b);const d=v-Math.min(r,g,b);s=v?d/v:0
   if(d)h=((v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d)+6)%6/6
   paint()
  }
  function pick(e){
   const rect=wheel.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width-.5,y=(e.clientY-rect.top)/rect.height-.5,r=Math.hypot(x,y)
   if(e.type==='pointerdown'){
    if(!e.isPrimary||r>.52)return
    wheel.setPointerCapture(e.pointerId);mode=r>.39?'hue':'disc'
   }
   if(!wheel.hasPointerCapture(e.pointerId))return
   if(mode==='hue')h=(Math.atan2(x,-y)/(Math.PI*2)+1)%1
   else{
    const f=Math.max(.37,r),[u,w]=square(x/f,y/f)
    s=(1+u)/2;v=(1-w)/2
   }
   paint()
  }
  wheel.onpointerdown=wheel.onpointermove=pick
  hex.oninput=()=>load(hex.value)
  load(color)
 })
}
;(()=>{
 const selector='select:not([hidden]):enabled,.foldDate'
 document.addEventListener('mousedown',e=>{if(e.target.matches(selector))e.preventDefault()},true)
 document.addEventListener('click',e=>{
  const el=e.target
  if(!el.matches(selector))return
  e.preventDefault();e.stopPropagation()
  if(el.matches('select'))foldOptions(el);else foldCalendar(el)
 },true)
 document.addEventListener('keydown',e=>{
  if(!e.target.matches?.(selector)||!['Enter',' ','ArrowDown','ArrowUp','F4'].includes(e.key))return
  e.preventDefault();e.stopPropagation();e.target.click()
 },true)
})()
