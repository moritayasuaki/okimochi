// The browser resamples once at 16 kHz. Both consumers stay dormant until
// the session clock starts, including while local models are loading.
class ToneWindow extends AudioWorkletProcessor {
  constructor() {
    super()
    this.port.onmessage=({data})=>{
      this.transcript=data.transcript
      if(data.tone&&!this.buffer){
        this.buffer=new Float32Array(32000)
        this.index=0
      }
      if(!data.tone)this.buffer=null
    }
  }
  process(inputs) {
    const channel=inputs[0][0]
    if(!channel)return true
    // Structured cloning copies the browser-owned render quantum. The
    // transcript does not wait for a full two-second tone window at stop.
    if(this.transcript)this.port.postMessage({type:'transcript',payload:channel,frame:currentFrame})
    if(this.buffer)for(const sample of channel){
      this.buffer[this.index++]=sample
      if(this.index===this.buffer.length){
        this.port.postMessage({type:'tone',payload:this.buffer},[this.buffer.buffer])
        this.buffer=new Float32Array(32000)
        this.index=0
      }
    }
    return true
  }
}
registerProcessor('tone-window',ToneWindow)
