import {saveFile} from './download.js'
import {bindSharing,isolateEditor,remainingNote} from './notes.js'
import {maxSegment,maxTranscript,removeSpeech} from './transcript.js'
import {transcriptLanguages} from './speech-options.js'
import {promptForReport,catalog,relations,feelings,interpret,evaluate,hierarchy,layers,qualities,pairs,hasChoice} from './engine.js'
import {actionLabels,momentCopy} from './protocol.js'
import {face,icon} from './icons.js'

export function esc(s) {
  const el=document.createElement('span')
  el.textContent=String(s)
  return el.innerHTML
}
const glyphs={Angry:0,Frustrated:0,Disgusted:0,Confused:1,Uncomfortable:1,Disappointed:1,Neutral:2,
  Happy:3,Relieved:3,Calm:3,Delighted:4,Moved:4,Peaceful:5,Satisfied:5,Grateful:3,Joyful:4,
  Trust:5,Love:6,Compassion:5,Mercy:5,Bored:2}
export function expression(label) {
  if (Object.hasOwn(glyphs,label)) return face(glyphs[label])
  if (!label) return icon('camera',24)
  const sad=['Sad','Worried','Afraid','Tense','Anxious','Lonely'].includes(label)
  return `<svg class="face" width="38" height="38" viewBox="0 0 40 40" aria-hidden="true"><circle fill="${sad?'#91bfff':'#ffcb76'}" cx="20" cy="20" r="19"/>
    <path d="M14 16v2m12-2v2 ${sad?'M14 28q6-6 12 0M10 13l5-3m10 0 5 3':'M10 11q3-3 6-1m8 0q3-2 6 1'}" stroke="#292337" fill="none" stroke-width="2.5" stroke-linecap="round"/>
    ${sad?'':'<ellipse cx="20" cy="26" rx="3.5" ry="4" fill="#292337"/>'}</svg>`
}

// All surfaces use the same Risp entries, including the two-way suggestions.
const symbols = {protection:'shield',regulation:'balance',connection:'heart',exploration:'compass'}
export const layerName=id=>layers.get(id)?.title.split(' and ')[0]||'Open'
export function layerButtons(active='') {
  return hierarchy.map(({id})=>`<button class="layer-tab" data-layer="${id}" aria-pressed="${id===active}">
    ${icon(symbols[id],18)}${layerName(id)}</button>`).join('')
}

export function feelingMap(root,kind,initial,onPick,cancel,excluded=null) {
  function show(id,focus=false) {
    const group=layers.get(id)
    const entries=group.entries.filter(e=>!excluded?.includes(e.feeling))
    root.innerHTML=`<div class="feeling-map">
      <div class="layer-tabs">${layerButtons(id)}</div>
      <h3>${group.question}</h3>
      <p>${excluded?'Choose a feeling to review.':'Choose a feeling to save a moment.'} Each example shows a possible relationship and response.</p>
      <div class="map-list">${entries.map(e=>{
        const {feeling,tendency}=e
        const row=relations.get(evaluate({kind,feeling}).relation)
        return `<button data-feeling="${feeling}">
          ${expression(feeling)}<span><b>${feeling}</b>${row.summary}<small>May want to ${tendency}</small></span>${icon('arrow',15)}
        </button>`
      }).join('')||'<p>All feelings in this layer are already included.</p>'}</div>
      <div class="pair-actions"><button class="outline" data-back>Back</button></div>
    </div>`
    root.querySelectorAll('[data-layer]').forEach(b=>b.onclick=()=>show(b.dataset.layer,true))
    root.querySelectorAll('[data-feeling]').forEach(b=>b.onclick=()=>onPick(b.dataset.feeling))
    root.querySelector('[data-back]').onclick=cancel
    if(focus)root.querySelector('[aria-pressed=true]').focus({preventScroll:true})
    const scroller=root.closest('dialog,main')
    if(scroller)scroller.scrollTop=0
  }
  show(initial||hierarchy[0].id)
}

export function status(w,side) {
  const src=side==='feeling'?w?.source:w?.relationSource
  if(!src)return 'Choose'
  return ({reported:'Your choice',declined:'Left open',unknown:'Unclear',mixed:'Mixed cues'})[src]||'Possible'
}

function response(pair) {
  if(!pair?.layer)return ''
  return `<small class="tendency" data-tone="${pair.layer}">${icon(symbols[pair.layer],15)}<span><b>${layerName(pair.layer)}</b> · May want to ${esc(pair.tendency)}</span></small>`
}

const qualityText=w=>w.quality==='both'?'Pleasant and unpleasant':qualities[w.quality]||''

function groupedOptions(key,values,shown) {
  const remaining=new Set(values.filter(v=>!shown.includes(v)))
  const take=ids=>ids.filter(id=>remaining.delete(id)).map(id=>
    `<option value="${id}">${esc(key==='feeling'?id:relations.get(id).summary)}</option>`).join('')
  const groups=hierarchy.map(layer=>{
    const items=take(layer.entries.map(e=>e[key]))
    return items?`<optgroup label="${layer.title}">${items}</optgroup>`:''
  })
  return groups.join('')+take([...remaining])
}

const stamp=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
function targetLabel(e){
  return [e.scene && 'Scene '+e.scene,e.object && 'Object '+e.object,
    e.positionMs!==undefined && 'Playback '+stamp(e.positionMs)].filter(Boolean).join(' · ')
}
export function timelineDetails(t){
  return `<details class="target-timeline">
    <summary>${esc(t.target)}${t.revision?' · '+esc(t.revision):''} · ${t.events.length} ${t.events.length===1?'event':'events'}</summary>
    <small>${t.clock==='media'?'Playback':'Session'} time · Timing alone cannot tell us what prompted a feeling.</small>
    <div>${t.events.map(e=>`<div><time>${stamp(e.atMs)}</time><span>${e.clear?'Link cleared':esc(targetLabel(e))}</span></div>`).join('')}</div>
  </details>`
}
function targetEditor(w,choice){
  if(!w.candidates?.length)return ''
  const many=w.candidates.length>1
  return `<div class="choose target-choice">
    <div class="choose-heading"><b>What was this about?</b></div>
    <small>${esc(w.candidates[0].target)} · ${many?'Several events overlapped. Choose one if it fits.':'Matched by time. Choose the event to confirm the link.'}</small>
    <div class="more-answers"><select aria-label="Link to target event" data-context>
      <option value="">${many?'Leave undecided':'By timing · '+esc(targetLabel(w.candidates[0]))}</option>
      ${w.candidates.map(e=>`<option value="${e.atMs}" ${choice.contextAtMs===e.atMs?'selected':''}>${stamp(e.atMs)} · ${esc(targetLabel(e))}</option>`).join('')}
      <option value="none" ${choice.contextAtMs===null?'selected':''}>None of these</option>
    </select></div>
  </div>`
}

// Keep all edits local until Save. Only explicit feelings create extra pairs.
export function editor(container, moment, first, save, cancel, initial=0, windows=[]) {
  let note=moment.note||''
  const limit=remainingNote(windows,moment)
  const choice=structuredClone(moment.choice||{})
  const extras=choice.additional||[]
  let index=initial
  function render() {
    if(extras.length)choice.additional=extras
    else delete choice.additional
    const draft=momentCopy(moment)
    interpret(draft,choice)
    const all=pairs(draft)
    const active=all[index], picked=index?extras[index-1]:choice
    const order=first==='relation'?['relation','feeling']:['feeling','relation']
    const relationOptions=catalog.filter(row=>row.feelings.includes(active.emotion)).map(row=>row.id)
    const feelingOptions=relations.get(active.relation)?.feelings || []
    const used=all.map(p=>p.emotion)
    function side(key) {
      const inner=key==='feeling'
      const current=inner?active.emotion:active.relation
      const recommended=inner?feelingOptions:relationOptions
      const values=inner?feelings.filter(f=>f===current||!used.includes(f)):catalog.map(r=>r.id)
      const defaults=inner?['Frustrated','Happy','Curious','Confused','Surprised']:['blocked','connection','unexpected']
      const shown=[...new Set([current,...(recommended.length?recommended:defaults)].filter(s=>values.includes(s)))]
      const text=s=>inner?s:relations.get(s).summary
      return `<div class="choose ${key}">
        <div class="choose-heading"><b>${inner?'How do you feel?':'How does this relate to you?'}</b><small>${status(active,key)}</small></div>
        <div class="answers">${shown.map(s=>`<button data-pick="${key}" value="${s}" aria-pressed="${s===picked[key]}" class="${current===s?'suggested':''}">
          ${inner?expression(s):''}<span>${esc(text(s))}</span>${s===picked[key]?icon('check',17):''}</button>`).join('')}</div>
        <div class="more-answers"><select aria-label="More ${key} choices" data-more="${key}">
          <option value="">${inner?'More feelings…':'Other relationships…'}</option>
          ${groupedOptions(key,values,shown)}
        </select>${inner&&index?'<button data-remove>Remove feeling</button>':
          `<button data-pick="${key}" value="none" aria-pressed="${picked[key]==='none'}">Leave open</button>`}</div>
        ${inner?response(active):''}
      </div>`
    }
    const selectors=extras.length?all.map((pair,i)=>`<button data-pair="${i}" aria-pressed="${i===index}">${esc(pair.emotion||'First feeling')}${pair.emotion&&pair.source!=='reported'?'?':''}</button>`).join(''):''
    const duplicate=extras.some(p=>p.feeling===draft.emotion)
    container.innerHTML=`<div class="check-pair">
      <small>${esc(moment.where)}${moment.evidence?' · '+esc(moment.evidence):''}</small>
      ${spoken(moment)}
      <div class="note-editor">
        <div class="choose-heading"><label for="moment-note">Your note</label>
          <button type="button" data-clear-note>Clear</button>
        </div>
        <textarea id="moment-note" data-note spellcheck="false" rows="2" dir="auto" autocomplete="off"
          maxlength="${limit}" placeholder="What stood out to you?" aria-describedby="note-hint"></textarea>
        <small id="note-hint">${limit?'Optional. You choose whether to share your notes.':'Note limit reached. Shorten another note to write more.'}</small>
      </div>
      ${targetEditor(draft,choice)}
      <p>Choose either side to see suggestions. You can keep any combination.</p>
      <div class="pair-tabs">${selectors}
        <button data-browse>${icon('layers',16)}Browse layers</button>
        ${draft.emotion?'<button data-add>+ Add a feeling</button>':''}
      </div>
      ${order.map(side).join('')}
      <div class="choose quality">
        <div class="choose-heading"><b>How did this moment feel?</b><small>Optional</small></div>
        <div class="answers">${Object.entries(qualities).map(([id,label])=>`<button data-quality="${id}" aria-pressed="${choice.quality===id}">${label}</button>`).join('')}</div>
      </div>
      <div class="choose">
        <div class="choose-heading"><b>${draft.contextSource==='confirmed'?'For the selected part':'For this moment'}</b><small>Optional</small></div>
        <div class="answers"><button data-unsure aria-pressed="${!!choice.unsure}">Unsure</button>${Object.entries(actionLabels).map(([key,label])=>`<button data-action="${key}" aria-pressed="${choice.action===key}">${label}</button>`).join('')}</div>
      </div>
      ${duplicate?'<p role="alert">This feeling is already included. Choose another or leave the first one open.</p>':''}
      <div class="pair-actions"><button class="outline" data-cancel>Cancel</button><button class="primary" data-apply>Save moment</button></div>
    </div>`
    function set(key,value) {
      if(!value)return
      if(picked[key]===value && !(index&&key==='feeling'))delete picked[key]
      else picked[key]=value
      render()
      container.querySelector('[data-pick="'+key+'"][value="'+value+'"]')?.focus({preventScroll:true})
    }
    container.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>set(b.dataset.pick,b.value))
    container.querySelectorAll('[data-more]').forEach(el=>el.onchange=()=>set(el.dataset.more,el.value))
    container.querySelectorAll('[data-pair]').forEach(b=>b.onclick=()=>{index=Number(b.dataset.pair);render()})
    container.querySelectorAll('[data-quality]').forEach(b=>b.onclick=()=>{
      const q=b.dataset.quality
      if(choice.quality===q)delete choice.quality
      else choice.quality=q
      render()
      container.querySelector('[data-quality="'+q+'"]').focus({preventScroll:true})
    })
    const targetSelect=container.querySelector('[data-context]')
    if(targetSelect)targetSelect.onchange=()=>{
      if(!targetSelect.value)delete choice.contextAtMs
      else choice.contextAtMs=targetSelect.value==='none'?null:Number(targetSelect.value)
      render()
      container.querySelector('[data-context]').focus({preventScroll:true})
    }
    container.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{
      const action=b.dataset.action
      delete choice.unsure
      if(choice.action===action)delete choice.action
      else choice.action=action
      render()
      container.querySelector('[data-action="'+action+'"]').focus({preventScroll:true})
    })
    container.querySelector('[data-unsure]').onclick=()=>{
      delete choice.action
      if(choice.unsure)delete choice.unsure
      else choice.unsure=true
      render()
      container.querySelector('[data-unsure]').focus({preventScroll:true})
    }
    const remove=container.querySelector('[data-remove]')
    if(remove)remove.onclick=()=>{extras.splice(index-1,1);index=0;render()}
    container.querySelector('[data-browse]').onclick=()=>feelingMap(container,moment.kind,active.layer,
      feeling=>{picked.feeling=feeling;render()},render,used.filter((_,i)=>i!==index))
    const add=container.querySelector('[data-add]')
    if(add)add.onclick=()=>feelingMap(container,moment.kind,'',
      feeling=>{index=extras.push({feeling});render()},render,used)
    container.querySelector('[data-cancel]').onclick=cancel
    const apply=container.querySelector('[data-apply]')
    const area=container.querySelector('[data-note]')
    const clear=container.querySelector('[data-clear-note]')
    isolateEditor(area)
    area.value=note
    area.disabled=!limit
    area.oninput=()=>{
      note=area.value
      clear.hidden=!note
      apply.disabled=duplicate || note.length>limit ||
        (!hasChoice(choice)&&!moment.evidence&&!moment.note&&!note.trim())
    }
    clear.onclick=()=>{
      area.value=''
      area.oninput()
      area.focus()
    }
    area.oninput()
    apply.onclick=()=>{
      if(note.trim())moment.note=note.trim()
      else delete moment.note
      save(choice)
    }
  }
  render()
}

export function linkText(w,by='emotion') {
  const a=w.emotion ? w.emotion+(w.source==='reported'?'':'?') : (w.source==='mixed'?'Mixed cues':'Feeling unclear')
  const b=w.relation ? relations.get(w.relation).title+(w.relationSource==='reported'?'':'?') : 'Relationship open'
  return by==='relation'?[b,a]:[a,b]
}

function targetName(w){
  const c=w.context || (w.contextSource==='ambiguous'?w.candidates[0]:null)
  return c?[c.target,c.revision].filter(Boolean).join(' / '):''
}

export function momentText(w,by='emotion',showTarget=false) {
  const link=w.context?[(w.contextSource==='confirmed'?'Confirmed':'By timing'),targetLabel(w.context)].join(' · '):
    w.contextSource==='ambiguous'?'Several events · Choose a link':w.contextSource==='declined'?'Unlinked':''
  const note=[showTarget&&targetName(w),w.choice?.unsure?'Unsure':'',w.action?actionLabels[w.action]+(w.contextSource==='confirmed'?'':' moment'):'',link].filter(Boolean).join(' · ')
  return (note?`<small class="target-link" data-intent="${w.action||''}">${esc(note)}</small>`:'')+
    written(w)+spoken(w)+pairs(w).map(pair=>`<b>${esc(linkText(pair,by).join(' ↔ '))}</b>${response(pair)}`).join('')+
    `<small>${esc([w.where,qualityText(w),w.evidence].filter(Boolean).join(' · '))}</small>`
}

export function explore(root,windows,onEdit,{state={},onScope,replay,locked}={}) {
  let by=state.by||root.dataset.by||'emotion'
  let value=state.value||root.dataset.value||''
  let markedOnly=state.markedOnly||false,limit=state.limit||150
  const picked=state.picked??=new Set()
  const order=new Map(windows.map((w,i)=>[w,i]))
  const marked=windows.filter(w=>w.marked)
  const multiple=new Set(windows.map(targetName).filter(Boolean)).size>1
  const redraw=()=>{
    const rows=[...(markedOnly?marked:windows)].reverse()
    const grouped=new Map()
    for(const w of rows){
      // Keep identical scene IDs in different builds distinct when combining reports.
      const prefix=multiple?targetName(w)+' / ':''
      const keys=['scene','object'].includes(by)?[w.context?.[by] && 'id-'+prefix+w.context[by]]:
        ['quality','action'].includes(by)?[by==='action'&&w.choice?.unsure?'unsure':w[by]]:pairs(w).map(pair=>pair[by])
      for(const id of new Set(keys.map(k=>k||'unknown'))){
        if(!grouped.has(id))grouped.set(id,[])
        grouped.get(id).push(w)
      }
    }
    // An edit can remove the last matching row. Never widen an empty
    // selection silently when preparing a prompt or a task.
    if(value&&!grouped.has(value))grouped.set(value,[])
    root.dataset.by=by
    root.dataset.value=value
    const selected=value?grouped.get(value):rows
    Object.assign(state,{by,value,markedOnly,limit})
    const notify=()=>{
      if(!onScope)return
      const scope=selected.filter(w=>picked.has(w))
      const subset=picked.size?scope:selected
      onScope(subset.length===windows.length?windows:[...subset].reverse(),scope.length)
    }
    const reset=()=>{picked.clear();state.scroll=0;redraw()}
    function label(id){
      if(id==='unknown')return by==='quality'?'Unspecified':'Unassigned'
      if(by==='action')return id==='unsure'?'Unsure':actionLabels[id]
      if(by==='scene'||by==='object')return id.slice(3)
      if(by==='layer')return layers.get(id).title
      if(by==='quality')return qualities[id]
      return by==='emotion'?id:relations.get(id).title
    }
    const views={emotion:'By feeling',relation:'By relationship',layer:'By layer',quality:'By quality'}
    if(windows.some(w=>w.context?.scene||w.candidates?.some(e=>e.scene)))views.scene='By scene'
    if(windows.some(w=>w.context?.object||w.candidates?.some(e=>e.object)))views.object='By object'
    views.action='By action'
    root.innerHTML=`<div class="lens"><div class="switcher">
      ${Object.entries(views).map(([id,text])=>`<button data-view="${id}" aria-pressed="${by===id}">${text}</button>`).join('')}
    </div>
    <select aria-label="Filter moments"><option value="">All moments</option>
      ${[...grouped].map(([id,group])=>`<option value="${id}" ${id===value?'selected':''}>${esc(label(id))} (${group.length})</option>`).join('')}
    </select></div>
    ${marked.length?`<button class="outline marks" data-marks aria-pressed="${markedOnly}">${icon('bookmark',15)}Marked only (${marked.length})</button>`:''}
    <div class="links">${selected.slice(0,limit).map((w,i)=>
      `<div class="pick-moment">
        ${onScope?`<input type="checkbox" data-pick-moment="${i}" aria-label="Select moment ${order.get(w)+1} for AI task" ${picked.has(w)?'checked':''}>`:''}
        <button class="moment" data-index="${i}">${expression(w.emotion)}<span>${momentText(w,by,multiple)}</span>${icon('arrow',15)}</button>
        ${replay&&w.mediaMs!=null?`<button class="replay" data-replay="${order.get(w)}" aria-label="Replay at ${stamp(w.mediaMs)}">${icon('play',16)}</button>`:''}
      </div>`
    ).join('')}${selected.length>limit?'<button data-earlier class="outline">Show earlier moments</button>':''}</div><small>? means a possible interpretation. ${locked?'Open a moment to add a separate developer hypothesis.':'Open a moment to review it.'} ${onScope?'Check individual moments to narrow the AI task.':''}</small>`
    const links=root.querySelector('.links')
    links.scrollTop=state.scroll||0
    links.onscroll=()=>{if(links.isConnected)state.scroll=links.scrollTop}
    root.querySelectorAll('[data-pick-moment]').forEach(box=>box.onchange=()=>{
      const w=selected[Number(box.dataset.pickMoment)]
      if(box.checked)picked.add(w)
      else picked.delete(w)
      notify()
    })
    root.querySelectorAll('[data-replay]').forEach(b=>b.onclick=()=>replay(windows[Number(b.dataset.replay)]))
    notify()
    if(!selected.length)links.textContent='No moments match. Choose All moments to reset this filter.'
    if(picked.size&&!selected.some(w=>picked.has(w))){
      const clear=document.createElement('button')
      clear.className='outline'
      clear.textContent='Clear unavailable selection'
      clear.onclick=reset
      links.prepend(clear)
    }
    const filter=root.querySelector('[data-marks]')
    if(filter)filter.onclick=()=>{markedOnly=!markedOnly;value='';limit=150;reset()}
    const earlier=root.querySelector('[data-earlier]')
    if(earlier)earlier.onclick=()=>{
      const scroll=root.querySelector('.links').scrollTop
      limit+=150
      redraw()
      root.querySelector('.links').scrollTop=scroll
    }
    root.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{by=b.dataset.view;value='';reset()})
    root.querySelector('select').onchange=e=>{value=e.target.value;reset()}
    root.querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>{
      const w=selected[+b.dataset.index]
      const index=value&&['emotion','relation','layer'].includes(by)?pairs(w).findIndex(pair=>(pair[by]||'unknown')===value):0
      onEdit(w,by==='relation'?'relation':'feeling',index)
    })
  }
  redraw()
}

function spoken(w){
  if(!w.transcript)return ''
  const line=w.transcript.length>150?w.transcript.slice(0,150)+'…':w.transcript
  return `<small class="spoken" dir="auto">“${esc(line)}”</small>`
}

function written(w){
  if(!w.note)return ''
  const text=w.note.length>150?w.note.slice(0,150)+'…':w.note
  return `<small class="written" dir="auto">${esc(text)}</small>`
}

export function textPanels(report){
  const rows=report.windows.flatMap((w,i)=>w.note?[`<li>
    <div class="speech-time"><time>${stamp(w.endMs??w.at*1000)}</time>
      <button type="button" data-edit-note="${i}">Edit note</button></div>
    <p dir="auto">${esc(w.note)}</p>
  </li>`]:[])
  const notes=rows.length?`<section class="text-panel written-notes">
    <div class="speech-head"><h3>Written notes</h3>
      <button type="button" data-download-notes>Download text</button></div>
    <ol>${rows.join('')}</ol>
    <label class="speech-consent"><input type="checkbox" data-include-notes autocomplete="off">Include notes in the AI prompt and shared report</label>
  </section>`:''
  return notes+transcriptPanel(report)
}

function transcriptPanel(report){
  const rows=report.windows.flatMap((w,i)=>w.transcript?[`<li data-line="${i}">
    <div class="speech-time"><time>${stamp(w.transcriptStartMs)}</time>
      <span>${esc(transcriptLanguages[w.transcriptLang])}${w.transcriptEdited?' · Edited':''}</span>
      <button type="button" data-edit-speech>Edit</button></div>
    <p dir="auto">${esc(w.transcript)}</p>
  </li>`]:[])
  if(!rows.length)return report.transcriptIncomplete?'<small>Voice transcription was incomplete.</small>':''
  return `<section class="text-panel voice-notes">
    <div class="speech-head">
      <h3>Voice transcript</h3>
      <div><button type="button" data-download-speech>Download text</button>
        <button type="button" data-erase-speech>Remove all</button></div>
    </div>
    <small>${report.transcriptIncomplete?'Part of this session could not be transcribed. ':''}Check the words and remove any private speech before sharing.</small>
    <ol>${rows.join('')}</ol>
    <label class="speech-consent"><input type="checkbox" data-include-speech autocomplete="off">Include transcript in the AI prompt and shared report</label>
  </section>`
}

export function bindText(root,report,redraw,edit,buildPrompt=promptForReport){
  const update=()=>{
    const prompt=root.querySelector('[data-report-prompt]')
    if(prompt)prompt.textContent=buildPrompt(report)
  }
  bindSharing(report,root,update)
  update()
  if(report.workspace?.imported){
    root.querySelectorAll('[data-edit-note],[data-edit-speech],[data-erase-speech]').forEach(b=>b.remove())
  }
  root.querySelectorAll('[data-edit-note]').forEach(b=>b.onclick=()=>edit(report.windows[Number(b.dataset.editNote)]))
  const download=root.querySelector('[data-download-notes]')
  if(download)download.onclick=()=>{
    const lines=report.windows.filter(w=>w.note).map(w=>`[${stamp(w.endMs??w.at*1000)}] ${w.note}`)
    saveFile('okimochi-notes-'+report.started+'.txt',lines.join('\n')+'\n','text/plain;charset=utf-8')
  }
  const panel=root.querySelector('.voice-notes')
  if(!panel)return
  const include=panel.querySelector('[data-include-speech]')
  const lock=()=>{
    include.checked=false
    include.disabled=true
    panel.querySelectorAll('button').forEach(b=>b.disabled=true)
    update()
  }
  panel.querySelector('[data-download-speech]').onclick=()=>{
    const lines=report.windows.filter(w=>w.transcript).map(w=>
      `[${stamp(w.transcriptStartMs)} – ${stamp(w.transcriptEndMs)}] ${w.transcript}`)
    saveFile('okimochi-transcript-'+report.started+'.txt',lines.join('\n')+'\n','text/plain;charset=utf-8')
  }
  if(report.workspace?.imported)return
  panel.querySelector('[data-erase-speech]').onclick=()=>{
    lock()
    panel.innerHTML=`<h3>Remove all spoken words?</h3>
      <small>Your other feedback and timing will stay in this report.</small>
      <div class="speech-actions"><button data-back>Cancel</button><button data-delete>Remove transcript</button></div>`
    panel.querySelector('[data-back]').onclick=redraw
    panel.querySelector('[data-delete]').onclick=()=>{
      for(const w of report.windows)removeSpeech(w)
      delete report.transcriptIncomplete
      redraw()
    }
  }
  panel.querySelectorAll('[data-line]').forEach(row=>{
    const w=report.windows[Number(row.dataset.line)]
    row.querySelector('[data-edit-speech]').onclick=()=>{
      lock()
      const used=report.windows.reduce((sum,item)=>sum+(item===w?0:item.transcript?.length||0),0)
      row.innerHTML=`<textarea rows="3" aria-label="Edit transcript" dir="auto" spellcheck="false" autocomplete="off" maxlength="${Math.min(maxSegment,maxTranscript-used)}"></textarea>
        <div class="speech-actions"><button data-remove-line>Remove</button><button data-back>Cancel</button><button data-save-line>Save</button></div>`
      const area=row.querySelector('textarea')
      isolateEditor(area)
      area.value=w.transcript
      area.focus()
      row.querySelector('[data-back]').onclick=redraw
      row.querySelector('[data-remove-line]').onclick=()=>{removeSpeech(w);redraw()}
      row.querySelector('[data-save-line]').onclick=()=>{
        const text=area.value.trim()
        if(!text)removeSpeech(w)
        else if(w.transcript!==text){
          w.transcript=text
          w.transcriptEdited=true
        }
        redraw()
      }
    }
  })
}
