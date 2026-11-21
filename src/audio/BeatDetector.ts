export class BeatDetector {
  private history: number[] = [];
  private readonly historySize = 43; // ~700ms at 60fps
  private readonly threshold = 1.5;
  private readonly cooldownMs = 300;
  private lastBeatTime = 0;

  detect(bassEnergy: number, now: number): boolean {
    this.history.push(bassEnergy);
    if (this.history.length > this.historySize) {
      this.history.shift();
    }

    if (this.history.length < this.historySize) {
      return false;
    }

    const avg = this.history.reduce((a, b) => a + b, 0) / this.history.length;
    const isBeat = bassEnergy > avg * this.threshold;
    const cooldownElapsed = now - this.lastBeatTime >= this.cooldownMs;

    if (isBeat && cooldownElapsed) {
      this.lastBeatTime = now;
      return true;
    }

    return false;
  }

  reset(): void {
    this.history = [];
    this.lastBeatTime = 0;
  }
}
