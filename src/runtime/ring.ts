/** Fixed-capacity ring buffer; toArray() returns oldest → newest. */
export class Ring<T> {
  private buf: T[] = [];
  private start = 0;
  constructor(readonly capacity: number) {}

  push(v: T): void {
    if (this.buf.length < this.capacity) this.buf.push(v);
    else {
      this.buf[this.start] = v;
      this.start = (this.start + 1) % this.capacity;
    }
  }

  get length(): number {
    return this.buf.length;
  }

  toArray(): T[] {
    return [...this.buf.slice(this.start), ...this.buf.slice(0, this.start)];
  }
}
