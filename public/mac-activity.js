import {request as post} from './companion.js'

const request=(action,data)=>post('activity',action,data)

export class MacActivity {
  constructor(options,background,status){
    this.flags={mouse:!!options.macMouse,keys:!!options.macKeys,background}
    this.status=status
    this.queue=Promise.resolve()
  }
  start(){
    this.queue=request('start',this.flags).then(({token})=>{
      if(!token)throw Error('Mac inputs unavailable')
      this.token=token
    }).catch(error=>this.fail(error))
    return this.queue
  }
  fail(error){
    this.failed=true
    this.status('mac',error.message==='busy'?'Mac inputs already in use':'Mac inputs unavailable')
    if(this.token){
      request('stop',{token:this.token}).catch(()=>{})
      this.token=null
    }
  }
  // Serialize boundaries, including a mark followed immediately by Stop.
  // Reports contain interval measurements only. The token stays in memory.
  take(w,ending=false){
    this.queue=this.queue.then(async()=>{
      if(!this.token)return
      const sample=await request(ending?'stop':'window',{token:this.token})
      if(ending)this.token=null
      if(!w)return
      w.ms=sample.ms
      if(this.flags.mouse){
        w.macMouse=true
        w.distance=sample.distance
        if(sample.screen){
          w.screen=sample.screen
          w.xPct=sample.xPct
          w.yPct=sample.yPct
        }
      }
      if(this.flags.keys){
        w.macKeys=true
        w.keys=sample.keys
      }
    }).catch(error=>this.fail(error))
    return this.queue
  }
}
