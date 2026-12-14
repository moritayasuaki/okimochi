// Only the participant's written feedback belongs here. Keyboard activity
// counts are independent and never supply text to a note.
export const maxNote=2000, maxNotes=100000
export function remainingNote(windows,except){
  const used=windows.reduce((n,w)=>n+(w===except?0:w.note?.length||0),0)
  return Math.max(0,Math.min(maxNote,maxNotes-used))
}

// Keep editing events from bubbling to the target's usual shortcuts.
// A widget on the target page still shares its JavaScript environment.
export function isolateEditor(element){
  for(const type of ['keydown','keyup','keypress','beforeinput','input','change','compositionstart','compositionupdate','compositionend','paste','copy','cut']){
    element.addEventListener(type,event=>event.stopPropagation())
  }
}

// Sharing belongs to the checkboxes in the open review, never to saved
// or imported data. Speech and writing have independent permissions.
const controls=new WeakMap()
export function bindSharing(report,root,update){
  const notes=root.querySelector('[data-include-notes]')
  const speech=root.querySelector('[data-include-speech]')
  for(const el of [notes,speech]){
    if(!el)continue
    el.checked=false
    el.onchange=update
  }
  controls.set(report,{notes,speech})
}
function selected(el){
  return !!(el?.isConnected && !el.closest('dialog:not([open])') && el.checked && !el.disabled)
}
export const includeNotes=report=>selected(controls.get(report)?.notes)
export const includeSpeech=report=>selected(controls.get(report)?.speech)
