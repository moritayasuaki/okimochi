// Context v1. Only these public, stable identifiers and times cross the
// boundary. A snapshot replaces the previous state, never merges with it.
const limit=2000
export const validId=s=>typeof s==='string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(s)
export const validTime=n=>Number.isSafeInteger(n) && n>=0 && n<=604800000
const fields=(o,keys)=>o && typeof o==='object' && !Array.isArray(o) &&
  Object.keys(o).every(k=>keys.includes(k))
const identity=t=>validId(t.target) && (!('revision' in t)||validId(t.revision))

function validEvent(e,clock){
  if(!fields(e,['atMs','scene','object','positionMs','clear'])||!validTime(e.atMs))return false
  if('clear' in e)return e.clear===true && Object.keys(e).length===2
  if('scene' in e && !validId(e.scene))return false
  if('object' in e && !validId(e.object))return false
  if('positionMs' in e && (clock!=='session'||!validTime(e.positionMs)))return false
  return !!(e.scene||e.object||'positionMs' in e)
}

export function validateTimeline(t){
  if(!fields(t,['version','target','revision','clock','events'])||t.version!==1||!identity(t)||
    !['session','media'].includes(t.clock)||!Array.isArray(t.events)||!t.events.length||t.events.length>limit||
    !t.events.every((e,i)=>validEvent(e,t.clock)&&(!i||t.events[i-1].atMs<e.atMs)))
    throw Error('Choose a valid v1 timeline with ordered scene or object IDs.')
  return t
}

// Live inputs are copied and stamped on receipt. Same-millisecond updates
// coalesce. Reject the whole event on unknown keys, including host timestamps.
export class ContextTrack {
  constructor(target,revision){
    this.timeline=null
    this.target=target
    this.revision=revision||undefined
  }
  note(detail,atMs,target=this.target,revision=this.revision){
    if(this.overflow||!fields(detail,['version','scene','object','positionMs','clear'])||detail.version!==1||
      !validId(target)||(revision!==undefined&&!validId(revision)))return false
    const {version,...snapshot}=detail
    const event={atMs,...snapshot}
    if(!validEvent(event,'session'))return false
    if(!this.timeline){
      this.target=target
      this.revision=revision
      this.timeline={version:1,clock:'session',target,...(revision?{revision}:{}),events:[]}
    }
    const events=this.timeline.events
    if(target!==this.target||revision!==this.revision||atMs<events.at(-1)?.atMs)return false
    if(atMs===events.at(-1)?.atMs)events.pop()
    if(events.length>=limit){
      this.timeline=null
      this.overflow=true
      return false
    }
    events.push(event)
    return true
  }
}

// First event strictly after the supplied time.
function after(events,ms){
  let lo=0,hi=events.length
  while(lo<hi){
    const mid=(lo+hi)>>>1
    if(events[mid].atMs<=ms)lo=mid+1
    else hi=mid
  }
  return lo
}

function matches(t,w){
  const media=t.clock==='media'
  // A media position is a point. Do not interpolate through seeks or pauses.
  const end=media?w.mediaMs:w.endMs??w.at*1000
  if(!validTime(end))return []
  const start=media?end:w.startMs??Math.max(0,end-w.ms)
  const candidates=[]
  for(let i=Math.max(0,after(t.events,start)-1);i<t.events.length;i++){
    const event=t.events[i]
    if(event.atMs>end)break
    // A target can explicitly end its association with the current activity.
    // Never retain a stale match across that boundary, even within a window.
    if(event.clear){candidates.length=0;continue}
    candidates.push({target:t.target,...(t.revision?{revision:t.revision}:{}),...event,
      ...(media?{positionMs:end}:{})})
  }
  return candidates
}

// Derived candidates never enter JSON. Recompute from the original track on
// import, including after the participant has ruled out a particular link.
export function linkTimeline(report,timeline){
  if(timeline){
    validateTimeline(timeline)
    if(timeline.clock==='media'&&!report.windows.some(w=>validTime(w.mediaMs)))
      throw Error('This session has no playback positions. Use a session timeline.')
    report.timeline=timeline
  }else delete report.timeline
  for(const w of report.windows){
    Object.defineProperty(w,'candidates',{configurable:true,value:timeline?matches(timeline,w):[]})
  }
}
export function resolution(w,choice){
  const events=w.candidates||[]
  const selected=choice.contextAtMs
  if(selected===null && events.length)return {contextSource:'declined'}
  if(selected!==undefined){
    const context=events.find(e=>e.atMs===selected)
    if(!context)throw Error('Invalid context choice')
    return {context,contextSource:'confirmed'}
  }
  if(events.length>1)return {contextSource:'ambiguous'}
  if(events.length===1)return {context:events[0],contextSource:'timing'}
  return {}
}
export const actionLabels={preserve:'Preserve',improve:'Improve'}
export const momentCopy=w=>({...w,candidates:w.candidates})

