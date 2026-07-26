import type { TelemetryEvent, TelemetryEventType } from '../../contracts';

export const TELEMETRY_KEY = 'pose-canvas.telemetry.v1';

export interface TelemetryOptions {
  consented?: boolean;
  includePromptText?: boolean;
  storage?: Pick<Storage, 'setItem'>;
  now?: () => number;
  sessionId?: string;
}

export interface SessionSummary {
  sessionId: string;
  eventCount: number;
  durationMs: number;
  counts: Partial<Record<TelemetryEventType, number>>;
}

export class TelemetryRecorder {
  private events: TelemetryEvent[] = [];
  private consented: boolean;
  private includePromptText: boolean;
  private readonly storage?: Pick<Storage, 'setItem'>;
  private readonly now: () => number;
  readonly sessionId: string;

  constructor(options: TelemetryOptions = {}) {
    this.consented = options.consented ?? false;
    this.includePromptText = options.includePromptText ?? false;
    this.storage = options.storage;
    this.now = options.now ?? Date.now;
    this.sessionId = options.sessionId ?? crypto.randomUUID();
  }

  setConsent(consented: boolean, includePromptText = false): void {
    this.consented = consented;
    this.includePromptText = consented && includePromptText;
    if (!consented) this.events = [];
  }

  record(
    type: TelemetryEventType,
    payload: Record<string, boolean | number | string | null> = {},
  ): TelemetryEvent | null {
    if (!this.consented) return null;
    const filteredPayload = { ...payload };
    if (!this.includePromptText) delete filteredPayload.prompt;
    const event: TelemetryEvent = {
      sessionId: this.sessionId,
      sequence: this.events.length + 1,
      at: this.now(),
      type,
      payload: filteredPayload,
    };
    this.events.push(event);
    this.backup();
    return event;
  }

  getEvents(): readonly TelemetryEvent[] {
    return [...this.events];
  }

  summary(): SessionSummary {
    const counts: SessionSummary['counts'] = {};
    for (const event of this.events)
      counts[event.type] = (counts[event.type] ?? 0) + 1;
    const first = this.events[0]?.at ?? 0;
    const last = this.events.at(-1)?.at ?? first;
    return {
      sessionId: this.sessionId,
      eventCount: this.events.length,
      durationMs: last - first,
      counts,
    };
  }

  toJSON(): string {
    return JSON.stringify(
      { summary: this.summary(), events: this.events },
      null,
      2,
    );
  }

  toCSV(): string {
    const rows = [['sessionId', 'sequence', 'at', 'type', 'payload']];
    for (const event of this.events) {
      rows.push([
        event.sessionId,
        String(event.sequence),
        String(event.at),
        event.type,
        JSON.stringify(event.payload),
      ]);
    }
    return rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  }

  private backup(): void {
    try {
      this.storage?.setItem(TELEMETRY_KEY, JSON.stringify(this.events));
    } catch {
      // Logging must never make the editor unusable when storage is unavailable.
    }
  }
}

function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export interface IdleTracker {
  activity(): void;
  stop(): void;
}

export function startIdleTracking(
  recorder: TelemetryRecorder,
  target: Pick<
    EventTarget,
    'addEventListener' | 'removeEventListener'
  > = window,
  idleMs = 5000,
): IdleTracker {
  let timer: ReturnType<typeof setTimeout>;
  let idleSince: number | null = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      idleSince = Date.now();
      recorder.record('idleStarted');
    }, idleMs);
  };
  const activity = () => {
    if (idleSince !== null) {
      recorder.record('idleEnded', { durationMs: Date.now() - idleSince });
      idleSince = null;
    }
    schedule();
  };
  target.addEventListener('pointerdown', activity);
  target.addEventListener('keydown', activity);
  schedule();
  return {
    activity,
    stop() {
      clearTimeout(timer);
      target.removeEventListener('pointerdown', activity);
      target.removeEventListener('keydown', activity);
    },
  };
}
