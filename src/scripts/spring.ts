// A spring stepped by hand: retarget it any time and the speed carries over. Shared by the contact record and the groove.
export const STEP = 1 / 120;

export class Spring {
  v = 0; to: number; k = 0; c = 0;
  constructor(public x: number, readonly unit: number) { this.to = x; }
  pull(to: number, k: number, c: number) { this.to = to; this.k = k; this.c = c; }
  step(h = STEP) { this.v += ((this.to - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; }
  get still() { return Math.abs(this.to - this.x) < this.unit && Math.abs(this.v) < this.unit * 10; }
  snap() { this.x = this.to; this.v = 0; }
}
