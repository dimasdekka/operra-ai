// Continuous fractional resampling: retains the boundary sample between 128-frame blocks.
class OperraPCM extends AudioWorkletProcessor {
  constructor() {
    super(); this.samples = []; this.position = 0; this.chunk = [];
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const sample of input) this.samples.push(sample);
    const step = sampleRate / 24000;
    while (this.position + 1 < this.samples.length) {
      const index = Math.floor(this.position), fraction = this.position - index;
      const value = Math.max(-1, Math.min(1, this.samples[index] * (1 - fraction) + this.samples[index + 1] * fraction));
      this.chunk.push(Math.round(value * (value < 0 ? 32768 : 32767)));
      this.position += step;
      if (this.chunk.length === 1200) {
        const buffer = new ArrayBuffer(2400), view = new DataView(buffer);
        this.chunk.forEach((sample, i) => view.setInt16(i * 2, sample, true));
        this.port.postMessage(buffer, [buffer]); this.chunk = [];
      }
    }
    const consumed = Math.floor(this.position);
    this.samples.splice(0, consumed); this.position -= consumed;
    return true;
  }
}
registerProcessor("operra-pcm", OperraPCM);
