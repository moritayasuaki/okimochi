import {ContextTrack} from './protocol.js'

// Only the bundled loopback server offers Companion extensions. Checking
// capabilities does not start a relay or a desktop sampling session.
export async function capabilities(){
  if(!['127.0.0.1','localhost'].includes(location.hostname))return {}
  try {
    const res=await fetch(new URL('./',import.meta.url),{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(2500)})
    if(res.ok)return {mac:res.headers.get('X-Okimochi-Activity')==='macos-v1',
      relay:res.headers.get('X-Okimochi-Context')==='1'}
  }catch{}
  return {}
}

export async function request(service,action,data){
  const res=await fetch('/'+service+'/'+action,{
    method:'POST', mode:'same-origin', redirect:'error', cache:'no-store',
    keepalive:action==='stop', signal:AbortSignal.timeout(3000),
    headers:{'Content-Type':'application/json','X-Okimochi':'companion'},
    body:JSON.stringify(data)
  })
  if(!res.ok)throw Error(res.status===409?'busy':'unavailable')
  return res.json()
}

export class ContextRelay extends ContextTrack {
  constructor(status){
    super()
    this.status=status
  }
  start(){
    this.queue=request('context','start',{}).then(({token,code,startedMs})=>{
      if(!token||!Number.isSafeInteger(startedMs)||!/^[A-F0-9]{12}$/.test(code))throw Error()
      this.token=token
      this.code=code
      this.startedMs=startedMs
    }).catch(error=>this.fail(error))
    return this.queue
  }
  fail(error){
    // A lost drain can leave an old scene apparently active. Discard this
    // partial track while retaining the participant's independent signals.
    this.timeline=null
    this.failed=true
    this.code=null
    this.status('relay',error.message==='busy'?'Pairing already in use':'Target connection unavailable')
    if(this.token)request('context','stop',{token:this.token}).catch(()=>{})
    this.token=null
  }
  take(ending,record){
    this.queue=this.queue.then(async()=>{
      if(!this.token)return
      const {events,overflow}=await request('context',ending?'stop':'window',{token:this.token})
      if(ending)this.token=this.code=null
      if(overflow)throw Error()
      for(const {target,revision,atMs,...event} of events){
        // Both clocks are on this computer. Align their origins once,
        // then use elapsed monotonic time throughout the session.
        const elapsed=atMs+this.startedMs-record.started
        if(elapsed<0 || elapsed>record.endMs)continue
        if(!this.note(event,elapsed,target,revision))throw Error()
      }
    }).catch(error=>this.fail(error))
  }
}
