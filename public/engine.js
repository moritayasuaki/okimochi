import {resolution,momentCopy,linkTimeline} from './protocol.js'

// The WebAssembly module is the pure Risp function in src/engine.risp.
const utf8 = new TextEncoder()
const decoder = new TextDecoder()
const module = await WebAssembly.instantiateStreaming(fetch(new URL('./feedback.wasm', import.meta.url)))
const engine = module.instance.exports

export function evaluate(event) {
  const data = utf8.encode(JSON.stringify(event))
  const address = engine.allocate(data.length)
  new Uint8Array(engine.memory.buffer, address, data.length).set(data)
  const length = engine.evaluate()
  return JSON.parse(decoder.decode(new Uint8Array(engine.memory.buffer, engine.result(), length)))
}

export function clock(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(n => String(n).padStart(2, '0')).join(':')
}

export const legacyTaps = ['Frustrated', 'Confused', 'Neutral', 'Happy', 'Delighted']
export const catalog = evaluate({mode:'catalog'})
export const relations = new Map(catalog.map(r=>[r.id,r]))
export const hierarchy = evaluate({mode:'hierarchy'})
export const layers = new Map(hierarchy.map(layer=>[layer.id,layer]))
export const feelings = [...hierarchy.flatMap(layer=>layer.entries.map(e=>e.feeling)), 'Neutral']
export const qualities = {pleasant:'Pleasant', unpleasant:'Unpleasant', both:'Both'}
export const pairs = w => [w,...(w.additional || [])]
export const hasChoice = c => !!(c.action || c.contextAtMs!==undefined || c.feeling || c.relation || c.quality || c.additional?.length)

// Keep the original observed cues separate from the person's two independent
// choices. Corrections re-evaluate the same moment, preserving its context.
export function interpret(w,choice = w.choice || {}) {
  const {context,contextSource}=resolution(w,choice)
  const x=evaluate({context,contextSource,action:choice.action,kind:w.kind,where:w.where,ms:w.ms,marked:w.marked,expression:w.expression,tone:w.tone,
    macMouse:w.macMouse,macKeys:w.macKeys,screen:w.screen,xPct:w.xPct,yPct:w.yPct,
    cluster:w.cluster,returns:w.returns,rewinds:w.rewinds,dwell:w.dwell,clicks:w.clicks,keys:w.keys,distance:w.distance,
    feeling:choice.feeling,relation:choice.relation,quality:choice.quality,additional:choice.additional})
  const {emotion,relation,source,relationSource,layer,tendency,quality,additional,evidence,pace,speed}=x
  if(context)w.context=context
  else delete w.context
  if(x.contextSource)w.contextSource=x.contextSource
  else delete w.contextSource
  if(x.action)w.action=x.action
  else delete w.action
  Object.assign(w,{emotion,relation,source,relationSource,layer,tendency,quality,additional,evidence,choice,pace,speed})
  return x
}

export function brief(windows) {
  // Keep every explicit decision, even if another scene prompted a similar
  // feeling. Fill remaining space with distinct observations.
  const recent=[...windows].reverse()
  const examples=recent.filter(w=>w.action), seen=new Set()
  for(const w of recent){
    if(examples.length>=4)break
    if(w.action)continue
    const key=JSON.stringify([w.contextSource,w.context,w.marked?w.where:null,w.quality,pairs(w).map(p=>[p.emotion,p.relation,p.source,p.relationSource])])
    if((!w.emotion&&!w.relation&&!w.quality&&!w.additional?.length&&!w.dwell&&!w.marked&&w.contextSource!=='confirmed')||seen.has(key))continue
    seen.add(key)
    examples.push(w)
  }
  const focus=examples.shift() || windows.at(-1)
  if(!focus)return ''
  const main=interpret(momentCopy(focus))
  const others=examples.map(w=>{
    const x=interpret(momentCopy(w))
    return w.action?x.prompt:[w.where,w.evidence,x.summary].filter(Boolean).join(' — ')
  })
  return [main.prompt,...others].join('\n\n')
}

// When capture was empty the participant can still volunteer an account
// after the experience. This is deliberately separate from a live bookmark.
export function reflection(r){
  const end=r.endMs??r.duration*1000
  const w={kind:r.kind,startMs:end,endMs:end,at:r.duration,where:'session end · '+clock(r.duration),zone:'',ms:0,
    keys:0,clicks:0,distance:0,choice:{}}
  if(r.timeline)linkTimeline({windows:[w]},r.timeline)
  return w
}

export function finalize(r) {
  const latest=r.windows.at(-1)
  if(!latest)return r
  r.result={...interpret(latest),prompt:brief(r.windows),hits:r.zones.reduce((a,b)=>a+b,0),
    presses:r.windows.reduce((n,w)=>n+w.keys,0)}
  return r
}
