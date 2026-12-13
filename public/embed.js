// Self-host this module on the host page's origin. The only delivery path is
// a deliberate "Send to site" click after review.
import {Session} from './session.js'
import {interpret,finalize,reflection} from './engine.js'
import {icon} from './icons.js'
import {download} from './report.js'
import {esc,editor,momentText,timelineDetails} from './duality.js'
import {targetTypes} from './targets.js'
import {validId} from './protocol.js'

const host=document.createElement('aside')
host.setAttribute('data-okimochi-private','')
host.setAttribute('aria-label','Okimochi feedback')
document.body.append(host)
const ui=host.attachShadow({mode:'closed'})
const $=s=>ui.querySelector(s)
const logo=new URL('./logo.svg',import.meta.url)
ui.innerHTML=`<link href="${new URL('./duality.css',import.meta.url)}" rel="stylesheet"><style>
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
footer{flex-wrap:wrap;margin-top:14px}footer button{flex:1;padding:10px;font-size:13px}
#launcher{background:white;color:#30264f}
.alt{background:#f3f0fe;color:#573ace}
#start{width:100%}
h3{margin:15px 0 4px;font-size:16px;overflow-wrap:anywhere}
.moments{max-height:205px;overflow:auto;margin:12px 0}
#capture{border-radius:16px;background:white;padding:5px;max-width:calc(100vw - 36px)}
.controls{display:flex;align-items:center;gap:5px}
.active{display:flex;align-items:center;gap:6px;color:#514f64;font-size:12px;font-weight:600;margin:0 7px}
.active::before{content:"";width:7px;height:7px;border-radius:50%;background:#cb4757}
#capture button{font-size:12px;min-height:36px;padding:8px 10px;gap:5px;border-radius:10px}
#capture #mark{width:106px}
#capture #stop{background:#302d40}
#devices:not(:empty){color:#615c77;font-size:12px;padding:6px 9px}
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
let active, report, confirmation, disconnectContext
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
  body.innerHTML=`<button id="launcher"><img src="${logo}" width="25" alt="">${report?'Session ended':'Give feedback'}</button>`
  $('#launcher').onclick=()=>report?ended():settings()
}

function settings() {
  const choices=[['camera','Facial expression · camera'],['mic','Voice tone · microphone'],['mouse','Pointer areas, clicks and speed'],['keys','Keyboard pace · counts only']]
  if(target)choices.push(['context','Scene and object IDs and playback time from '+esc(target)])
  shell(`<p>Choose what to include. Leave everything off to mark moments by hand.</p>
    ${choices.map(([k,v])=>`<label><input type="checkbox" id="${k}">${v}</label>`).join('')}
    <p>Processing stays on this device. No recordings or typed text are saved. Switching tabs ends capture.</p>
    <p>After you stop, you can review the session or discard it. Sharing happens only when you choose Send to site.</p>
    <button id="start">Start feedback</button>`)
  $('#start').onclick=()=>start(Object.fromEntries(choices.map(([key])=>[key,$('#'+key).checked])))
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
      <button id="stop">${icon('stop',13)}Stop</button>
    </div>
  </div>`
  const devices=$('#devices')
  const unavailable=new Set()
  function status(key,value) {
    if(!['camera','mic'].includes(key))return
    if(['Access denied','Disconnected','Model unavailable','Device unavailable','Unavailable'].includes(value)){
      unavailable.add(key==='mic'?'Microphone':'Camera')
      devices.textContent=[...unavailable].join(' and ')+' unavailable'
    }
  }
  active=new Session({options,root:document,kind,name,playback,
    target:options.context?target:'',revision:options.context?revision:'',
    time:playback?()=>playback.currentTime:undefined,
    ignore:e=>e.composedPath().includes(host),status,onHide:stop,
    onReady:()=>{
      $('.active').textContent='Active'
      $('#mark').disabled=false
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

function stop() {
  if(!active)return
  clearTimeout(confirmation)
  report=active.stop()
  active=null
  disconnectContext?.()
  disconnectContext=undefined
  ended()
}

function clear() {report=null;minimize()}

function ended() {
  if(!report.windows.length) {
    shell('<p>Session ended. No moments were captured.</p><footer><button id="done" class="alt">Done</button><button id="reflect">Add feedback</button></footer>')
    $('#done').onclick=clear
    $('#reflect').onclick=()=>check(reflection(report))
    return
  }
  shell(`<h3>Session ended</h3>
    <p>Your session is on this device. You can review it before deciding whether to share.</p>
    <footer><button class="alt" id="discard">Discard</button><button id="review">Review</button></footer>`)
  $('#discard').onclick=clear
  $('#review').onclick=review
}

function check(w) {
  shell('<div id="check"></div>')
  editor($('#check'),w,'feeling',choice=>{
    interpret(w,choice)
    if(!report.windows.length)report.windows.push(w)
    finalize(report)
    review()
  },report.windows.length?review:ended)
}

function review() {
  const {result,timeline}=report
  const destination=target?[target,revision].filter(Boolean).map(esc).join(' · '):''
  shell(`<h3>${esc(report.name)}</h3>
    ${destination?`<p>Target <strong>${destination}</strong></p>`:''}
    ${report.timelineUnavailable?'<p>The target exceeded the event limit. Only participant observations are available.</p>':''}
    <p>Select any moment to add or change a feeling or relationship. A question mark means a suggestion that could be wrong.</p>
    <div class="moments">${report.windows.map((w,i)=>`<button class="review-row" data-edit="${i}"><span>${momentText(w)}</span>${icon('arrow',15)}</button>`).join('')}</div>
    ${timeline?timelineDetails(timeline):''}
    <details><summary>See the data and AI prompt</summary>
      <p>${esc(result.prompt)}</p>
      ${report.windows.map(w=>`<p>${esc(w.where)} · ${esc(w.evidence)}<br>${esc(w.zone)} · ${w.clicks} clicks · ${w.speed} px/s · ${w.keys} keys · ${w.pace} keys/s</p>`).join('')}
    </details>
    <p>Choose <strong>Send to site</strong> to share your moments, timestamps, ${timeline?'target timeline, ':''}interaction summaries and prompt with this page.</p>
    <footer><button class="alt" id="discard">Discard</button><button class="alt" id="save">Download</button><button id="send">Send to site</button></footer>`)
  ui.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>check(report.windows[+b.dataset.edit]))
  $('#discard').onclick=clear
  $('#save').onclick=()=>download(report)
  $('#send').onclick=()=>{
    const detail=structuredClone(report)
    report=null
    shell('<p>Feedback shared with this page. Thank you!</p><button id="done">Done</button>')
    $('#done').onclick=clear
    window.dispatchEvent(new CustomEvent('okimochi:report',{detail}))
  }
}
minimize()
