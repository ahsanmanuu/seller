import { EventEmitter } from "events";
import { v4 as uuidv4 } from "uuid";

export interface SystemEvent<T = any> {
  id: string;
  topic: string;
  payload: T;
  source: string;
  timestamp: string;
  metadata?: Record<string, any>;
}

export type EventHandler<T = any> = (event: SystemEvent<T>) => Promise<void> | void;

export class EventBus {
  private emitter: EventEmitter;
  private eventLog: SystemEvent[] = [];
  private maxLogSize = 200;

  constructor() {
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(50);
  }

  public async publish<T>(topic: string, payload: T, source = "system"): Promise<SystemEvent<T>> {
    const event: SystemEvent<T> = {
      id: "evt_" + uuidv4().substring(0, 8),
      topic,
      payload,
      source,
      timestamp: new Date().toISOString(),
    };

    // Store in circular buffer for live stream inspector / Redis terminal view
    this.eventLog.unshift(event);
    if (this.eventLog.length > this.maxLogSize) {
      this.eventLog.pop();
    }

    // Emit event asynchronously
    setImmediate(() => {
      this.emitter.emit(topic, event);
      this.emitter.emit("*", event); // Wildcard subscriber for audit/terminal stream
    });

    return event;
  }

  public subscribe<T = any>(topic: string, handler: EventHandler<T>): void {
    this.emitter.on(topic, handler);
  }

  public getRecentEvents(limit = 50): SystemEvent[] {
    return this.eventLog.slice(0, limit);
  }
}

export const eventBus = new EventBus();

