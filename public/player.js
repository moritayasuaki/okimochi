import {createFilm} from './drift.js'
import {clock} from './engine.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id)
const film=$('film'), video=$('video'), art=$('art'), stage=$('stage'), site=$('site')
const music=$('music'), story=$('story'), companion=$('companion')
const draw=createFilm(film)
const timed=()=>source.kind==='movie'||source.kind==='music'

// A fixed record sleeve keeps local audio playback independent of network artwork.
music.innerHTML=`<svg viewBox="0 0 360 360" aria-hidden="true">
  <defs>
    <linearGradient id="disc" x2="1" y2="1">
      <stop stop-color="#494660"/><stop offset=".49" stop-color="#1c1d34"/><stop offset="1" stop-color="#423957"/>
    </linearGradient>
    <linearGradient id="label" x2=".2" y2="1">
      <stop stop-color="#ffdab0"/><stop offset="1" stop-color="#e091a9"/>
    </linearGradient>
  </defs>
  <circle cx="180" cy="180" r="176" fill="url(#disc)" stroke="#ffffff30"/>
  <g fill="none" stroke="#f2dfff" opacity=".16">
    ${Array.from({length:24},(_,i)=>`<circle cx="180" cy="180" r="${76+i*4}"/>`).join('')}
  </g>
  <circle cx="180" cy="180" r="60" fill="url(#label)"/>
  <circle cx="180" cy="180" r="10" fill="#2a243e"/>
</svg>`
let source, objectURL, playing=false, t=0, previous=0, raf
export const current=()=>source
export const position=()=>!timed()?0:source.demo?t:video.currentTime
const duration=()=>!timed()?0:source.demo?45:Number.isFinite(video.duration)?video.duration:0

function progress() {
  $('position').textContent=clock(position())
  $('length').textContent=clock(duration())
  $('seek').max=duration()
  $('seek').value=position()
  $('seek').style.setProperty('--played',(100*position()/(duration()||1))+'%')
}

function frame(now) {
  if(!playing) return
  if (now-previous >= 1000/30) {
    t=Math.min(t+(now-previous)/1000,45)
    previous=now
    draw(t)
    progress()
    if(t>=45) return ended()
  }
  raf=requestAnimationFrame(frame)
}

function controls(active) {
  playing=active
  $('big-play').hidden=playing || !timed()
  $('play').innerHTML=icon(playing?'pause':'play',18)
  $('play').setAttribute('aria-label',playing?'Pause':'Play')
}

export function pause() {
  if(!video.paused) video.pause()
  cancelAnimationFrame(raf)
  controls(false)
}

export function play() {
  if(!timed()||playing) return
  if(source.demo) {
    if(t>=45)t=0
    controls(true)
    previous=performance.now()
    raf=requestAnimationFrame(frame)
  } else {
    const target=source
    video.play().catch(()=>{if(source===target)controls(false)})
  }
}

function ended() {
  pause()
  stage.dispatchEvent(new Event('okimochi-ended'))
}

function toggle(){ if(playing)pause();else play() }
$('play').onclick=$('big-play').onclick=toggle
$('content').onclick=()=>{if(timed())toggle()}
$('content').onkeydown=e=>{
  if(timed() && (e.code==='Space'||e.code==='Enter')){e.preventDefault();toggle()}
}
$('seek').oninput=e=>{
  if(source.demo) {t=Number(e.target.value);draw(t)}
  else video.currentTime=Number(e.target.value)
  progress()
}
$('volume').onclick=()=>{
  video.muted=!video.muted
  $('volume').innerHTML=icon(video.muted?'mute':'sound')
  $('volume').setAttribute('aria-label',video.muted?'Unmute':'Mute')
}
$('expand').onclick=async()=>{
  if (document.fullscreenElement) await document.exitFullscreen()
  else if(stage.requestFullscreen) await stage.requestFullscreen()
  else if(video.webkitEnterFullscreen && !video.hidden) video.webkitEnterFullscreen()
  else stage.classList.toggle('popped')
}
video.ontimeupdate=video.onloadedmetadata=()=>{if(timed()&&!source.demo) progress()}
video.onended=()=>{if(timed()&&!source.demo&&video.ended)ended()}
video.onpause=()=>{if(timed()&&!source.demo)controls(false)}
video.onplay=()=>{if(timed()&&!source.demo)controls(true)}

async function readStory(file,target) {
  story.textContent='Opening story…'
  try {
    const text=await file.text()
    if(source!==target)return
    story.textContent=text || 'This file is empty.'
    story.scrollTop=0
  } catch {
    if(source!==target)return
    story.textContent='Could not read this text file.'
    story.dispatchEvent(new Event('error'))
  }
}

export function select(kind='movie',file,revision='v1') {
  if (source) pause()
  if (objectURL) URL.revokeObjectURL(objectURL)
  video.removeAttribute('src')
  video.load()
  art.removeAttribute('src')
  objectURL=undefined
  const demo=!file && (kind==='movie'||kind==='web')
  const names={movie:'Evening Drift', web:'Trailfinder', other:'Companion'}
  const icons={movie:'film', art:'image', web:'web', music:'sound', story:'studio', other:'signal'}
  source={kind,demo,name:file?.name || names[kind],revision:kind==='web'?revision:null}
  $('sample').textContent=kind==='web'?'Sample · '+revision:'Sample'
  $('site').querySelector('h2').textContent='Find a trail under 4 km.'
  $('source-name').textContent=source.name
  $('source-icon').innerHTML=icon(icons[kind])
  $('sample').hidden=!demo
  film.hidden=!demo || kind!=='movie'
  site.hidden=kind!=='web'
  art.hidden=kind!=='art'
  story.hidden=kind!=='story'
  story.textContent=''
  music.hidden=kind!=='music'
  companion.hidden=kind!=='other'
  video.hidden=!file || kind!=='movie'
  $('volume').hidden=!file || !timed()
  for(const type of Object.keys(icons))stage.classList.toggle(type,kind===type)
  $('content').setAttribute('aria-label',timed()?'Preview. Press space to play or pause.':'Preview')
  $('content').tabIndex=kind==='story'?-1:0
  t=0
  if(demo)draw(0)
  controls(false)
  progress()
  if(kind==='story')return readStory(file,source)
  if (file) {
    objectURL=URL.createObjectURL(file)
    if(timed()) video.src=objectURL
    else art.src=objectURL
  } else if (kind==='web') {
    site.style.setProperty('--poster','url('+film.toDataURL('image/jpeg',.8)+')')
    $('trail').value=''
    trails()
  }
}

function trails() {
  const list=$('trails')
  list.replaceChildren()
  for (const [name,km] of [['Pine Ridge',5],['Lake Loop',3],['Sunset Pass',9]]) {
    if(!name.toLowerCase().includes($('trail').value.trim().toLowerCase()))continue
    const b=document.createElement('button')
    b.dataset.area=name+' trail'
    const distance=name+' · '+km+' km'
    if(source.revision==='v2'){
      b.textContent=distance
      b.setAttribute('aria-pressed','false')
      b.onclick=()=>{
        for(const item of list.children)item.setAttribute('aria-pressed',String(item===b))
      }
    }else{
      b.textContent=name
      b.onclick=()=>b.textContent=b.textContent===name?distance:name
    }
    list.append(b)
  }
  if(!list.childElementCount)list.textContent='No trails found. Try “Lake”.'
}
$('trail').oninput=trails
select()

// Keep the local media association in memory. Imported metadata, even a
// matching filename, must never select a participant's local file.
const loadedSources=new WeakMap()
export function bindReplay(report){
  if(timed()&&!source.demo&&report.capture==='local')loadedSources.set(report,source)
}
export function canReplay(report,w){
  if(!timed()||report.kind!==source.kind||!duration())return false
  if(source.demo ? report.capture!=='sample'||report.name!==source.name : loadedSources.get(report)!==source)return false
  const inRange=m=>Number.isSafeInteger(m.mediaMs)&&m.mediaMs>=0&&m.mediaMs<=Math.round(duration()*1000)
  return w?inRange(w):report.windows.some(inRange)
}

// Use a separate view and clock. The review stays open underneath and the
// original playhead, activity counters and permissions are left untouched.
export function replay(report,w){
  if(!w||!canReplay(report,w)||document.body.classList.contains('live')||$('moment-replay'))return
  pause()
  const mark=w.mediaMs/1000, from=Math.max(0,mark-3), until=Math.min(duration(),mark+3)
  const box=document.createElement('dialog')
  box.id='moment-replay'
  box.setAttribute('aria-labelledby','replay-title')
  box.innerHTML=`<h2 id="replay-title">Moment at ${clock(mark)}</h2>
    <p>${clock(from)} – ${clock(until)} · Capture is off</p>
    <div class="replay-content"></div>
    <progress aria-label="Clip position" max="${until-from}" value="0"></progress>
    <small id="replay-status" role="status"></small>
    <div class="actions">
      <button class="outline" id="replay-toggle">Pause</button>
      <button class="primary" id="replay-close">Back to review</button>
    </div>`
  document.body.append(box)
  const content=box.querySelector('.replay-content'), meter=box.querySelector('progress')
  const button=$('replay-toggle')
  const player=document.createElement(source.demo?'canvas':source.kind==='movie'?'video':'audio')
  content.append(player)
  const paint=source.demo?createFilm(player):null
  const events=new AbortController()
  let at=from, origin, running=false, frameId
  function halt(){
    running=false
    cancelAnimationFrame(frameId)
    if(!paint)player.pause()
    button.textContent=at>=until?'Play again':'Play'
  }
  function step(now){
    if(!running||!box.open)return
    at=Math.min(until,paint?from+Math.max(0,now-origin)/1000:player.currentTime)
    if(paint)paint(at)
    meter.value=at-from
    if(at>=until)return halt()
    frameId=requestAnimationFrame(step)
  }
  function trouble(){
    if(!box.open)return
    halt()
    $('replay-status').textContent='Unable to play the clip. Try Play again.'
  }
  function startClip(){
    if(at>=until)at=from
    $('replay-status').textContent=''
    button.textContent='Pause'
    running=true
    if(paint)origin=performance.now()-(at-from)*1000
    else{
      player.currentTime=at
      player.play().catch(()=>{if(running)trouble()})
    }
    frameId=requestAnimationFrame(step)
  }
  if(!paint){
    player.playsInline=true
    player.muted=video.muted
    player.volume=video.volume
    player.src=objectURL
    player.onended=()=>{at=until;meter.value=until-from;halt()}
    player.onerror=trouble
  }
  button.onclick=()=>running?halt():startClip()
  $('replay-close').onclick=()=>box.close()
  box.onclose=()=>{
    events.abort()
    halt()
    if(!paint){
      player.removeAttribute('src')
      player.load()
    }
    box.remove()
  }
  const {signal}=events
  document.addEventListener('visibilitychange',()=>{if(document.hidden)halt()},{signal})
  window.addEventListener('hashchange',()=>box.close(),{signal})
  window.addEventListener('pagehide',()=>box.close(),{signal})
  box.showModal()
  startClip()
}
