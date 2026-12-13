import {interpret, finalize, clock} from './engine.js'
import {targetTypes, isPlayback} from './targets.js'
import {ContextTrack,linkTimeline} from './protocol.js'
import {ContextRelay} from './companion.js'
import {MacActivity} from './mac-activity.js'

// A fleeting frame or a tie supplies no expression for this window.
function stable(a, minimum) {
  const totals=new Map()
  for (const label of a) totals.set(label,(totals.get(label)||0)+1)
  const best=[...totals].sort((a,b)=>b[1]-a[1])[0]
  return best && best[1]>=minimum && best[1]>a.length/2 ? best[0] : ''
}
const zones = ['top left','top center','top right','middle left','center','middle right','bottom left','bottom center','bottom right']
const bin = n => Math.max(0, Math.min(2, Math.floor(n*3)))
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const fresh = () => ({camera:[], mic:[], clicks:0, keys:0, cluster:0, returns:0, rewinds:0, distance:0, zone:-1, area:'', hotSpot:''})

// One instance per opt-in session. Exact coordinates live only between events.
// Never read a key value, URL, form value, DOM text, or field name.
export class Session {
  constructor({root, kind, options, time, playback, status=()=>{}, ignore, onHide,
               capture='embed', name, background=false, onReady, target, revision}) {
    const companion=capture==='companion'
    const enabled=companion?{...options,mouse:false,keys:false}:{...options}
    Object.assign(this, {root,kind,options:enabled,time,status,ignore,onHide,capture})
    this.playback=!companion && isPlayback(kind) && !!time
    this.background=companion && background
    if(capture==='embed' && enabled.context && target)this.track=new ContextTrack(target,revision)
    this.events = new AbortController()
    this.devices = {}
    this.window = fresh()
    this.record = {version:2,kind,capture,name:name||targetTypes[kind],started:Date.now(),
      duration:0,windows:[],zones:Array(9).fill(0)}
    this.start = this.last = performance.now()
    const listen = (el, name, fn) => el.addEventListener(name,fn,{signal:this.events.signal,capture:true,passive:true})
    if (enabled.mouse) {
      listen(root, 'pointermove', e=>this.pointer(e,false))
      listen(root, 'pointerdown', e=>this.pointer(e,true))
      listen(root, 'pointerleave', e=>{
        if(e.target===root || e.target===document.documentElement){
          this.checkDwell(performance.now())
          this.point=this.dwell=undefined
        }
      })
      if(this.playback && playback){
        // Count backward seeks only. Never infer that the viewer liked a scene.
        if(playback.tagName==='VIDEO'||playback.tagName==='AUDIO'){
          let previous=playback.currentTime
          listen(playback,'timeupdate',()=>{previous=playback.currentTime})
          listen(playback,'seeking',()=>{
            if(!this.preparing && previous-playback.currentTime>=1)this.window.rewinds++
            previous=playback.currentTime
          })
        } else {
          // Capture runs before the studio player changes its clock.
          listen(playback,'input',()=>{if(!this.preparing && time()-Number(playback.value)>=1)this.window.rewinds++})
        }
      }
    }
    if (enabled.keys) listen(root, 'keydown', e => {
      if (this.skip(e) || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      this.window.keys++
      this.area(e)
      this.remember()
    })
    listen(document,'visibilitychange',()=>{
      if(document.hidden && !this.background)onHide()
    })
    listen(window,'pagehide',onHide)
    // Permission prompts and model startup belong to setup. Do not count
    // reactions to them or advance a local target while they are on screen.
    const pending=new Set(['camera','mic'].filter(k=>enabled[k]))
    this.preparing=true
    const begin=async()=>{
      if(this.closed || !this.preparing || pending.size || this.starting)return
      this.starting=true
      if(companion && (options.macMouse||options.macKeys)){
        this.mac=new MacActivity(options,this.background,status)
        await this.mac.start()
        if(this.closed)return
      }
      if(companion && options.relay){
        this.track=this.relay=new ContextRelay(status)
        await this.relay.start()
        if(this.closed)return
      }
      this.preparing=false
      this.record.started=Date.now()
      this.start=this.last=performance.now()
      this.timer=setInterval(()=>this.collect(),3000)
      onReady?.()
    }
    this.status=(key,value)=>{
      status(key,value)
      if(value!=='Starting model…' && value!=='Requesting access…'){
        pending.delete(key)
        queueMicrotask(begin)
      }
    }
    queueMicrotask(begin)
    if (options.camera || options.mic) {
      try {
        this.worker = new Worker(new URL('./analyze.js',import.meta.url), {type:'module'})
        this.worker.onmessage = e=>this.read(e.data)
        this.worker.onerror = ()=>{ for (const type of Object.keys(this.devices)) this.fail(type,'Model unavailable') }
        for (const type of ['camera','mic']) if (options[type]) this.request(type)
      } catch {
        for (const type of ['camera','mic']) if (options[type]) this.status(type,'Unavailable')
      }
    }
  }
  skip(e) {
    return this.preparing || this.ignore?.(e) || e.target.closest?.('input[type="password"], [autocomplete^="cc-"], [autocomplete="one-time-code"], [data-okimochi-private]')
  }
  area(e) {
    // A host may opt into static area names. Never read page or field text.
    const label=this.root===document ? e.target.closest?.('[data-okimochi-area]')?.dataset.okimochiArea :
      e.target.closest?.('[data-area]')?.dataset.area
    this.window.area=label && /^[\p{L}\p{N} _-]{1,48}$/u.test(label) ? label : ''
  }
  remember() {
    const w = this.window
    const area = w.area || (w.zone >= 0 && zones[w.zone]+' area')
    if (area) this.context = {area, at:performance.now()}
  }
  // A stationary pointer is ambiguous. Report a pause once per area,
  // including when the pointer leaves just before the next sampling tick.
  checkDwell(now) {
    const d=this.dwell
    if(!d || d.reported || now-d.start<3000)return
    d.reported=true
    this.window.pause={zone:d.zone,area:d.area}
  }
  pointer(e, down) {
    if (this.skip(e)) {this.point=this.dwell=undefined;return}
    const box = this.root === document ? {left:0,top:0,width:innerWidth,height:innerHeight} : this.root.getBoundingClientRect()
    const p = {x:e.clientX-box.left, y:e.clientY-box.top, t:performance.now()}
    const w = this.window
    this.checkDwell(p.t)
    w.zone = 3*bin(p.y/box.height)+bin(p.x/box.width)
    // Count returns between distinct regions, without saving a path.
    if (this.lastZone!==w.zone && (!this.crossed || p.t-this.crossed>200)) {
      if(this.previousZone===w.zone)w.returns++
      this.previousZone=this.lastZone
      this.lastZone=w.zone
      this.crossed=p.t
    }
    if (this.point && p.t-this.point.t < 1000) w.distance += distance(p,this.point)
    this.point = p
    this.area(e)
    this.remember()
    if(!this.playback && (!this.dwell || this.dwell.zone!==w.zone || this.dwell.area!==w.area)){
      this.dwell={zone:w.zone,area:w.area,start:p.t,reported:false}
    }
    if (down) {
      w.clicks++
      this.record.zones[w.zone]++
      this.recent = (this.recent || []).filter(c => p.t-c.t <= 1000 && distance(p,c) < 25)
      this.recent.push(p)
      if (this.recent.length > w.cluster) {
        w.cluster = this.recent.length
        if (w.cluster >= 3) w.hotSpot = w.area || zones[w.zone]
      }
    }
  }
  async request(type) {
    const d = this.devices[type] = {}
    const camera = type === 'camera'
    this.status(type,'Requesting access…')
    try {
      if (!camera) {
        d.audio = new AudioContext({sampleRate:16000})
        await d.audio.resume()
      }
      if (d.closed) return
      const constraints = camera ? {video:{width:{ideal:640},height:{ideal:480},facingMode:'user'}} :
        {audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}}
      const stream = await navigator.mediaDevices.getUserMedia(constraints)
      if (d.closed) { stream.getTracks().forEach(t=>t.stop()); return }
      d.stream = stream
      stream.getTracks()[0].onended = ()=>this.fail(type,'Disconnected')
      this.status(type,'Starting model…')
      if (camera) {
        d.video = document.createElement('video')
        d.video.muted = d.video.playsInline = true
        d.video.srcObject = stream
        await d.video.play()
        if (d.closed) return
        d.timer = setInterval(async ()=>{
          if (!d.ready || d.busy || d.video.readyState < 2) return
          d.busy = true
          try {
            const payload = await createImageBitmap(d.video)
            if (d.closed) return payload.close()
            this.worker.postMessage({type,payload},[payload])
          } catch { this.fail(type,'Video unavailable') }
        },600)
      } else {
        await d.audio.audioWorklet.addModule(new URL('./audio.js',import.meta.url))
        if (d.closed) return
        d.node = new AudioWorkletNode(d.audio,'tone-window')
        d.node.port.onmessage = ({data:payload})=>{
          if (!d.closed && d.ready && !d.busy) {
            d.busy = true
            this.worker.postMessage({type,payload},[payload.buffer])
          }
        }
        d.audio.createMediaStreamSource(stream).connect(d.node)
        d.node.connect(d.audio.destination)
      }
      this.worker.postMessage({type})
    } catch (err) {
      this.fail(type,err.name === 'NotAllowedError' ? 'Access denied' : 'Device unavailable')
    }
  }
  read({type,label,usable,ready,error}) {
    const d = this.devices[type]
    if (!d || d.closed) return
    if (error) return this.fail(type,'Model unavailable')
    d.ready = true
    d.busy = false
    if (usable && !this.preparing) this.window[type].push(label)
    if(ready)this.status(type,'Ready')
  }
  fail(type, message) {
    const d = this.devices[type]
    if (d.closed) return
    d.closed = true
    clearInterval(d.timer)
    d.stream?.getTracks().forEach(t=>t.stop())
    if (d.video) d.video.srcObject = null
    d.node?.disconnect()
    d.audio?.close().catch(()=>{})
    if (message) this.status(type,message)
  }
  noteContext(event) {
    if(this.capture!=='embed'||!this.track||this.preparing||this.closed)return false
    return this.track.note(event,Math.round(performance.now()-this.start))
  }
  mark() {
    if(!this.closed)this.collect(true)
  }
  // Active windows contain observations only. No interpretation, prompt,
  // report callback or automatic feedback is available to a running target.
  collect(marked=false,ending=false) {
    if(this.closed)return
    this.relay?.take(ending,this.record)
    if(this.preparing){
      if(ending)this.mac?.take(null,true)
      return
    }
    const w = this.window, r = this.record
    const now = performance.now()
    const ms = Math.max(1,Math.round(now-this.last))
    r.duration = Math.round((now-this.start)/1000)
    this.checkDwell(now)
    const dwell=w.pause?3000:0
    if(w.pause && !w.hotSpot && !w.clicks && !w.keys){
      w.zone=w.pause.zone
      w.area=w.pause.area
    }
    const zone = zones[w.zone] || ''
    const recent = this.context && now-this.context.at < 5000 ? this.context.area : ''
    const area = w.hotSpot || w.area || (zone && zone+' area') || recent
    const pos=this.playback?this.time():undefined
    const where=Number.isFinite(pos)?clock(pos):(area?area+' · ':'')+clock(r.duration)
    const moment={ms,where,at:r.duration,zone,kind:this.kind,marked,expression:stable(w.camera,2),tone:stable(w.mic,1),
      clicks:w.clicks,cluster:w.cluster,returns:w.returns,rewinds:w.rewinds,dwell,distance:Math.round(w.distance),keys:w.keys}
    moment.startMs=Math.round(this.last-this.start)
    moment.endMs=Math.round(now-this.start)
    if(Number.isFinite(pos)&&pos>=0)moment.mediaMs=Math.round(pos*1000)
    if(ending)r.endMs=moment.endMs
    if(this.mac&&!this.mac.failed){
      this.mac.take(moment,ending)
      r.windows.push(moment)
    }else if(marked || moment.expression || moment.tone || w.keys || w.clicks || moment.distance || dwell || w.rewinds)
      r.windows.push(moment)
    this.window = fresh()
    this.last = now
  }
  stop() {
    if(this.closed)return this.finished
    this.events.abort()
    clearInterval(this.timer)
    Object.keys(this.devices).forEach(type=>this.fail(type))
    this.worker?.terminate()
    this.point = this.recent = null
    this.collect(false,true)
    this.closed=true
    const finish=()=>{
      if(this.mac){
        this.record.windows=this.record.windows.filter(w=>
          w.marked || w.expression || w.tone || w.keys || w.distance ||
          ((w.macMouse || w.macKeys) && w.ms>=100))
      }
      if(this.track?.overflow||this.relay?.failed)this.record.timelineUnavailable=true
      if(this.track?.timeline)linkTimeline(this.record,this.track.timeline)
      for(const w of this.record.windows)interpret(w)
      return finalize(this.record)
    }
    const drains=[this.mac,this.relay].filter(Boolean).map(source=>source.queue)
    this.finished=drains.length?Promise.all(drains).then(finish):finish()
    return this.finished
  }
}
