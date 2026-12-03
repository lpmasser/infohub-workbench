import { afterEach, expect, it, vi } from "vitest";
import { WebApi } from "$lib/shared/adapters/web/web_api";
import { WebEvents } from "$lib/shared/adapters/web/web_events";

class FakeEventSource {
  static readonly CLOSED = 2;
  static instances: FakeEventSource[] = [];
  readonly url: string;
  readyState = 0;
  closed = false;

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  addEventListener() {}
  close() {
    this.closed = true;
    this.readyState = FakeEventSource.CLOSED;
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeEventSource.instances = [];
});

it("signing in again replaces the event connection so listeners rebuild from a fresh snapshot", () => {
  vi.stubGlobal("EventSource", FakeEventSource);
  const api = new WebApi(vi.fn() as unknown as typeof fetch);
  const events = new WebEvents(api);
  const stop = events.subscribe(() => {});

  expect(FakeEventSource.instances).toHaveLength(1);
  const first = FakeEventSource.instances[0];

  events.resume();

  expect(first?.closed).toBe(true);
  expect(FakeEventSource.instances).toHaveLength(2);
  expect(FakeEventSource.instances[1]).not.toBe(first);
  stop();
});
