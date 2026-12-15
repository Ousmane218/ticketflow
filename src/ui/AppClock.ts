/**
 * Abstraction for obtaining the current timestamp.
 * Injected into UI screens so every service call uses a single consistent clock.
 */
export interface Clock {
  now(): Date
}

export type ClockUpdateResult =
  | { ok: true; currentTime: Date }
  | { ok: false; reason: string }

/**
 * Shared application clock supporting live system time by default
 * and explicit forward-only simulated time for academic demonstrations.
 *
 * Backward simulated jumps are rejected to avoid inconsistent states
 * with mutable in-memory domain objects (tickets, seats, concerts).
 */
export class AppClock implements Clock {
  private simulatedTime: Date | null = null

  public now(): Date {
    if (this.simulatedTime !== null) {
      return new Date(this.simulatedTime.getTime())
    }
    return new Date()
  }

  public isSimulated(): boolean {
    return this.simulatedTime !== null
  }

  public getSimulatedTime(): Date | null {
    return this.simulatedTime ? new Date(this.simulatedTime.getTime()) : null
  }

  public setSimulatedTime(target: Date): ClockUpdateResult {
    if (!(target instanceof Date) || !Number.isFinite(target.getTime())) {
      return {
        ok: false,
        reason: 'Please provide a valid date and time.',
      }
    }

    const current = this.now()
    if (target.getTime() < current.getTime()) {
      return {
        ok: false,
        reason:
          'Backward time jumps are blocked to keep in-memory ticket and concert states consistent. Use "Reset Demo & Live Time" to restart.',
      }
    }

    this.simulatedTime = new Date(target.getTime())
    return {
      ok: true,
      currentTime: this.now(),
    }
  }

  public resetToLive(): void {
    this.simulatedTime = null
  }
}
