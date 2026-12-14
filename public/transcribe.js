// On-device, single-utterance Whisper inference. This worker only loads
// packaged resources. Audio and the decoder cache stay in worker memory.
import * as ort from './vendor/ort.wasm.min.mjs'
import {logMel} from './mel.js'

ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths=new URL('./vendor/',import.meta.url).href
ort.env.logLevel='error'
const resource=name=>new URL('./models/whisper/'+name, import.meta.url).href
const load=name=>ort.InferenceSession.create(resource(name),{executionProviders:['wasm'],logSeverityLevel:3})
async function metadata(name){
  const res=await fetch(resource(name))
  if(!res.ok)throw Error('Missing local speech metadata')
  return res.json()
}

// Whisper uses a reversible byte alphabet. A single token can contain
// just part of a multibyte character, so decode all bytes together.
function byteVocabulary(vocab){
  const reverse=new Map()
  let next=256
  for(let byte=0;byte<256;byte++){
    const printable=(byte>=33&&byte<=126)||(byte>=161&&byte<=172)||byte>=174
    reverse.set(String.fromCharCode(printable?byte:next++),byte)
  }
  const bytes=[]
  for(const [word,id] of Object.entries(vocab))bytes[id]=Array.from(word,ch=>reverse.get(ch))
  return bytes
}

let encoder, decoder, config, prefix, vocabulary, suppressed
async function init(lang){
  const [settings,words]=await Promise.all([metadata('generation_config.json'),metadata('vocab.json')])
  const language=settings.lang_to_id['<|'+lang+'|>']
  if(!language)throw Error('Unknown language')
  config=settings
  prefix=[config.decoder_start_token_id,language,config.task_to_id.transcribe,config.no_timestamps_token_id]
  vocabulary=byteVocabulary(words)
  suppressed=[...config.suppress_tokens,50256] // empty vocabulary entry
  encoder=await load('encoder_model_quantized.onnx')
  decoder=await load('decoder_model_merged_quantized.onnx')
}

function logProbability(logits,index){
  const score=logits[index]
  let sum=0
  for(let i=0;i<logits.length;i++)sum+=Math.exp(logits[i]-score)
  return -Math.log(sum)
}

function choose(logits,first){
  for(const id of suppressed)logits[id]=-Infinity
  if(first)for(const id of config.begin_suppress_tokens)logits[id]=-Infinity
  let best=config.eos_token_id
  for(let i=0;i<config.eos_token_id;i++)if(logits[i]>logits[best])best=i
  return best
}

async function recognize(samples){
  const features=logMel(samples)
  const encoded=await encoder.run({input_features:new ort.Tensor('float32',features,[1,80,3000])})
  const feed={encoder_hidden_states:encoded.last_hidden_state}
  const cache=decoder.inputNames.filter(k=>k.startsWith('past_key_values.'))
  for(const name of cache)feed[name]=new ort.Tensor('float32',new Float32Array(0),[1,6,0,64])

  let input=prefix, silence=0, totalLogP=0
  const ids=[]
  const cap=Math.min(192,Math.ceil(samples.length/16000*12)+16)
  for(let step=0;step<cap;step++){
    feed.input_ids=new ort.Tensor('int64',BigInt64Array.from(input,BigInt),[1,input.length])
    feed.use_cache_branch=new ort.Tensor('bool',Uint8Array.of(step>0),[1])
    const result=await decoder.run(feed)
    const {data,dims}=result.logits
    const width=dims[2]
    if(!step){
      // The first decoder token estimates the probability of no speech.
      silence=Math.exp(logProbability(data.subarray(0,width),50362))
      if(silence>0.95)return ''
    }
    const logits=data.subarray(data.length-width, data.length-width+config.eos_token_id+1)
    const id=choose(logits,!step)
    if(id===config.eos_token_id)break
    totalLogP+=logProbability(logits,id)
    ids.push(id)
    input=[id]
    // Cross-attention keys/values are constant after the prefix. The
    // incremental decoder only returns the new self-attention cache.
    for(const k of cache){
      if(!step||k.includes('.decoder.'))feed[k]=result[k.replace('past_key_values.','present.')]
    }
  }
  // Reject blank, unreliable or runaway generations. No guessed emotion
  // or action is derived from these words.
  if(!ids.length||ids.length===cap||totalLogP/ids.length<(silence>.6?-.8:-1.5))return ''
  const bytes=Uint8Array.from(ids.flatMap(id=>vocabulary[id]))
  const text=new TextDecoder().decode(bytes).trim()
  if(text.includes('\uFFFD')||/(.{2,64})\1{4,}/u.test(text))return ''
  return text
}

self.onmessage=async({data})=>{
  try{
    if(data.type==='init'){
      await init(data.lang)
      postMessage({type:'ready'})
    }else if(data.type==='transcribe'){
      const text=await recognize(data.samples)
      postMessage({type:'result',id:data.id,text})
    }
  }catch{
    postMessage({type:'error',id:data.id})
  }
}
