// Worker-only model execution. No image, sound or model buffer is persisted.
import * as ort from './vendor/ort.wasm.min.mjs'

ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href
ort.env.logLevel = 'error'
const load = file => ort.InferenceSession.create(new URL('./models/' + file, import.meta.url).href,
  {executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3})
let detector, classifier, voice

async function infer(model, data, dims) {
  return model.run({[model.inputNames[0]]: new ort.Tensor('float32', data, dims)})
}

function pixels(ctx, size, rgb) {
  const count = size * size
  const result = new Float32Array(3 * count)
  const raw = ctx.getImageData(0, 0, size, size).data
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < count; i++) {
      const value = raw[i * 4 + (rgb ? c : 2 - c)]
      result[i + c * count] = rgb ? value / 127.5 - 1 : value
    }
  }
  return result
}

// YuNet predicts the same face in multiple cells. Merge overlapping boxes
// and ignore frames where a second person could affect the result.
function landmarks(output, size) {
  const candidates = []
  for (const stride of [8, 16, 32]) {
    const cls = output['cls_' + stride].data
    const obj = output['obj_' + stride].data
    const box = output['bbox_' + stride].data
    const kp = output['kps_' + stride].data
    for (let i = 0; i < cls.length; i++) {
      const score = Math.sqrt(Math.max(0, cls[i] * obj[i]))
      if (score < .76) continue
      const col = i % (size / stride), row = Math.floor(i / (size / stride))
      const x = (col + box[i*4]) * stride, y = (row + box[i*4+1]) * stride
      const w = Math.exp(box[i*4+2]) * stride, h = Math.exp(box[i*4+3]) * stride
      const points = Array.from({length: 5}, (_, p) =>
        [(col + kp[i*10+2*p]) * stride, (row + kp[i*10+2*p+1]) * stride])
      candidates.push({x,y,w,h,points,score})
    }
  }
  candidates.sort((a,b) => b.score - a.score)
  const best = candidates[0]
  if (!best || best.w < 36) return 'No face in view'
  if (candidates.some(c => Math.abs(c.x - best.x) > .4 * (best.w+c.w) ||
      Math.abs(c.y-best.y) > .4 * (best.h+c.h))) return 'Multiple faces'
  return best.points
}

// Least-squares similarity transform of eyes, nose and mouth corners to
// the five MobileFaceNet reference locations used by OpenCV Zoo.
function align(ctx, source, points) {
  const reference = [[38.295,51.696],[73.532,51.501],[56.025,71.737],[41.549,92.366],[70.73,92.204]]
  const mean = a => a.reduce(([x,y],[u,v]) => [x+u/5,y+v/5], [0,0])
  const [x,y] = mean(points), [u,v] = mean(reference)
  let dot = 0, cross = 0, length = 0
  points.forEach(([px,py], i) => {
    const dx = px-x, dy = py-y, du = reference[i][0]-u, dv = reference[i][1]-v
    dot += dx*du + dy*dv
    cross += dx*dv - dy*du
    length += dx*dx + dy*dy
  })
  const a = dot / length, b = cross / length
  ctx.setTransform(a,b,-b,a,u-a*x+b*y,v-b*x-a*y)
  ctx.drawImage(source,0,0)
}

const view = new OffscreenCanvas(640,640)
const crop = new OffscreenCanvas(112,112)
async function analyzeFace(frame) {
  const size = view.width
  const ctx = view.getContext('2d', {willReadFrequently:true})
  const w = frame.width, h = frame.height
  const scale = size / Math.max(w,h)
  ctx.clearRect(0,0,size,size)
  ctx.drawImage(frame,(size-w*scale)/2,(size-h*scale)/2,w*scale,h*scale)
  frame.close()
  const boxes = await infer(detector, pixels(ctx,size,false), [1,3,size,size])
  const points = landmarks(boxes, size)
  if (typeof points === 'string') return {label:points}
  const target = crop.getContext('2d', {willReadFrequently:true})
  target.resetTransform()
  target.clearRect(0,0,112,112)
  align(target,view,points)
  const out = await infer(classifier,pixels(target,112,true),[1,3,112,112])
  const logits = out[classifier.outputNames[0]].data
  const max = Math.max(...logits), label = logits.indexOf(max)
  const confidence = 1 / logits.reduce((sum, x) => sum + Math.exp(x - max), 0)
  if (confidence < .6) return {label:'Unclear expression'}
  // Preserve the expression category even when it carries no clear valence.
  return {label:['Tense','Frowning','Wide-eyed','Smiling','Neutral','Downcast','Surprised'][label],
    usable:true}
}

async function analyzeVoice(samples) {
  let peak = 0, loudFrames = 0, quietest = Infinity, loudest = 0
  let lowCrossings = Infinity, highCrossings = 0
  for (let p=0; p<samples.length; p+=320) {
    let energy = 0, crossings = 0
    for (let i=p; i<Math.min(p+320,samples.length); i++) {
      peak = Math.max(peak, Math.abs(samples[i]))
      energy += samples[i] ** 2
      if (i > p && (samples[i] >= 0) !== (samples[i-1] >= 0)) crossings++
    }
    if (energy/320 > .00008) {
      loudFrames++
      lowCrossings = Math.min(lowCrossings, crossings)
      highCrossings = Math.max(highCrossings, crossings)
      quietest = Math.min(quietest,energy)
      loudest = Math.max(loudest,energy)
    }
  }
  // Reject silence, very short sounds, simple tones and steady hum. This
  // is only a gate. Music and other voices can still reach the model.
  if (peak < .025 || loudFrames < 18 || highCrossings-lowCrossings < 3 ||
      loudest < 1.6*quietest) return {label:'Listening'}
  for (let i=0; i<samples.length; i++) samples[i] /= peak
  const out = await infer(voice,samples,[1,samples.length])
  const valence = out.valence.data[0], energy = out.arousal.data[0]
  if (!Number.isFinite(valence)) return {label:'Unclear tone'}
  return {label:valence > .22 ? 'Upbeat tone' : valence < -.22 ?
    (energy > .2 ? 'Tense tone' : 'Subdued tone') : 'Even tone',
    usable:true}
}

self.onmessage = async ({data:{type, payload}}) => {
  try {
    if (type === 'camera' && !detector) {
      detector = await load('face_detection_yunet_2023mar.onnx')
      classifier = await load('facial_expression_recognition_mobilefacenet_2022july.onnx')
    }
    if (type === 'mic' && !voice) voice = await load('distilhubert_ser_int8.onnx')
    const reading = !payload ? {ready:true} :
      type === 'mic' ? await analyzeVoice(payload) : await analyzeFace(payload)
    self.postMessage({type,...reading})
  } catch (error) {
    console.error('Local model could not run', error)
    self.postMessage({type,error:true})
  }
}
