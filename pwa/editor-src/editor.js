import {Editor,Node} from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import {TaskItem,TaskList} from '@tiptap/extension-list'
import {TableKit} from '@tiptap/extension-table'
import {TextStyleKit} from '@tiptap/extension-text-style'
import Highlight from '@tiptap/extension-highlight'
import TextAlign from '@tiptap/extension-text-align'
function flatten(n){
 const c=n.content||[],inner=c.map(flatten)
 switch(n.type){
 case 'text':return n.text
 case 'hardBreak':return '\n'
 case 'foldRef':return '@fold:'+n.attrs.key
 case 'heading':return '#'.repeat(n.attrs.level)+' '+inner.join('')
 case 'blockquote':return inner.map(t=>'> '+t).join('\n')
 case 'codeBlock':return '```'+(n.attrs.language||'')+'\n'+inner.join('')+'\n```'
 case 'taskItem':return (n.attrs.checked?'[x] ':'[ ] ')+inner.join('\n')
 case 'bulletList':return inner.map(t=>'- '+t).join('\n')
 case 'orderedList':return inner.map((t,i)=>i+1+'. '+t).join('\n')
 case 'tableRow':return '|'+inner.join('|')+'|'
 case 'paragraph':return inner.join('')
 default:return inner.join('\n')
 }
}
window.foldEngine=({host,content,ref,change,select,drop,paste})=>{
 const Reference=Node.create({
  name:'foldRef',group:'block',atom:true,draggable:true,
  addAttributes(){return {key:{default:''}}},
  parseHTML(){return [{tag:'div[data-fold]',getAttrs:el=>({key:el.dataset.fold})}]},
  renderHTML({node}){return ['div',{'data-fold':node.attrs.key},'灵感引用']},
  addNodeView(){return ({node})=>({dom:ref(node.attrs.key),stopEvent:event=>event.type==='click'||event.type==='mousedown'})}
 })
 const editor=new Editor({element:host,parseOptions:{preserveWhitespace:true},extensions:[StarterKit.configure({trailingNode:{notAfter:["heading","blockquote","bulletList","orderedList","taskList","codeBlock","paragraph"]},heading:{levels:[1,2,3]},link:{openOnClick:false}}),TaskList,TaskItem.configure({nested:true}),TableKit.configure({table:{resizable:true,cellMinWidth:44}}),TextStyleKit,Highlight.configure({multicolor:true}),TextAlign.configure({types:['paragraph','heading']}),Reference],content,injectCSS:false,enableContentCheck:true,onContentError:({error})=>{throw error},
 editorProps:{attributes:{'aria-label':'文档正文',role:'textbox','aria-multiline':'true',spellcheck:'true'},handleDrop(view,e){const key=e.dataTransfer.getData('application/fold-ref');if(!key)return false;e.preventDefault();drop(key,view.posAtCoords({left:e.clientX,top:e.clientY})?.pos);return true},handlePaste(view,e){const f=Array.from(e.clipboardData.files).find(v=>v.type.startsWith('image/'));if(!f)return false;paste(f);return true}},
 onUpdate:({editor})=>change(editor,flatten(editor.getJSON())),onSelectionUpdate:({editor})=>select(editor)})
 return editor
}
window.foldText=flatten
