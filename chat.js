const host=document.createElement('neo-chat')
const ui=host.attachShadow({mode:'closed'})
ui.innerHTML=`<style>
:host{all:initial;font:14px Consolas,monospace;color:#a2f6b6}
footer{position:fixed;bottom:0;left:0;right:0;height:28px;display:flex;background:#0b2417;z-index:2147483647;align-items:center;gap:14px;white-space:nowrap}
button,input{font:inherit;color:inherit;border:0;background:none}
button{cursor:pointer;height:100%;padding:0 12px}
button:hover,button:focus-visible{background:#195434}
b{background:#8aff96;color:#021107;padding:0 16px;line-height:28px}
em{margin-left:auto;font-style:normal;color:#7bce93}
dialog{background:#040d09;color:inherit;border:1px solid #64ffa0;width:min(480px,85vw);padding:16px;box-shadow:0 15px 64px #0008}
dialog::backdrop{background:#000804cc}
input{box-sizing:border-box;width:100%;outline:none;border-bottom:1px solid #27663d;padding:12px 4px;margin-bottom:10px;color:#8aff96}
section{max-height:48vh;overflow:auto}
section button{display:flex;justify-content:space-between;width:100%;text-align:left;padding:10px}
small{color:#ceffcf;font:inherit}
@media(max-width:680px){em,span{display:none}footer{gap:4px}}

footer{border-top:1px solid #489d5d;text-shadow:0 0 5px #60ff8555}
b{letter-spacing:1px;text-shadow:none}
#menu{color:#caffd0}
#cmd{color:#84ffa0}
dialog{box-shadow:0 0 25px #49ff781a,inset 0 0 28px #0008}
input{caret-color:#8aff96;caret-shape:block}
footer::before{content:"";position:fixed;inset:0;pointer-events:none;
 background:repeating-linear-gradient(0deg,#0002 0 1px,transparent 1px 3px),radial-gradient(ellipse at center,transparent 55%,#0004 100%);
 box-shadow:inset 0 0 28px #0006}
@media(prefers-contrast:more){footer::before{display:none}}

:host([plain]){font:14px system-ui;color:CanvasText}
:host([plain]) footer::before{display:none}
:host([plain]) :is(footer,dialog,input,b,small,em,#cmd,#menu){
 background:Canvas!important;color:CanvasText!important;text-shadow:none;box-shadow:none;border-color:GrayText;caret-shape:auto;caret-color:auto
}
:host([plain]) button:is(:hover,:focus-visible){outline:2px solid Highlight;outline-offset:-2px}
</style><footer><b>NORMAL</b><button id="menu">~/neochat</button><span>↑/↓ chats　 Space write　 f find</span><em>[utf-8]　messenger</em><button id="cmd">: commands</button><button id="off" title="Restore Facebook until reload">×</button></footer>
<dialog><small> > NeoChat　/　commands</small><input placeholder=": type a command" aria-label="Command"><section></section></dialog>`
const $=s=>ui.querySelector(s), dialog=$('dialog'), field=$('input'), list=$('section')
let enabled=true,active=false,selected,mode=$('b'),pending=new Set(),frame
const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'
const editable=e=>e?.isContentEditable||e?.matches?.('input,textarea,[role=textbox],[role=searchbox]')
function status(msg){
 mode.textContent=msg||(editable(document.activeElement)?'INSERT':'NORMAL')
 mode.style.background=msg?'#ffcb78':mode.textContent==='INSERT'?'#64ffa0':'#8aff96'
}
function focusBox(search){
 clearSelection()
 const boxes=[...document.querySelectorAll(search?'input[type=search],input[role=combobox],input[placeholder],[role=searchbox]':'[contenteditable=true][role=textbox],[role=main] textarea')].filter(visible)
 const box=search?boxes[0]:boxes.at(-1)
 if(box)box.focus()
 else status('Click '+(search?'search':'composer'))
}
function clearSelection(){selected?.removeAttribute('data-neo-selected');selected=null}
function threadId(link){
 return link.pathname.match(/^\/messages\/(?:[^/]+\/)*?t\/([^/]+)/)?.[1]
}
function step(n){
 const links=[...document.querySelectorAll('a[href*="/messages/"]')].filter(a=>threadId(a)&&visible(a))
 const sidebar=links.filter(a=>a.closest('[role=navigation],nav'))
 const rows=[...new Map((sidebar.length?sidebar:links).map(a=>[threadId(a),a])).values()]
 const current=threadId(location)
 let i=n?rows.indexOf(selected):-1
 if(i<0&&current)i=rows.findIndex(a=>threadId(a)===current)
 if(i<0)i=rows.findIndex(a=>a.closest('[aria-current=page],[aria-current=true],[aria-selected=true]'))
 clearSelection()
 if(!rows.length)return status('No chat links')
 if(i<0&&current)return status('Chat outside list')
 selected=rows[i<0?0:Math.max(0,Math.min(rows.length-1,i+n))]
 selected.dataset.neoSelected=''
 selected.focus({preventScroll:true})
 selected.scrollIntoView({block:'nearest'})
 status('ENTER ↵')
}

let themed=true
const prefs=globalThis.chrome?.storage?.local
function applyTheme(value){
 themed=value
 host.toggleAttribute('plain',!value)
 document.documentElement.classList.toggle('neo',active&&value)
 if(active&&value)queue(document.body)
}
function setTheme(value){
 applyTheme(value)
 prefs?.set({themed:value}).catch(()=>status('Not saved'))
}
prefs?.get({themed:true}).then(data=>applyTheme(data.themed))
globalThis.chrome?.storage?.onChanged.addListener((changes,area)=>{
 if(area==='local'&&changes.themed)applyTheme(changes.themed.newValue!==false)
})
function disable(){enabled=false;sync()}
const actions=[
 ['Write a message','Space',()=>focusBox(false)],['Search Messenger','f',()=>focusBox(true)],
 ['Next chat','↓',()=>step(1)],['Previous chat','↑',()=>step(-1)],
 ['Open selected chat','Enter',()=>{selected?.click();clearSelection();status()}],
 ['theme off','Messenger colors',()=>setTheme(false)],
 ['theme on','CRT colors',()=>setTheme(true)],
 ['Restore Facebook until reload','×',disable]]
function render(){
 list.replaceChildren()
 for(const [name,key,run] of actions){
 if(!name.toLowerCase().includes(field.value.trim().replace(/^:/,'').toLowerCase()))continue
 const btn=document.createElement('button')
 btn.textContent=name
 const hint=document.createElement('small');hint.textContent=key;btn.append(hint)
 btn.onclick=()=>{dialog.close();run()};list.append(btn)
 }
 if(!list.children.length)list.textContent='No matching commands'
}
function menu(){field.value='';render();dialog.showModal();field.focus()}
field.oninput=render
field.onkeydown=e=>{if(e.key==='Enter')list.firstElementChild?.click()}
$('#menu').onclick=$('#cmd').onclick=menu
$('#off').onclick=disable
document.addEventListener('focusin',()=>status())
document.addEventListener('focusout',()=>queueMicrotask(()=>status()))
window.addEventListener('keydown',e=>{
 if(!active||dialog.open||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||document.querySelector('[role=dialog]'))return
 if(e.key==='Escape'){
 e.preventDefault();e.stopPropagation()
 if(editable(e.target))e.target.blur()
 step(0)
 return
}
 if(editable(e.target)||e.target===host)return
 if(e.key==='Enter'&&!selected)return
 const key=({ArrowDown:'↓',ArrowUp:'↑',' ':'Space',j:'↓',k:'↑',i:'Space'})[e.key]||e.key
 const fn=key===':'?menu:actions.slice(0,5).find(a=>a[1]===key)?.[2]
 if(fn){e.preventDefault();e.stopPropagation();fn()}
},true)
// Adapt hard-coded light neutral colors left over after applying the theme variables.
function tint(el){
 if(!el.matches('div,span,a,p,label'))return
 const style=getComputedStyle(el)
 for(const [prop,attr] of [['backgroundColor','neoBg'],['color','neoText']]){
 const rgb=style[prop].match(/^rgb\((\d+), (\d+), (\d+)\)$/)
 if(!rgb)continue
 const [r,g,b]=rgb.slice(1).map(Number)
 if(Math.max(r,g,b)-Math.min(r,g,b)>25)continue
 if(prop==='backgroundColor'&&r>205)el.dataset[attr]=r>248?'base':'soft'
 if(prop==='color'&&r<140&&el.firstChild?.nodeType===3)el.dataset[attr]=r>75?'muted':'base'
 }
}
function queue(el){
 if(el.nodeType!==1||!active||!themed)return
 pending.add(el)
 if(!frame)frame=requestAnimationFrame(()=>{
 frame=0
 const nodes=new Set()
 for(const root of pending)if(root.isConnected){nodes.add(root);root.querySelectorAll('div,span,a,p,label').forEach(n=>nodes.add(n))}
 pending.clear()
 if(active)nodes.forEach(tint)
 })
}
// A conversation can be mounted outside the main landmark, especially in split view.
// Match the compact group of filters, never a single chat with a similar name.
const filterNames=/^(all|unread|groups|communities|összes|olvasatlan|olvasatlanok|csoportok|közösségek)$/i
function markFilters(){
 const controls='[role=tab],button,[role=button],a,[role=radio],[role=link]'
 const matches=new Map()
 for(const el of document.querySelectorAll(controls)){
 if(el.closest('[role=dialog],[role=row],[role=log],[contenteditable=true],a[href*="/messages/t/"]'))continue
 const label=(el.getAttribute('aria-label')||el.textContent).trim().replace(/\s*\(?\d+\+?\)?$/,'')
 if(filterNames.test(label))matches.set(el,label.toLowerCase())
 }
 const blocks=new Set()
 for(const start of matches.keys()){
 for(let box=start.parentElement;box&&box!==document.body;box=box.parentElement){
 if(box.matches('nav,[role=navigation],main,[role=main]')||box.querySelector('input,textarea,[contenteditable=true],[role=grid],[role=row],a[href*="/messages/t/"],a[href*="/messages/e2ee/t/"]'))break
 const names=new Set([...matches].filter(([el])=>box.contains(el)).map(([,name])=>name))
 if(names.size>=3){
 blocks.add(box)
 break
 }
 }
 }
 for(const old of document.querySelectorAll('[data-neo-filters]'))if(!blocks.has(old))old.removeAttribute('data-neo-filters')
 for(const box of blocks)box.dataset.neoFilters=''
}
let threadRoot, scanFrame
function locateThread(){
 scanFrame=0
 let root=null
 if(active){
 markFilters()
 const editor=[...document.querySelectorAll('[contenteditable=true],textarea')].find(e=>visible(e)&&!e.closest('[role=dialog],[role=navigation],[role=search]'))
 if(editor){
 for(let node=editor.parentElement;node&&node!==document.body;node=node.parentElement){
 if(node.matches('[role=main],main')||node.querySelector('[role=log],[role=grid],[role=row],[role=listitem]')){
 root=node
 break
 }
 }
 }
 }
 if(root!==threadRoot){
 threadRoot?.removeAttribute('data-neo-thread')
 root?.setAttribute('data-neo-thread','')
 threadRoot=root
 }
}
function scheduleThread(){
 if(!scanFrame)scanFrame=requestAnimationFrame(locateThread)
}
function sync(){
 const next=enabled&&/^\/messages(\/|$)/.test(location.pathname)
 if(next===active)return
 active=next; scheduleThread()
 document.documentElement.classList.toggle('neo-layout',active)
 applyTheme(themed)
 if(active){document.body.append(host);queue(document.body)}
 else{clearSelection();dialog.close();host.remove()}
}
sync()
new MutationObserver(records=>{
 sync()
 if(active){
 scheduleThread()
 for(const record of records)record.addedNodes.forEach(queue)
 }
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["role","contenteditable","aria-hidden"]})
window.addEventListener('popstate',sync)
