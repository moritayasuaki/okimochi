import {icon,fillIcons} from './icons.js'
import {Session} from './session.js'
import {capabilities} from './companion.js'
import {linkTimeline} from './protocol.js'
import {targetTypes} from './targets.js'
import {clock,interpret,finalize,brief,reflection} from './engine.js'
import {details,download,restore,reportRow} from './report.js'
import {current,position,play,pause,select} from './player.js'
import {editor,explore} from './duality.js'

const $ = id=>document.getElementById(id)
fillIcons(document)
const inputs = [
  ['camera','Facial expression','Camera',false],
  ['mic','Voice tone','Microphone',false],
  ['mouse','Mouse activity','Position, clicks & speed',true],
  ['keys','Keyboard pace','Frequency & speed',true],
  ['macMouse','Mouse position & speed','All displays · points per second',false,'mouse'],
  ['macKeys','Keyboard frequency','All apps · counts only',false,'keys']
]
const store='okimochi.sessions.v1'
let live, tick, toastTimer, markTimer, history=[]
try { history=JSON.parse(localStorage.getItem(store)||'[]').flatMap(r=>{try{return [restore(r)]}catch{return []}}) } catch {}
function persist() {
  try {localStorage.setItem(store,JSON.stringify(history));return true}
  catch {toast('Local storage is full. Download the report to keep it.');return false}
}
function save(r) {
  history.unshift(r)
  history.length=Math.min(50,history.length)
  for(const r of chosen)if(!history.includes(r))chosen.delete(r)
  return persist()
}
function toast(message) {
  clearTimeout(toastTimer)
  $('toast').textContent=message
  $('toast').classList.add('show')
  toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2900)
}

function modal(title,html) {
  $('modal-title').textContent=title
  $('modal-body').innerHTML=html
  if (!$('modal').open) $('modal').showModal()
  $('modal').scrollTop=0
}
const close=()=>$('modal').close()
$('close').onclick=close
$('modal').addEventListener('click',e=>{
  if(e.target!==$('modal'))return
  const box=e.target.getBoundingClientRect()
  if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)close()
})
async function copy(text) {
  try {await navigator.clipboard.writeText(text);toast('Copied to clipboard')}
  catch {modal('Select and copy','<textarea aria-label="Text to copy" readonly></textarea>');const el=$('modal-body').firstChild;el.value=text;el.select()}
}
$('copy-code').onclick=()=>copy($('snippet').textContent)
function showReport(r) {
  modal(r.name,details(r)+`<div class="actions"><button id="copy-prompt" class="primary">${icon('copy',16)}Copy prompt</button><button id="save" class="outline">${icon('save',16)}Download JSON</button></div>`)
  explore($('record-pairs'),r.windows,(w,side,index)=>reviewMoment(r,w,side,()=>showReport(r),index))
  $('copy-prompt').onclick=async()=>{await copy(r.result.prompt); if($('copy-prompt'))$('copy-prompt').textContent='Copied'}
  $('save').onclick=()=>download(r)
  const update=timeline=>{
    linkTimeline(r,timeline)
    for(const w of r.windows){
      delete w.choice.contextAtMs
      interpret(w)
    }
    finalize(r)
    persist()
    renderHistory()
    showReport(r)
  }
  if(r.timeline){
    $('detach').onclick=()=>{
      modal('Detach timeline?',`<p>This removes all scene and object links. Feelings and actions will stay with their original moments.</p>
        <div class="actions"><button id="keep" class="outline">Cancel</button><button id="remove" class="primary">Detach timeline</button></div>`)
      $('keep').onclick=()=>showReport(r)
      $('remove').onclick=()=>update(null)
    }
  }else{
    $('attach').onclick=()=>$('timeline-file').click()
    $('timeline-file').onchange=async e=>{
      const file=e.target.files[0], error=$('timeline-error')
      e.target.value=''
      if(!file)return
      try {
        if(file.size>1000000)throw Error('Choose a timeline under 1 MB.')
        const timeline=JSON.parse(await file.text())
        if(!timeline)throw Error('Choose a JSON timeline.')
        if(error.isConnected && $('modal').open)update(timeline)
      }catch(err){
        error.hidden=false
        error.textContent=err instanceof SyntaxError?'Choose a JSON timeline.':err.message
      }
    }
  }
}
const chosen=new Set()
let combining=false
function renderHistory() {
  if (combining && history.length<2) combining=false
  $('combine').hidden=history.length<2 || combining
  $('history').innerHTML = history.length ? '<div class="panel records"></div><small>? indicates a possible interpretation. The latest 50 sessions are kept in this browser.</small>' :
    `<div class="panel blank">${icon('history',36)}<h2>No saved sessions</h2><p>Start a session in Capture or import a participant’s report.</p><a class="primary" href="#studio">Go to Capture</a></div>`
  history.forEach((r,i)=>{
    const row=document.createElement('div')
    row.className='row'
    row.innerHTML=reportRow(r)+`<button class="ghost delete" aria-label="Delete session">${icon('trash',18)}</button>`
    row.firstChild.onclick=()=>showReport(r)
    row.lastChild.onclick=()=>{
      modal('Delete session?','<p>This removes the report from this browser.</p><div class="actions"><button class="outline" id="cancel">Cancel</button><button class="primary" id="confirm">Delete</button></div>')
      $('cancel').onclick=close
      $('confirm').onclick=()=>{
        history.splice(i,1)
        chosen.delete(r)
        persist();renderHistory();close()
      }
    }
    if(combining) {
      const select=document.createElement('input')
      select.type='checkbox'
      select.checked=chosen.has(r)
      select.setAttribute('aria-label','Select '+r.name)
      select.onchange=()=>{
        if(select.checked)chosen.add(r)
        else chosen.delete(r)
        $('calculate').disabled=chosen.size<2
        $('calculate').textContent='Combine ('+chosen.size+')'
      }
      row.prepend(select)
    }
    $('history').firstChild.append(row)
  })
  if(!combining)return
  const bar=document.createElement('div')
  bar.className='row pick'
  bar.innerHTML='<p>Select sessions for the same experience.</p><div class="actions"><button class="outline" id="cancel-pick">Cancel</button><button class="primary" id="calculate">Combine ('+chosen.size+')</button></div>'
  $('history').prepend(bar)
  $('cancel-pick').onclick=()=>{chosen.clear();combining=false;renderHistory()}
  $('calculate').disabled=chosen.size<2
  $('calculate').onclick=()=>{
    const reports=[...chosen]
    if(new Set(reports.map(r=>r.kind)).size>1)return toast('Choose sessions with the same experience type.')
    const moments=reports.flatMap(r=>r.windows)
    modal('Combined feedback',`<p>${reports.length} sessions · ${moments.length} moments. Explore the same observations from either side.</p>
      <div id="combined-pairs"></div><h3>AI prompt</h3><p class="prompt" id="combined-text"></p>
      <div class="actions"><button class="primary" id="copy-group">${icon('copy',17)}Copy prompt</button></div>`)
    const combined=()=> $('calculate').click()
    explore($('combined-pairs'),moments,(w,side,index)=>reviewMoment(reports.find(r=>r.windows.includes(w)),w,side,combined,index))
    const x={prompt:brief(moments)}
    $('combined-text').textContent=x.prompt
    $('copy-group').onclick=async()=>{await copy(x.prompt); if($('copy-group'))$('copy-group').textContent='Copied'}
  }
}
$('combine').onclick=()=>{combining=true;chosen.clear();renderHistory()}
$('import').onclick=()=>$('import-file').click()
$('import-file').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if (!file) return
  try {
    if(file.size>2500000)throw Error()
    const r=restore(JSON.parse(await file.text()))
    if(save(r))toast('Report imported')
    renderHistory()
  } catch {toast('Choose an Okimochi JSON report under 2.5 MB.')}
}

$('guide').onclick=()=>modal('How it works',`<h3>1. Choose a target</h3>
  <p>Use Companion for an experience that runs elsewhere, open a local file, or try a sample. The target needs no access to Okimochi. Connect explains how to identify scenes and objects in a website, local app or timeline file.</p>
  <h3>2. Start a quiet session</h3>
  <p>Select inputs or leave them all off. Mark moment bookmarks a time without asking for a reaction. No results appear while the session runs. Headphones help keep the soundtrack out of the microphone.</p>
  <h3>3. Review separately</h3>
  <p>Stop before reviewing. You can revisit a moment, confirm a scene or object, correct a feeling and choose what to preserve or improve. Reports stay on this device until you choose to export one. Review also accepts a JSON report from another device.</p>`)
function reviewMoment(r,w,side,done,index=0) {
  modal('Review moment','')
  editor($('modal-body'),w,side,choice=>{
    interpret(w,choice)
    const first=!r.windows.length
    if(first)r.windows.push(w)
    finalize(r)
    if(first)save(r)
    else persist()
    renderHistory()
    done()
  },done,index)
}

const companion=()=>current().kind==='other'
let macReady=false,relayReady=false
const available=key=>{
  if(key==='macMouse'||key==='macKeys')return companion()&&macReady
  return !companion()||['camera','mic'].includes(key)
}
const options=()=>Object.fromEntries(inputs.map(([k])=>[k,available(k)&&$(k).checked]))
$('inputs').innerHTML=inputs.map(([key,label,desc,on,symbol=key])=>`<label class="signal">
  <span class="symbol ${symbol}">${icon(symbol,21)}</span><div>${label}<small>${desc}</small></div>
  <input type="checkbox" id="${key}" autocomplete="off" role="switch" aria-label="${label}" ${on?'checked':''}></label>`).join('')
$('kind').replaceChildren(...Object.entries(targetTypes).map(([kind,label])=>new Option(label,kind)))
function setup(){
  for(const [key] of inputs)$(key).closest('label').hidden=!available(key)
  const n=Object.values(options()).filter(Boolean).length
  $('count').textContent=n ? n+' selected' : 'Marks only'
  $('companion-mode').setAttribute('aria-pressed',String(companion()))
  $('load-file').setAttribute('aria-pressed',String(!current().demo&&!companion()))
  const help=$('input-help')
  if(companion()){
    help.textContent=macReady
      ? 'Mac inputs cover every app. Positions are rounded to screen percentages. Key counts exclude typed text. Stop before entering sensitive information.'
      : 'Mac inputs require the local macOS server. Run risp tasks serve on the target Mac and open its local Companion page.'
  }else{
    help.textContent='Pointer and keyboard activity are limited to this preview. Switching tabs ends capture.'
  }
  if(!n)help.textContent+=' Mark a moment or add feedback after you stop.'
}
capabilities().then(({mac,relay})=>{
  macReady=!!mac
  relayReady=!!relay
  $('relay-setup').hidden=!relayReady
  if(!live)setup()
})
$('inputs').onchange=setup
function status(key,value){
  if(key==='relay'){
    failed.add(value)
    $('pair').hidden=true
    $('pair-code').textContent=''
  }else if(key==='mac'){
    failed.add(value)
    $('mac-live').hidden=true
  }else{
    if(!['Access denied','Disconnected','Device unavailable','Model unavailable','Video unavailable','Unavailable'].includes(value))return
    failed.add((key==='mic'?'Microphone':'Camera')+' unavailable')
  }
  $('device-notice').textContent=[...failed].join(' · ')
}
const failed=new Set()
function start(){
  if(live||document.hidden)return
  const external=companion()
  const kind=external?$('kind').value:current().kind
  const name=external?$('target-name').value.trim()||targetTypes[kind]:current().name
  const background=external&&$('background').checked
  const chosenInputs=options()
  chosenInputs.relay=external&&relayReady&&$('relay').checked
  const usingMac=chosenInputs.macMouse||chosenInputs.macKeys
  $('mac-live').hidden=!usingMac
  $('mac-live').textContent=[chosenInputs.macMouse?'Mouse':null,chosenInputs.macKeys?'Key counts':null].filter(Boolean).join(' + ')+' · Mac-wide'
  $('companion-name').textContent=name
  $('companion-note').textContent=background?'Switch to your target. Return here to stop.':'Keep this window visible alongside your experience.'
  $('companion-live').hidden=!external
  $('device-notice').textContent=''
  failed.clear()
  $('history').replaceChildren()
  $('modal-body').replaceChildren()
  pause()
  $('session-bar').hidden=false
  $('mark').disabled=true
  $('live-label').textContent='Preparing…'
  document.body.classList.add('preparing')
  $('timer').lastChild.textContent='00:00'
  $('mark').lastElementChild.textContent='Mark moment'
  document.body.classList.add('live')
  document.title=usingMac?'● Mac inputs active · Okimochi':'● Session active · Okimochi'
  window.scrollTo(0,0)
  live=new Session({root:$('content'),kind,name,options:chosenInputs,background,
    capture:external?'companion':current().demo?'sample':'local',
    time:position,playback:$('seek'),status,onHide:()=>stop(true),
    onReady:()=>{
      document.body.classList.remove('preparing')
      const code=live.relay?.code
      $('pair').hidden=!code
      $('pair-code').textContent=code||''
      $('live-label').textContent='Active'
      $('mark').disabled=false
      tick=setInterval(()=>{$('timer').lastChild.textContent=clock((performance.now()-live.start)/1000)},500)
      play()
    }})
}
async function stop(silent=false){
  if(!live)return
  clearInterval(tick)
  clearTimeout(markTimer)
  const session=live
  live=null
  pause()
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
  $('stage').classList.remove('popped')
  $('relay').checked=$('background').checked=false
  $('macMouse').checked=$('macKeys').checked=false
  const ended=session.stop()
  $('pair').hidden=true
  $('pair-code').textContent=''
  if(session.mac||session.relay){
    $('stop').disabled=$('mark').disabled=true
    $('live-label').textContent='Stopping…'
    await ended
    $('stop').disabled=false
  }
  setup()
  $('session-bar').hidden=$('companion-live').hidden=true
  document.body.classList.remove('live','preparing')
  document.title='Okimochi · Capture'
  const r=session.record
  const saved=r.windows.length && save(r)
  if(silent){renderHistory();return}
  if(!r.windows.length){
    modal('Session ended','<p>No moments were captured. You can still reflect on the experience now.</p><div class="actions"><button id="done" class="outline">Done</button><button class="primary" id="reflect">Add feedback</button></div>')
    $('reflect').onclick=()=>reviewMoment(r,reflection(r),'feeling',()=>{
      close()
      if(r.windows.length){location.hash='sessions';showReport(r)}
    })
  } else {
    modal('Session ended',`<p>${saved?'Saved on this device. You can open it later in Review.':'Browser storage is full. Download the report before closing this page.'}</p>
      <div class="actions"><button id="done" class="outline">Done</button><button id="review" class="primary">Open review</button></div>`)
    $('review').onclick=()=>{
      close()
      location.hash='sessions'
      showReport(r)
    }
  }
  $('done').onclick=close
}
$('start').onclick=start
$('stop').onclick=()=>stop()
$('stage').addEventListener('okimochi-ended',()=>stop())
$('mark').onmousedown=e=>e.preventDefault()
$('mark').onclick=()=>{
  if(!live)return
  live.mark()
  clearTimeout(markTimer)
  $('mark').lastElementChild.textContent='Marked'
  markTimer=setTimeout(()=>$('mark').lastElementChild.textContent='Mark moment',800)
}
function choose(kind,file){
  if(live)return
  $('relay').checked=$('background').checked=false
  $('macMouse').checked=$('macKeys').checked=false
  select(kind,file)
  setup()
}
$('source').onclick=()=>{
  pause()
  const choices=[['movie','film','Evening Drift','45-second sample film'],['web','web','Trailfinder','Interactive sample website']]
  modal('Choose a sample',choices.map(([kind,key,title,desc])=>`<button class="option" data-sample="${kind}"><span class="symbol">${icon(key)}</span><span>${title}<small>${desc}</small></span>${icon('arrow',16)}</button>`).join(''))
  document.querySelectorAll('[data-sample]').forEach(el=>el.onclick=()=>{close();choose(el.dataset.sample)})
}
$('companion-mode').onclick=()=>{choose('other');$('kind').focus({preventScroll:true})}
$('load-file').onclick=()=>{pause();$('choose').click()}
$('choose').onchange=e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file||live)return
  const kind={video:'movie',audio:'music',image:'art'}[file.type.split('/')[0]]
  if(kind)choose(kind,file)
  else if(file.type==='text/plain'||/\.(txt|md)$/i.test(file.name))choose('story',file)
  else toast('Choose a video, audio, image or plain text file.')
}
$('story').onerror=$('video').onerror=$('art').onerror=()=>{
  if(current().demo||companion())return
  stop(true)
  choose('movie')
  toast('This file could not be opened. Try another format.')
}

function route(){
  const id=['sessions','embed'].includes(location.hash.slice(1))?location.hash.slice(1):'studio'
  if(live)stop(true)
  if(id!=='studio')pause()
  if(id==='studio'&&location.hash==='#companion')choose('other')
  if(id!=='sessions'&&$('modal').open)close()
  for(const el of document.querySelectorAll('main>section'))el.hidden=el.id!==id
  for(const el of document.querySelectorAll('nav a')){
    if(el.hash==='#'+id)el.setAttribute('aria-current','page')
    else el.removeAttribute('aria-current')
  }
  document.title='Okimochi · '+({studio:'Capture',sessions:'Review',embed:'Connect'}[id])
  if(id==='sessions')renderHistory()
}
setup()
window.addEventListener('hashchange',route)
route()
