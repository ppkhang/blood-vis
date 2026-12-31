// Hands the raw sound to whoever holds the other end of the port it is given.
registerProcessor('tap', class extends AudioWorkletProcessor {
  buf = new Float32Array(2048); n = 0; to = null;
  constructor() { super(); this.port.onmessage = e => { this.to = e.data; }; }
  process([ins]) {
    if (!ins.length) return true;
    for (let i = 0; i < ins[0].length; i++) {
      this.buf[this.n++] = ins.length > 1 ? (ins[0][i] + ins[1][i]) / 2 : ins[0][i];
      if (this.n === 2048) { this.to?.postMessage(this.buf); this.n = 0; }
    }
    return true;
  }
});
