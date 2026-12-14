import {clock,interpret,finalize} from './engine.js'
import {esc} from './duality.js'
import {icon} from './icons.js'
import {isolateEditor,remainingNote} from './notes.js'
import {actionLabels} from './protocol.js'

const decisions={...actionLabels,unsure:'Unsure'}
const decision=w=>w.choice?.unsure?'unsure':w.choice?.action
const volunteered=w=>!!(w.marked||w.note||w.transcript)
const locationOf=w=>w.where||clock(w.at)
const eventName=e=>[
  e.scene&&'Scene '+e.scene,e.object&&'Object '+e.object,
  e.positionMs!==undefined&&'Playback '+clock(e.positionMs/1000)
].filter(Boolean).join(' · ')

function contextPicker(w){
  const events=w.candidates
  if(!events?.length)return ''
  const selected=w.choice?.contextAtMs
  const timing=events.length===1?'By timing · '+eventName(events[0]):'Several matches · Leave open'
  return `<label class="quick-context">
    <span>Link a scene or object <small>Optional</small></span>
    <select data-quick-context aria-label="Link a scene or object">
      <option value="">${esc(timing)}</option>
      ${events.map(e=>`<option value="${e.atMs}" ${selected===e.atMs?'selected':''}>${esc(eventName(e))} · ${e.atMs} ms</option>`).join('')}
      <option value="none" ${selected===null?'selected':''}>None of these</option>
    </select>
    <small>${esc([events[0].target,events[0].revision].filter(Boolean).join(' · '))} · Choose a match to confirm it.</small>
  </label>`
}

// The order is fixed for this visit. Editing a note cannot move the moment
// underneath the participant, and only explicit saves enter the task preview.
export function mountQuick(container,report,{commit,edit,finish,task,replay}){
  const first=report.windows.filter(volunteered)
  const queue=[...first,...report.windows.filter(w=>!volunteered(w))]
  const reviewed=new Set()
  let index=0,limit=first.length||queue.length
  const $=s=>container.querySelector(s)
  const button=(name,fn)=>{
    const el=$('[data-quick-'+name+']')
    if(el)el.onclick=fn
  }
  function render(nextRoot=container){
    container=nextRoot
    const moment=index<limit?queue[index]:null
    const footer=`<div class="quick-nav">
        <button type="button" data-quick-back ${!index?'disabled':''}>Back</button>
        <button type="button" data-quick-finish>Full review</button>
        ${task&&reviewed.size?`<button type="button" data-quick-task>Create AI task (${reviewed.size})</button>`:''}
      </div>`
    container.innerHTML=`<section class="quick-review">
      <div data-quick-content></div>${footer}
    </section>`
    if(moment)showMoment(moment)
    else summary()
    button('back',()=>{index--;render()})
    button('finish',()=>finish())
    button('task',()=>task(report.windows.filter(w=>reviewed.has(w))))
    const scroller=container.closest('main,dialog')
    if(scroller)scroller.scrollTop=0
    $('[data-quick-title]').focus({preventScroll:true})
  }

  function summary(){
    const more=queue.length-limit
    $('[data-quick-content]').innerHTML=`<div class="quick-summary">
      <h3 data-quick-title tabindex="-1">${reviewed.size?`${reviewed.size} moment${reviewed.size===1?'':'s'} reviewed`:'No changes yet'}</h3>
      <small>${task?'Nothing has been shared. Choose what to include when you preview the task.':'Choose what to share in Full review.'}</small>
      ${reviewed.size?`<ol>${queue.flatMap((w,i)=>reviewed.has(w)?[`<li><button type="button" data-quick-open="${i}">
        <span>${esc(locationOf(w))}${w.contextSource==='confirmed'?`<small>${esc(eventName(w.context))}</small>`:''}</span>
        <b>${decisions[decision(w)]||'Reviewed'}</b>${icon('arrow',15)}
      </button></li>`]:[]).join('')}</ol>`:''}
      ${more?`<button type="button" data-quick-more>Review ${more} other moment${more===1?'':'s'}</button>`:''}
    </div>`
    button('more',()=>{limit=queue.length;render()})
    for(const item of container.querySelectorAll('[data-quick-open]')){
      item.onclick=()=>{index=Number(item.dataset.quickOpen);render()}
    }
  }

  function showMoment(w){
    const cap=remainingNote(report.windows,w)
    const source=w.marked?'Marked moment':w.note?'Written note':w.transcript?'Voice transcript':'Activity'
    const observations=[w.rewinds&&'Playback moved back',w.clicks&&`${w.clicks} click${w.clicks===1?'':'s'}`,
      w.keys&&`${w.keys} key press${w.keys===1?'':'es'}`].filter(Boolean)
    $('[data-quick-content]').innerHTML=`<div class="quick-header">
        <span data-quick-title tabindex="-1">Moment ${index+1} of ${limit}</span>
        <progress value="${index+1}" max="${limit}" aria-label="Quick review progress"></progress>
      </div>
      <div class="quick-facts">
        <div><small>${source}</small><b>${esc(locationOf(w))}</b></div>
        ${replay&&Number.isFinite(w.mediaMs)?`<button type="button" data-quick-replay>${icon('play',13)}Replay</button>`:''}
        ${observations.length?`<small>${observations.join(' · ')}</small>`:''}
        ${w.transcript?`<blockquote dir="auto">${esc(w.transcript)}</blockquote>`:''}
      </div>
      ${contextPicker(w)}
      <label><span>Your note <small>Optional</small></span>
        <textarea data-quick-note rows="2" maxlength="${cap}" dir="auto" spellcheck="false" autocomplete="off"
          ${cap?'':'disabled'} placeholder="${cap?'What stood out?':'Note limit reached'}"></textarea>
      </label>
      <h3>What should happen here?</h3>
      <div class="quick-actions">${Object.entries(decisions).map(([id,label])=>`<button type="button"
        data-quick-action="${id}" aria-pressed="${decision(w)===id}">${label}</button>`).join('')}</div>
      <small>Choose to save and continue. Notes stay private unless you include them.</small>
      <div class="quick-options">
        ${edit?'<button type="button" data-quick-edit>Feelings &amp; relationships</button>':''}
        <button type="button" data-quick-undo hidden>Undo edits</button>
        <button type="button" data-quick-skip>${reviewed.has(w)?'Next':'Skip'}</button>
      </div>`
    const note=$('[data-quick-note]'), context=$('[data-quick-context]')
    note.value=w.note||''
    isolateEditor(note)
    const original=context?.value
    const dirty=()=>note.value!==(w.note||'')||context?.value!==original
    const update=()=>{
      const changed=dirty()
      $('[data-quick-skip]').textContent=changed?'Save & next':reviewed.has(w)?'Next':'Skip'
      $('[data-quick-undo]').hidden=!changed
      if(edit)$('[data-quick-edit]').textContent=changed?'Save & open details':'Feelings & relationships'
      for(const b of container.querySelectorAll('.quick-nav button')){
        b.disabled=changed||(!index&&b.hasAttribute('data-quick-back'))
      }
    }
    note.oninput=update
    if(context)context.onchange=update
    button('undo',()=>{note.value=w.note||'';if(context)context.value=original;update()})
    const save=action=>{
      if(action||dirty()){
        const choice={...w.choice}
        if(context){
          if(context.value==='')delete choice.contextAtMs
          else choice.contextAtMs=context.value==='none'?null:Number(context.value)
        }
        if(action){
          delete choice.action
          delete choice.unsure
          if(action==='unsure')choice.unsure=true
          else choice.action=action
        }
        if(note.value.trim())w.note=note.value.trim()
        else delete w.note
        interpret(w,choice)
        finalize(report)
        commit()
        reviewed.add(w)
      }
    }
    const advance=action=>{
      save(action)
      index++
      render()
    }
    for(const b of container.querySelectorAll('[data-quick-action]'))b.onclick=()=>advance(b.dataset.quickAction)
    button('skip',()=>advance())
    button('replay',()=>replay(w))
    button('edit',()=>{
      save()
      const changes=()=>JSON.stringify([w.choice,w.note])
      const before=changes()
      edit(w,nextRoot=>{
        if(changes()!==before)reviewed.add(w)
        render(nextRoot)
      })
    })
  }
  render()
}
