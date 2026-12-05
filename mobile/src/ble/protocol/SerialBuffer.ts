/** Diagnostic serial framing; never interprets frames as hardware events. */
export class SerialBuffer {
  private pending: number[] = [];
  private discarding = false;
  constructor(private readonly delimiter: Uint8Array, private readonly maxBytes = 4096) {
    if (!delimiter.length || delimiter.length > 8 || maxBytes < delimiter.length) {
      throw new Error('Delimitatore richiesto (1–8 byte).');
    }
  }
  reset() { this.pending = []; this.discarding = false; }
  push(chunk: Uint8Array): { frames: Uint8Array[]; overflow: number; buffered: number } {
    const frames: Uint8Array[] = [];
    let overflow = 0;
    for (const byte of chunk) {
      this.pending.push(byte);
      const ends = this.pending.length >= this.delimiter.length && this.delimiter.every(
        (value, index) => this.pending[this.pending.length - this.delimiter.length + index] === value,
      );
      if (ends) {
        if (!this.discarding) frames.push(Uint8Array.from(this.pending.slice(0, -this.delimiter.length)));
        this.reset();
      } else if (!this.discarding && this.pending.length > this.maxBytes + this.delimiter.length - 1) {
        overflow++;
        this.discarding = true;
        this.pending = this.pending.slice(-(this.delimiter.length - 1 || 1));
      } else if (this.discarding) {
        this.pending = this.pending.slice(-(this.delimiter.length - 1 || 1));
      }
    }
    return { frames, overflow, buffered: this.discarding ? 0 : this.pending.length };
  }
}
