// Whisper tiny takes 30 seconds of mono audio at 16 kHz. The tensor is
// ordered by Mel band, then by time, with a new spectrum every 10 ms.
const rate=16000, hop=160, frames=3000, bands=80
const size=400, half=size/2, stride=20
const hann=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/size))

// Slaney's scale is linear through 1 kHz, then logarithmic. Normalize each
// triangular filter to unit area and retain only its nonzero FFT bins.
const step=Math.log(6.4)/27
const top=15+Math.log(rate/2000)/step
const edges=Array.from({length:bands+2},(_,i)=>{
  const mel=top*i/(bands+1)
  return mel<15?1000*mel/15:1000*Math.exp((mel-15)*step)
})
const filters=Array.from({length:bands},(_,band)=>{
  const [a,b,c]=edges.slice(band,band+3)
  const first=Math.floor(a*size/rate)+1
  const weights=[]
  for(let k=first;k<half && k*rate/size<c;k++){
    const hz=k*rate/size
    weights.push(2/(c-a)*Math.min((hz-a)/(b-a),(c-hz)/(c-b)))
  }
  return {first,weights}
})

// Factor the 400-point DFT into two 20-point transforms. The first sums
// samples at indices 20*m+r. The second combines the 20 remainders for
// each positive frequency, using the same precomputed complex weights.
const cos=new Float64Array((half+1)*stride)
const sin=new Float64Array((half+1)*stride)
for(let k=0;k<=half;k++){
  for(let r=0;r<stride;r++){
    const phase=-2*Math.PI*k*r/size
    cos[k*stride+r]=Math.cos(phase)
    sin[k*stride+r]=Math.sin(phase)
  }
}

function spectrum(frame,re,im,power){
  // A real input has conjugate symmetry, so only 11 rows are needed.
  for(let q=0;q<=stride/2;q++){
    const row=q*size
    for(let r=0;r<stride;r++){
      let x=0,y=0
      for(let m=0;m<stride;m++){
        const v=frame[m*stride+r]
        x+=v*cos[row+m]
        y+=v*sin[row+m]
      }
      re[q*stride+r]=x
      im[q*stride+r]=y
    }
  }
  // DC and Nyquist have zero weight in every filter.
  for(let k=1;k<half;k++){
    const q=k%stride
    const row=Math.min(q,stride-q)*stride
    const sign=q>stride/2?-1:1
    let x=0,y=0
    for(let r=0;r<stride;r++){
      const a=re[row+r], b=sign*im[row+r]
      const c=cos[k*stride+r], s=sin[k*stride+r]
      x+=a*c-b*s
      y+=a*s+b*c
    }
    power[k]=x*x+y*y
  }
}

export function logMel(samples){
  const output=new Float32Array(bands*frames).fill(-10)
  const frame=new Float64Array(size), power=new Float64Array(half)
  const re=new Float64Array((stride/2+1)*stride), im=new Float64Array(re.length)
  const length=hop*frames
  let peak=-10
  for(let t=0;t<frames && t*hop<samples.length+half;t++){
    // Center each window using reflection at the boundaries of the
    // zero-padded 30-second input. Skip frames entirely inside the padding.
    for(let n=0;n<size;n++){
      let i=Math.abs(t*hop+n-half)
      if(i>=length)i=2*length-i-2
      frame[n]=(i<samples.length?samples[i]:0)*hann[n]
    }
    spectrum(frame,re,im,power)
    for(let band=0;band<bands;band++){
      const {first,weights}=filters[band]
      let energy=0
      for(let i=0;i<weights.length;i++)energy+=weights[i]*power[first+i]
      const value=Math.log10(Math.max(energy,1e-10))
      if(value>peak)peak=value
      output[band*frames+t]=value
    }
  }
  const floor=peak-8
  for(let i=0;i<output.length;i++)output[i]=(Math.max(output[i],floor)+4)/4
  return output
}
