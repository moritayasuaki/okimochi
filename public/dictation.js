import {maxSegment,maxTranscript} from './transcript.js'

// A 16 kHz mono microphone feeds a short rolling buffer. Keep the leading
// 200 ms so that the quiet beginning of a word can reach the recognizer.
const perMs=16, lead=200*perMs, pause=600*perMs, minimum=160*perMs
const chunk=12000*perMs, maxQueue=3
const clipped=(s,n)=>s.slice(0,n).replace(/[\uD800-\uDBFF]$/,'')

export class Dictation {
  constructor(lang='en',status=()=>{}){
    this.lang=lang
    this.status=status
    this.buffer=new Float32Array(chunk)
    this.length=this.active=this.id=this.characters=0
    this.queue=[]
    this.lines=[]
  }

  start(){
    return new Promise(resolve=>{
      this.initialized=resolve
      try {
        this.worker=new Worker(new URL('./transcribe.js',import.meta.url),{type:'module'})
        this.worker.onerror=this.worker.onmessageerror=()=>this.fail()
        this.worker.onmessage=({data})=>this.receive(data)
        this.timer=setTimeout(()=>this.fail(),90000)
        this.worker.postMessage({type:'init',lang:this.lang})
      }catch{this.fail()}
    })
  }
  receive(data){
    if(this.closed)return
    if(data?.type==='ready'&&!this.ready){
      clearTimeout(this.timer)
      this.ready=true
      this.status('Ready')
      this.initialized()
      return
    }
    if(data?.type!=='result'||typeof data.text!=='string')return this.fail()
    if(!this.busy||data.id!==this.busy.id)return
    clearTimeout(this.timer)
    const {startMs,endMs}=this.busy
    this.busy=null
    const original=data.text.trim()
    const text=clipped(original,Math.min(maxSegment,maxTranscript-this.characters))
    if(text.length!==original.length)this.incomplete()
    if(text){
      this.lines.push({startMs,endMs,text})
      this.characters+=text.length
    }
    this.send()
  }

  // Estimate a speech interval from energy on short frames. Times come
  // from capture, never from the (potentially much later) worker response.
  add(samples,startMs=0){
    if(!this.ready||this.closed||this.stopping)return
    for(let i=0;i<samples.length&&!this.closed;){
      const count=Math.min(320,samples.length-i,chunk-this.length)
      const part=samples.subarray(i,i+count)
      const time=startMs+i/perMs
      let energy=0
      for(const x of part)energy+=x*x
      if(energy/count>.005**2){
        if(!this.active)this.startMs=Math.round(time)
        this.active+=count
        this.endMs=Math.round(time+count/perMs)
        this.last=this.length+count
      }
      this.buffer.set(part,this.length)
      this.length+=count
      i+=count
      if(!this.active&&this.length>lead){
        this.buffer.copyWithin(0,this.length-lead,this.length)
        this.length=lead
      }
      if(this.length===chunk || (this.active&&this.length-this.last>=pause))this.flush()
    }
  }
  flush(){
    if(this.active>=minimum){
      if(this.queue.length>=maxQueue || this.characters>=maxTranscript){
        // A slow device must never accumulate an unbounded audio backlog.
        this.incomplete()
      }else{
        this.queue.push({id:++this.id,startMs:this.startMs,endMs:this.endMs,
          samples:this.buffer.slice(0,this.length)})
      }
    }
    this.buffer.fill(0,0,this.length)
    this.length=this.active=0
    this.send()
  }
  send(){
    if(this.busy||this.closed)return
    const next=this.queue.shift()
    if(!next){
      if(this.stopping)this.close()
      return
    }
    const {samples,...range}=next
    this.busy=range
    this.timer=setTimeout(()=>this.fail(),30000)
    try{
      this.worker.postMessage({type:'transcribe',id:range.id,samples},[samples.buffer])
    }catch{this.fail()}
  }
  incomplete(){
    if(this.partial)return
    this.partial=true
    this.status(this.ready?'Transcript incomplete':'Transcription unavailable')
  }
  fail(){
    if(this.closed)return
    this.close()
    this.incomplete()
  }
  close(){
    this.closed=true
    clearTimeout(this.timer)
    clearTimeout(this.deadline)
    this.worker?.terminate()
    this.worker=null
    this.buffer=null
    this.queue.length=0
    this.initialized?.()
    this.drained?.()
  }
  stop(){
    if(this.stopping)return this.stopping
    if(this.closed||!this.ready){
      this.close()
      return Promise.resolve()
    }
    this.stopping=new Promise(resolve=>{this.drained=resolve})
    this.deadline=setTimeout(()=>this.fail(),20000)
    this.flush()
    this.buffer=null
    return this.stopping
  }

  // Resolve after stop so a speech-only moment can retain its original
  // media and target context. Each phrase belongs to one midpoint window.
  attach(record){
    const windows=record.windows
    const end=record.endMs??windows.at(-1)?.endMs??0
    let i=0, used=0
    for(const line of this.lines){
      if(!windows.length)break
      const startMs=Math.min(end,Math.max(0,line.startMs))
      const endMs=Math.min(end,line.endMs)
      const midpoint=(startMs+endMs)/2
      while(i+1<windows.length && windows[i].endMs<=midpoint)i++
      const w=windows[i]
      const previous=w.transcript||''
      const value=(previous?' ':'')+line.text
      const add=clipped(value,Math.min(maxSegment-previous.length,maxTranscript-used))
      if(add.length!==value.length)this.incomplete()
      if(!add.trim())continue
      w.transcript=previous+add
      w.transcriptLang=this.lang
      w.transcriptStartMs??=startMs
      w.transcriptEndMs=endMs
      used+=add.length
    }
    this.lines.length=0
    if(this.partial)record.transcriptIncomplete=true
  }
}
