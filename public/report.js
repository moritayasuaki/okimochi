import {saveFile} from './download.js'
import {includeNotes,includeSpeech,maxNote,maxNotes} from './notes.js'
import {maxTranscript,removeSpeech,restoreSpeech} from './transcript.js'
import {targetTypes,targetIcons,captureTypes} from './targets.js'
import {clock,promptForReport,feelings,relations,interpret,finalize,legacyTaps,qualities,hasChoice,pairs} from './engine.js'
import {icon} from './icons.js'
import {actionLabels,linkTimeline,validTime} from './protocol.js'
import {esc,linkText,timelineDetails,textPanels} from './duality.js'

function desktopActivity(r){
  const rows=r.windows.filter(w=>w.macMouse||w.macKeys)
  if(!rows.length)return ''
  const mouse=rows.some(w=>w.macMouse),keys=rows.some(w=>w.macKeys)
  const rate=(flag,value)=>{
    const intervals=rows.filter(w=>w[flag])
    const ms=intervals.reduce((sum,w)=>sum+w.ms,0)
    return (intervals.reduce((sum,w)=>sum+w[value],0)*1000/Math.max(1,ms)).toFixed(1)
  }
  const position=w=>w.screen?`<span class="mac-position"><i style="--x:${w.xPct}%;--y:${w.yPct}%"></i>Display ${w.screen} · ${w.xPct}%, ${w.yPct}%</span>`:'—'
  return `<h3>Mac activity</h3>
    <small>These readings include other apps. ${mouse?'Positions are measured from the top left of each display at the end of each interval.':''}</small>
    <div class="mac-averages">
      ${mouse?`<span>Mean speed <b>${rate('macMouse','distance')} pt/s</b></span>`:''}
      ${keys?`<span>Key presses <b>${r.result.presses}</b></span><span>Mean pace <b>${rate('macKeys','keys')} keys/s</b></span>`:''}
    </div>
    <div class="table-wrap"><table class="mac-readings">
      <thead><tr><th>Time</th>${mouse?'<th>Position (X, Y)</th><th>pt/s</th>':''}${keys?'<th>Keys</th><th>keys/s</th>':''}</tr></thead>
      <tbody>${rows.map(w=>`<tr><td>${clock(w.at)}</td>
        ${mouse?`<td>${position(w)}</td><td>${w.macMouse?w.speed:'—'}</td>`:''}
        ${keys?`<td>${w.macKeys?w.keys:'—'}</td><td>${w.macKeys?w.pace:'—'}</td>`:''}</tr>`).join('')}</tbody>
    </table></div>`
}

function targetPanel(r){
  if(r.workspace?.imported)return r.timeline?timelineDetails(r.timeline):''
  const linked=r.windows.filter(w=>w.contextSource==='confirmed').length
  const matched=r.windows.filter(w=>w.candidates?.length).length
  return `<div class="target-panel">
    ${r.timeline?`<div>${timelineDetails(r.timeline)}
        <small>${matched} of ${r.windows.length} moments overlap · ${linked} confirmed</small></div>
        <button id="detach" class="outline">Detach</button>`:
      `<div><b>Link a target</b><small>${r.timelineUnavailable?'Target connection incomplete. Attach a timeline to restore links.':'Match moments with scene or object IDs.'}</small></div>
        <button class="outline" id="attach">Attach timeline</button>
        <input type="file" id="timeline-file" accept=".json,application/json" hidden>`}
    <small id="timeline-error" role="alert" hidden></small>
  </div>`
}

export function details(r) {
  const cells=r.zones.map(n=>`<div style="background:rgba(112,79,237,${.05+.45*n/Math.max(...r.zones,1)})">${n}</div>`).join('')
  const rows = r.windows.map(w=>`<tr><td>${esc(w.where)}</td><td>${pairs(w).map(p=>esc(p.emotion||'—')+(p.emotion&&p.source!=='reported'?'?':'')).join(' · ')}</td>
    <td>${esc(qualities[w.quality]||'—')}</td>
    <td>${esc(w.zone||'—')}</td><td>${w.clicks}</td><td>${w.speed}</td><td>${w.pace}</td></tr>`).join('')
  const mode=[targetTypes[r.kind],captureTypes[r.capture],clock(r.duration)].filter(Boolean).join(' · ')
  return `<small>${esc(mode)}</small>${targetPanel(r)}<div class="scope-bar"><div><b>AI task</b><small id="scope-count"></small></div>
      <button id="create-task" class="primary">Create AI task</button></div>
    <div id="record-pairs"></div>${textPanels(r)}
    ${r.zones.some(Boolean)?`<h3>Click map</h3><div class="heat">${cells}</div>`:''}
    ${r.capture==='companion'?desktopActivity(r):`<h3>Activity · ${clock(r.duration)}</h3>
    <div class="table-wrap"><table><thead><tr><th>Moment</th><th>Feeling</th><th>Quality</th><th>Area</th><th>Clicks</th><th>px/s</th><th>keys/s</th></tr></thead><tbody>${rows}</tbody></table></div>`}
    <h3>AI prompt</h3><p class="prompt" data-report-prompt>${esc(promptForReport(r))}</p>`
}

export function shareReport(r){
  const {workspace,...publicData}=r
  const exported=structuredClone(publicData)
  if(!includeNotes(r))for(const w of exported.windows)delete w.note
  if(!includeSpeech(r)){
    for(const w of exported.windows)removeSpeech(w)
    delete exported.transcriptIncomplete
  }
  exported.result.prompt=promptForReport(r)
  return exported
}

export function download(r) {
  saveFile('okimochi-'+r.started+'.json',JSON.stringify(shareReport(r),null,2),'application/json')
}

// Build the report again from allowed inputs. Imported conclusions, HTML,
// unrelated fields and legacy valence estimates do not enter the new model.
function readPair({feeling,relation},extra=false) {
  if(extra && !feelings.includes(feeling))throw Error('Missing additional feeling')
  if(feeling && feeling!=='none' && !feelings.includes(feeling))throw Error('Invalid feeling')
  if(relation && relation!=='none' && !relations.has(relation))throw Error('Invalid relationship')
  const pair={}
  if(feeling)pair.feeling=feeling
  if(relation)pair.relation=relation
  return pair
}

export function restore(r) {
  const int=n=>Number.isSafeInteger(n)&&n>=0
  const str=s=>typeof s==='string'&&s.length<=256
  if(!r||typeof r.kind!=='string'||!Object.hasOwn(targetTypes,r.kind)||!int(r.started)||!int(r.duration)||
    !str(r.name)||!Array.isArray(r.zones)||r.zones.length!==9||!r.zones.every(int)||
    !Array.isArray(r.windows)||!r.windows.length)throw Error('Invalid report')
  let transcriptLength=0, notesLength=0
  const windows=r.windows.map(w=>{
    const mac=r.capture==='companion' && r.version===2
    const rate=n=>mac?Number.isFinite(n)&&n>=0:int(n)
    if(!str(w.where)||!str(w.zone)||![w.at,w.clicks,w.keys].every(int)||!rate(w.speed)||!rate(w.pace))throw Error('Invalid moment')
    const legacy=r.version!==2
    const choice={}
    if(legacy&&[0,25,50,75,100].includes(w.tap))choice.feeling=legacyTaps[w.tap/25]
    if(!legacy){
      const raw=w.choice||{}
      Object.assign(choice,readPair(raw))
      if(raw.unsure===true && raw.action===undefined)choice.unsure=true
      if(raw.action!==undefined){
        if(typeof raw.action!=='string'||!Object.hasOwn(actionLabels,raw.action))throw Error('Invalid action')
        choice.action=raw.action
      }
      if(raw.contextAtMs!==undefined){
        if(!r.timeline || (raw.contextAtMs!==null&&!validTime(raw.contextAtMs)))throw Error('Invalid context')
        choice.contextAtMs=raw.contextAtMs
      }
      if(raw.quality){
        if(typeof raw.quality!=='string'||!Object.hasOwn(qualities,raw.quality))throw Error('Invalid quality')
        choice.quality=raw.quality
      }
      if(raw.additional!==undefined){
        if(!Array.isArray(raw.additional)||raw.additional.length>feelings.length)throw Error('Invalid feelings')
        choice.additional=raw.additional.map(pair=>readPair(pair,true))
        if(new Set(choice.additional.map(p=>p.feeling)).size!==choice.additional.length)throw Error('Duplicate feeling')
      }
    }
    const clean={kind:r.kind,marked:w.marked===true,at:w.at,where:w.where,zone:w.zone,keys:w.keys,clicks:w.clicks,choice,
      ms:int(w.ms)?w.ms:3000,distance:int(w.distance)?w.distance:w.speed*3,cluster:int(w.cluster)?w.cluster:0,
      returns:int(w.returns)?w.returns:0,rewinds:int(w.rewinds)?w.rewinds:0,dwell:w.dwell===3000?3000:0,
      expression:str(w.expression)?w.expression:'',tone:str(w.tone)?w.tone:''}
    if(!legacy && (w.startMs!==undefined||w.endMs!==undefined)){
      if(!int(w.startMs)||!int(w.endMs)||w.startMs>w.endMs)throw Error('Invalid observation time')
      Object.assign(clean,{startMs:w.startMs,endMs:w.endMs})
    }
    if(!legacy && w.mediaMs!==undefined){
      if(!int(w.mediaMs))throw Error('Invalid playback time')
      clean.mediaMs=w.mediaMs
    }
    if(!legacy){
      if(Object.hasOwn(w,'note')){
        if(typeof w.note!=='string'||!w.note.trim()||w.note.length>maxNote)throw Error('Invalid written note')
        clean.note=w.note.trim()
        notesLength+=clean.note.length
        if(notesLength>maxNotes)throw Error('Written notes exceed the report limit')
      }
      transcriptLength+=restoreSpeech(w,clean)
      if(transcriptLength>maxTranscript || clean.transcriptEndMs>r.endMs)throw Error('Invalid transcript length')
    }
    if(mac && (w.macMouse===true || w.macKeys===true)){
      if(!int(w.ms)||!w.ms||!int(w.distance))throw Error('Invalid Mac activity')
      if(w.macMouse===true){
        clean.macMouse=true
        if(w.screen!==undefined){
          if(!int(w.screen)||!w.screen||![w.xPct,w.yPct].every(n=>int(n)&&n<=100))throw Error('Invalid display position')
          Object.assign(clean,{screen:w.screen,xPct:w.xPct,yPct:w.yPct})
        }
      }
      if(w.macKeys===true)clean.macKeys=true
    }
    if(legacy){
      interpret(clean)
      clean.speed=w.speed
      clean.pace=w.pace
    }
    return clean
  })
  const capture=typeof r.capture==='string' && Object.hasOwn(captureTypes,r.capture)?r.capture:undefined
  const report={version:2,name:r.name,capture,kind:r.kind,started:r.started,duration:r.duration,zones:r.zones,windows}
  if(r.version===2){
    if(r.transcriptIncomplete===true)report.transcriptIncomplete=true
    if(r.timelineUnavailable===true)report.timelineUnavailable=true
    if(int(r.endMs))report.endMs=r.endMs
    if(r.timeline!==undefined)linkTimeline(report,r.timeline)
    for(const w of windows)interpret(w)
  }
  return finalize(report)
}

export function reportRow(r) {
  const w=r.windows.findLast(w=>hasChoice(w.choice))||r.windows.findLast(w=>w.emotion)||r.windows.at(-1)
  return `<button class="report-open"><span class="symbol">${icon(targetIcons[r.kind])}</span>
    <span><strong>${esc(r.name)}</strong><small>${r.workspace?.imported?'Imported · ':r.workspace?.correctionOf?'Correction · ':r.workspace?.trial?'Retest · ':''}${r.timeline?esc([r.timeline.target,r.timeline.revision].filter(Boolean).join(' / '))+' · ':''}${targetTypes[r.kind]} · ${new Date(r.started).toLocaleString()} · ${clock(r.duration)} · ${r.windows.length} ${r.windows.length===1?'moment':'moments'}</small></span>
    <b>${esc(linkText(w).join(' ↔ '))}${w.additional?.length?' +'+w.additional.length:''}${w.quality?'<small>'+qualities[w.quality]+'</small>':''}</b>${icon('arrow')}</button>`
}
