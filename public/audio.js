// Browser resamples the input into this 16 kHz AudioContext. Send one
// contiguous two-second buffer at a time and keep no recording.
class ToneWindow extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buffer = new Float32Array(32000)
    this.index = 0
  }
  process(inputs) {
    const channel = inputs[0][0]
    if (channel) for (const sample of channel) {
      this.buffer[this.index++] = sample
      if (this.index === this.buffer.length) {
        this.port.postMessage(this.buffer, [this.buffer.buffer])
        this.buffer = new Float32Array(32000)
        this.index = 0
      }
    }
    return true
  }
}
registerProcessor('tone-window', ToneWindow)
