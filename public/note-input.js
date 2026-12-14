import {clock} from './engine.js'
import {isolateEditor,remainingNote} from './notes.js'

// The editor belongs to Okimochi. It only reads its own text box, which
// sits outside the preview or inside the widget's excluded shadow tree.
export function bindNoteInput(container,session){
  const button=container.querySelector('#add-note')
  const {signal}=session.events
  let editor,confirmation
  function reset(){
    clearTimeout(confirmation)
    button.textContent='Add note'
    button.setAttribute('aria-expanded','false')
    button.removeAttribute('aria-controls')
    editor?.remove()
    editor=null
  }
  button.disabled=false
  signal.addEventListener('abort',()=>{
    reset()
    button.disabled=true
    button.removeAttribute('title')
  },{once:true})
  // Preserve the previous focus so the person can resume using the target.
  button.addEventListener('mousedown',e=>e.preventDefault(),{signal})
  button.addEventListener('click',()=>{
    if(editor)return editor.querySelector('textarea').focus()
    reset()
    const limit=remainingNote(session.record.windows)
    if(!limit)return
    const moment=session.beginNote()
    if(!moment)return
    const previous=container.getRootNode().activeElement||document.activeElement
    editor=document.createElement('div')
    editor.id='note-editor'
    editor.setAttribute('role','group')
    editor.setAttribute('aria-label','Add note')
    editor.innerHTML=`<label for="note-text">Note at ${clock(moment.at)}</label>
      <textarea id="note-text" rows="3" dir="auto" maxlength="${limit}" autocomplete="off" spellcheck="false"
        aria-describedby="note-hint" placeholder="What stood out?"></textarea>
      <small id="note-hint">Save to mark this moment. Stop discards drafts.</small>
      <div><button id="cancel-note" class="alt" type="button">Cancel</button>
        <button id="save-note" type="button" disabled>Save note</button></div>`
    container.append(editor)
    button.setAttribute('aria-expanded','true')
    button.setAttribute('aria-controls',editor.id)
    const area=editor.querySelector('textarea'), save=editor.querySelector('#save-note')
    const close=()=>{
      reset()
      const target=previous?.isConnected&&previous!==document.body?previous:button
      target.focus({preventScroll:true})
    }
    editor.querySelector('#cancel-note').onclick=close
    area.oninput=()=>save.disabled=!area.value.trim()||area.value.length>limit
    save.onclick=()=>{
      const text=area.value.trim()
      if(!text||text.length>limit)return
      moment.save(text)
      close()
      if(!remainingNote(session.record.windows)){
        button.disabled=true
        button.textContent='Notes full'
        button.title='The note limit for this session has been reached.'
        return
      }
      button.textContent='Note saved'
      confirmation=setTimeout(reset,900)
    }
    isolateEditor(editor)
    editor.onkeydown=e=>{
      if(e.isComposing||e.keyCode===229)return
      if(e.key==='Escape'){e.preventDefault();close()}
      else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();save.click()}
    }
    area.focus()
  },{signal})
}
