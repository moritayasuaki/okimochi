// Self-host this module on the host page's origin. The only delivery path is
// a deliberate "Send to site" click after review.
import {saveFile} from './download.js'
import {mountQuick} from './quick.js'
import {Session} from './session.js'
import {bindNoteInput} from './note-input.js'
import {interpret,finalize,reflection,promptForReport} from './engine.js'
import {icon} from './icons.js'
import {download,shareReport} from './report.js'
import {esc,editor,momentText,timelineDetails,textPanels,bindText} from './duality.js'
import {targetTypes} from './targets.js'
import {validId} from './protocol.js'
import {setupSpeech,transcriptStatus,transcriptNotice} from './speech-options.js'

const host=document.createElement('aside')
host.setAttribute('data-okimochi-private','')
host.setAttribute('aria-label','Okimochi feedback')
document.body.append(host)
const ui=host.attachShadow({mode:'closed'})
const $=s=>ui.querySelector(s)
const logo=new URL('./logo.svg',import.meta.url)
ui.innerHTML=`<link href="${new URL('./duality.css',import.meta.url)}" rel="stylesheet">
<link href="${new URL('./quick.css',import.meta.url)}" rel="stylesheet"><style>
:host{all:initial;position:fixed;bottom:18px;right:18px;z-index:2147483646;color:#252238;font:14px/1.45 system-ui,sans-serif}
*{box-sizing:border-box}button{border:0;cursor:pointer;font:inherit;font-weight:600;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:7px;padding:11px 15px;background:#6949ea;color:white}
button:focus-visible{outline:3px solid #ab9df5;outline-offset:2px}
button:hover{filter:brightness(.94)}button:disabled{opacity:.5;cursor:auto}
main,#launcher,#capture{box-shadow:0 5px 32px #22213b24;border:1px solid #e5e2ee}
main{padding:18px;width:min(356px,calc(100vw - 36px));max-height:calc(100dvh - 46px);overflow:auto;border-radius:20px;background:white}
header,label,footer{display:flex;gap:9px;align-items:center}
header{font-weight:740;font-size:17px;letter-spacing:-.6px}
header button{margin-left:auto;padding:4px;background:white;color:#67637b}
p{font-size:13px;color:#66657a;line-height:1.5;overflow-wrap:anywhere}
label{margin:9px 0;font-size:14px;overflow-wrap:anywhere}
input{flex:none;accent-color:#6949ea;width:17px;height:17px}
#transcript-options{display:grid;grid-template-columns:1fr auto;gap:6px 10px;align-items:center;margin:8px 0 12px;padding:11px 12px;background:#f6f4ff;border-radius:12px}
#transcript-options[hidden]{display:none}
#transcript-options label{margin:0;font-size:13px;font-weight:620}
#transcript-lang{border:1px solid #dcd9e9;border-radius:8px;background:white;padding:6px;font:inherit;color:inherit;max-width:100%}
#transcript-note{grid-column:1/-1;font-size:12px;line-height:1.5;color:#595873}
#finishing{padding:8px 12px;color:#514f64;font-size:13px}
footer{flex-wrap:wrap;margin-top:14px}footer button{flex:1;padding:10px;font-size:13px}
#launcher{background:white;color:#30264f}
.alt{background:#f3f0fe;color:#573ace}
#start{width:100%}
h3{margin:15px 0 4px;font-size:16px;overflow-wrap:anywhere}
.moments{max-height:205px;overflow:auto;margin:12px 0}
#capture{position:relative;border-radius:16px;background:white;padding:5px;max-width:calc(100vw - 36px)}
.controls{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.active{display:flex;align-items:center;gap:6px;color:#514f64;font-size:12px;font-weight:600;margin:0 7px}
.active::before{content:"";width:7px;height:7px;border-radius:50%;background:#cb4757}
#capture button{font-size:12px;min-height:36px;padding:8px 10px;gap:5px;border-radius:10px}
#capture #mark{width:106px}
#capture #stop{background:#302d40}
#devices:not(:empty){color:#615c77;font-size:12px;padding:6px 9px}
#capture #add-note{min-width:88px}
#note-editor{position:absolute;right:0;bottom:calc(100% + 8px);width:min(340px,calc(100vw - 36px));max-height:calc(100dvh - 140px);overflow:auto;padding:14px;border:1px solid #e5e2ee;border-radius:16px;background:#fff;box-shadow:0 5px 32px #22213b24}
#note-editor label{font-weight:630;margin:0 0 8px}
#note-editor textarea{display:block;width:100%;resize:none;font:inherit;padding:8px 10px;border-radius:9px;border:1px solid #c9c6d8;background:#faf9fe;color:inherit}
#note-editor textarea:focus{outline:2px solid #8d73ed;outline-offset:1px}
#note-editor>div{display:flex;justify-content:flex-end;gap:7px;margin-top:10px}
@media(max-width:425px){
  .controls{justify-content:space-between}
  #capture button{padding:7px}
  #capture #mark,#capture #add-note{width:auto;min-width:0}
  #note-editor textarea{font-size:16px}
  .active{margin:0 4px}
}
@media(max-width:382px){.active{width:100%;padding:3px 0}}
@media(max-width:310px){#capture button{padding:7px 4px}#capture #mark{width:auto;flex:1}.active{margin:0 4px}}
#body button{font-family:inherit}
#body .outline{color:#42385c;background:#f2effb}
#body .answers button{padding:7px 9px;font-size:13px}
#body .more-answers button{color:#5a5077}
#body .check-pair p{font-size:13px}
#body main{overscroll-behavior:contain}
#body .primary{font-size:14px;padding:10px}
#body .review-row{padding:9px 7px;background:#f6f5fb;color:#27233e;text-align:left;font-size:12px;margin:4px 0;width:100%;justify-content:flex-start}
#body .review-row>span{flex:1;overflow-wrap:anywhere}
#body .check-pair{margin-top:12px}
#body .review-row b{display:block}
#body .review-row .tendency{font-size:11.5px}
#body .map-list button{padding:9px;gap:9px}
#body .map-list .face{width:28px;height:28px}
#body .layer-tab{padding:9px 5px}
#body .pair-actions{position:sticky;bottom:-18px;background:white;padding:10px 0}
.face{width:36px;height:36px}
small{display:block;color:#6e6c83;margin-top:5px}
details{max-height:200px;overflow:auto;font-size:13px;overflow-wrap:anywhere}summary{cursor:pointer;font-weight:650}
</style><div id="body"></div>`
let active, report, delivery, confirmation, disconnectContext, notice=''
const body=$('#body')
const config=Array.from(document.scripts).find(script=>script.src===import.meta.url)?.dataset || {}

const revision=config.okimochiRevision||''
const target=validId(config.okimochiTarget||'') && (!revision || validId(revision)) ? config.okimochiTarget : ''

// A target may publish its initial scene synchronously in response to ready.
function connectContext(session) {
  const notify=type=>window.dispatchEvent(new CustomEvent(type,{detail:{version:1,target,revision}}))
  const receive=event=>session.noteContext(event.detail)
  window.addEventListener('okimochi:context',receive)
  disconnectContext=()=>{
    window.removeEventListener('okimochi:context',receive)
    notify('okimochi:closed')
  }
  notify('okimochi:ready')
}

function shell(html) {
  body.innerHTML=`<main><header><img src="${logo}" width="26" alt="">okimochi<button id="min" aria-label="Minimize">${icon('down',21)}</button></header>${html}</main>`
  $('#min').onclick=minimize
}

function minimize() {
  body.innerHTML=`<button id="launcher"><img src="${logo}" width="25" alt="">${delivery?'Check delivery':report?'Session ended':'Give feedback'}</button>`
  $('#launcher').onclick=()=>delivery?showDelivery():report?ended():settings()
}

function settings() {
  const choices=[['camera','Facial expression · camera'],['mic','Voice tone · microphone'],['transcript','Voice transcript · microphone'],['mouse','Pointer areas, clicks and speed'],['keys','Keyboard pace · counts only']]
  if(target)choices.push(['context','Scene and object IDs and playback time from '+esc(target)])
  shell(`<p>Choose what to include. You can mark moments and add notes with every signal off.</p>
    ${choices.map(([k,v])=>`<label><input type="checkbox" id="${k}">${v}</label>`).join('')}
    <p>Processing stays on this device. Okimochi excludes recordings and text entered on this site outside the widget. Switching tabs ends capture.</p>
    <p>After you stop, you can review the session or discard it. Sharing happens only when you choose Send to site.</p>
    <button id="start">Start feedback</button>`)
  setupSpeech($('#transcript'),$('#transcript').closest('label'))
  $('#start').onclick=()=>{
    const options=Object.fromEntries(choices.map(([key])=>[key,$('#'+key).checked]))
    if(options.transcript)options.lang=$('#transcript-lang').value
    start(options)
  }
}

function start(options) {
  const video=document.querySelector('video[data-okimochi-video]')
  const audio=document.querySelector('audio[data-okimochi-audio]')
  const kind=Object.hasOwn(targetTypes,config.okimochiKind)
    ? config.okimochiKind : video?'movie':audio?'music':'web'
  const name=config.okimochiName?.trim().slice(0,80) ||
    (kind==='web'?'Website feedback':targetTypes[kind]+' feedback')
  const playback=target&&!options.context?null:kind==='movie'?video:kind==='music'?audio:null
  // The only live output is a neutral control bar and device availability.
  body.innerHTML=`<div id="capture" role="group" aria-label="Feedback session">
    <div id="devices" role="status"></div>
    <div class="controls"><span class="active">Preparing</span>
      <button disabled id="mark" class="alt" aria-label="Mark moment">Mark moment</button>
      <button disabled id="add-note" class="alt" type="button" aria-expanded="false">Add note</button>
      <button id="stop">${icon('stop',13)}Stop</button>
    </div>
  </div>`
  const devices=$('#devices')
  const unavailable=new Set()
  function status(key,value) {
    if(key==='transcript'){
      const warning=transcriptStatus(value)
      if(!warning)return
      unavailable.add(warning)
    }else if(['camera','mic'].includes(key)&&['Access denied','Disconnected','Model unavailable','Device unavailable','Unavailable'].includes(value)){
      unavailable.add(key==='mic'?'Microphone unavailable':'Camera unavailable')
    }
    devices.textContent=[...unavailable].join(' · ')
  }
  active=new Session({options,root:document,kind,name,playback,
    target:options.context?target:'',revision:options.context?revision:'',
    time:playback?()=>playback.currentTime:undefined,
    ignore:e=>e.composedPath().includes(host),status,onHide:stop,
    onReady:()=>{
      $('.active').textContent='Active'
      $('#mark').disabled=false
      bindNoteInput($('#capture'),active)
      if(options.context)connectContext(active)
    }})
  const mark=$('#mark')
  // A pointer bookmark should leave keyboard focus on the target.
  mark.onmousedown=e=>e.preventDefault()
  mark.onclick=()=>{
    active.mark()
    clearTimeout(confirmation)
    mark.textContent='Marked'
    confirmation=setTimeout(()=>mark.textContent='Mark moment',750)
  }
  $('#stop').onclick=stop
}

async function stop() {
  if(!active)return
  clearTimeout(confirmation)
  const session=active
  active=null
  const result=session.stop()
  disconnectContext?.()
  disconnectContext=undefined
  if(result instanceof Promise){
    body.innerHTML='<div id="capture"><div id="finishing" role="status">Finishing transcript…</div></div>'
    report=await result
  }else report=result
  notice=transcriptNotice(report,session.options.transcript)
  ended()
}

function clear() {
  clearTimeout(delivery?.timer)
  delivery=report=null
  minimize()
}

function ended() {
  if(!report.windows.length) {
    shell(notice+'<p>Session ended. No moments were captured.</p><footer><button id="done" class="alt">Done</button><button id="reflect">Add feedback</button></footer>')
    $('#done').onclick=clear
    $('#reflect').onclick=()=>check(reflection(report))
    return
  }
  shell(`<h3>Session ended</h3>${notice}
    <p>Your session is on this device. You can review it before deciding whether to share.</p>
    <footer><button class="alt" id="discard">Discard</button><button class="alt" id="review">Review</button><button id="quick">Quick review</button></footer>`)
  $('#discard').onclick=clear
  $('#review').onclick=review
  $('#quick').onclick=()=>{
    const panel=()=>{
      shell('<div id="quick-body"></div>')
      return $('#quick-body')
    }
    mountQuick(panel(),report,{
      commit:()=>{}, // Widget reports stay in memory until acknowledged or discarded.
      edit:(w,resume)=>check(w,()=>resume(panel())),
      finish:review
    })
  }
}

function check(w,done) {
  shell('<div id="check"></div>')
  editor($('#check'),w,'feeling',choice=>{
    interpret(w,choice)
    if(!report.windows.length)report.windows.push(w)
    finalize(report)
    if(done)done()
    else review()
  },done||(report.windows.length?review:ended),0,report.windows)
}

function review() {
  const {timeline}=report
  const destination=target?[target,revision].filter(Boolean).map(esc).join(' · '):''
  shell(`<h3>${esc(report.name)}</h3>
    ${destination?`<p>Target <strong>${destination}</strong></p>`:''}
    ${report.timelineUnavailable?'<p>The target exceeded the event limit. Only participant observations are available.</p>':''}
    <p>Select a moment to write a note or review a feeling or relationship. A question mark means a suggestion that could be wrong.</p>
    <div class="moments">${report.windows.map((w,i)=>`<button class="review-row" data-edit="${i}"><span>${momentText(w)}</span>${icon('arrow',15)}</button>`).join('')}</div>
    ${timeline?timelineDetails(timeline):''}
    ${textPanels(report)}
    <details><summary>See the data and AI prompt</summary>
      <p data-report-prompt>${esc(promptForReport(report))}</p>
      ${report.windows.map(w=>`<p>${esc(w.where)} · ${esc(w.evidence)}<br>${esc(w.zone)} · ${w.clicks} clicks · ${w.speed} px/s · ${w.keys} keys · ${w.pace} keys/s</p>`).join('')}
    </details>
    <p>Choose <strong>Send to site</strong> to share your moments, timestamps, ${timeline?'target timeline, ':''}interaction summaries and prompt with this page.${report.windows.some(w=>w.transcript||w.note)?' Only the text you choose to include is shared.':''}</p>
    <footer><button class="alt" id="discard">Discard</button><button class="alt" id="save">Download</button><button id="send">Send to site</button></footer>`)
  bindText(body,report,review,check)
  ui.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>check(report.windows[+b.dataset.edit]))
  $('#discard').onclick=clear
  $('#save').onclick=()=>download(report)
  $('#send').onclick=()=>{
    // Freeze the user's final selection once. Each attempt dispatches a
    // fresh copy, so a receiver cannot modify subsequent retries or files.
    delivery={
      id:crypto.getRandomValues(new Uint32Array(4)).join('-'),
      name:'okimochi-'+report.started+'.json',
      payload:JSON.stringify(shareReport(report),null,2)
    }
    send()
  }
}

function showDelivery(){
  shell(`<h3 id="delivery-status" role="status">${delivery.waiting?'Waiting for the site…':'Receipt unconfirmed'}</h3>
    <p>The site has not confirmed receipt. You can download the approved report before leaving this page. Retrying may send a duplicate.</p>
    <footer><button class="alt" id="discard">Discard</button><button class="alt" id="save">Download</button>
      <button id="retry" ${delivery.waiting?'disabled':''}>Retry</button></footer>`)
  $('#discard').onclick=clear
  $('#save').onclick=()=>saveFile(delivery.name,delivery.payload,'application/json')
  $('#retry').onclick=send
}

function acknowledge(id){
  if(delivery?.id!==id)return
  clearTimeout(delivery.timer)
  delivery=report=null
  if($('#launcher'))return minimize()
  shell('<p role="status">The site confirmed receipt. Thank you!</p><button id="done">Done</button>')
  $('#done').onclick=clear
}

function send(){
  if(!delivery||delivery.waiting)return
  const {id}=delivery
  delivery.waiting=true
  showDelivery()
  // Rate-limit manual retries without assuming that a timeout means failure.
  delivery.timer=setTimeout(()=>{
    if(delivery?.id!==id)return
    delivery.waiting=false
    if(!$('#launcher')){
      $('#delivery-status').textContent='Receipt unconfirmed'
      $('#retry').disabled=false
    }
  },2500)
  const event=new CustomEvent('okimochi:report',{detail:JSON.parse(delivery.payload)})
  // Metadata lives on the event so the report stays compatible with v2.
  Object.defineProperties(event,{
    deliveryId:{value:id},
    acknowledge:{value:()=>acknowledge(id)}
  })
  window.dispatchEvent(event)
}
minimize()
