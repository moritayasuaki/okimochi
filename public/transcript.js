import {transcriptLanguages} from './speech-options.js'

export const maxSegment=2000, maxTranscript=100000
const keys=['transcript','transcriptLang','transcriptStartMs','transcriptEndMs','transcriptEdited']

export function removeSpeech(w){
  for(const key of keys)delete w[key]
}
export function restoreSpeech(input,w){
  if(!keys.some(key=>Object.hasOwn(input,key)))return 0
  const {transcript,transcriptLang,transcriptStartMs:start,transcriptEndMs:end,transcriptEdited}=input
  if(typeof transcript!=='string'||!transcript.trim()||transcript.length>maxSegment||
    typeof transcriptLang!=='string'||!Object.hasOwn(transcriptLanguages,transcriptLang)||
    !Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(end)||end<start||
    !Number.isSafeInteger(w.startMs)||start>w.endMs||end<w.startMs||
    (transcriptEdited!==undefined&&typeof transcriptEdited!=='boolean'))throw Error('Invalid voice transcript')
  Object.assign(w,{transcript:transcript.trim(),transcriptLang,transcriptStartMs:start,transcriptEndMs:end})
  if(transcriptEdited)w.transcriptEdited=true
  return w.transcript.length
}
