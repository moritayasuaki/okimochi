// Speech is independently opt-in in the studio and the embedded widget.
export const transcriptLanguages=Object.freeze({
  en:'English',ja:'日本語',es:'Español',fr:'Français',de:'Deutsch',
  it:'Italiano',pt:'Português',ko:'한국어',zh:'中文'
})

export function setupSpeech(toggle,anchor){
  const panel=document.createElement('div')
  panel.id='transcript-options'
  panel.innerHTML=`<label for="transcript-lang">Spoken language</label>
    <select id="transcript-lang" aria-describedby="transcript-note"></select>
    <small id="transcript-note">Your report saves text, including nearby voices. Audio is discarded. Sharing is optional.</small>`
  anchor.after(panel)
  const language=panel.querySelector('select')
  for(const [code,label] of Object.entries(transcriptLanguages))language.add(new Option(label,code))
  const locale=navigator.language.split('-')[0]
  language.value=Object.hasOwn(transcriptLanguages,locale)?locale:'en'
  toggle.setAttribute('aria-controls',panel.id)
  toggle.setAttribute('aria-describedby','transcript-note')
  const refresh=()=>{
    panel.hidden=language.disabled=!toggle.checked
  }
  toggle.addEventListener('change',refresh)
  const reset=()=>{
    toggle.checked=false
    refresh()
  }
  reset()
  return reset
}

export function transcriptStatus(value){
  if(value==='Access denied')return 'Transcript · microphone access denied'
  if(value==='Transcription unavailable'||value==='Transcript incomplete')return value
  return ''
}

export function transcriptNotice(report,requested){
  if(!requested)return ''
  if(report.transcriptIncomplete)return '<p role="status">Transcription was unavailable or interrupted. Some speech may be missing.</p>'
  if(!report.windows.some(w=>w.transcript))return '<p>No speech was transcribed.</p>'
  return '<p>Your transcript is private. Review the text before choosing whether to share it.</p>'
}
