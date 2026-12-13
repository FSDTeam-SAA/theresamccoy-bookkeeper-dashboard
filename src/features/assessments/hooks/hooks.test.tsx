import { act, renderHook } from "@testing-library/react";
import * as http from "@/lib/http";
import { withClockOffset } from "../api";
import { formatRemaining, useCountdown } from "./use-countdown";
import {
  INTEGRITY_FLUSH_MS,
  useIntegrityMonitor,
} from "./use-integrity-monitor";

jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  sendData: jest.fn(),
}));
const sendData = jest.mocked(http.sendData);

const T0 = Date.parse("2026-12-13T10:00:00.000Z");

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  sendData.mockReset();
  sendData.mockResolvedValue({ recorded: 1, flagged: false } as never);
});
afterEach(() => jest.useRealTimers());

describe("useCountdown", () => {
  it("corrects for a fast server clock and fires onExpire once", () => {
    // The server is 60 s ahead of this browser.
    const { clockOffsetMs } = withClockOffset({
      serverNow: new Date(T0 + 60_000).toISOString(),
    });
    expect(clockOffsetMs).toBe(60_000);
    const onExpire = jest.fn();
    const deadline = new Date(T0 + 3 * 60_000).toISOString();
    const { result } = renderHook(() =>
      useCountdown(deadline, clockOffsetMs, onExpire),
    );
    // 3 min by the server deadline, minus the 1 min skew.
    expect(result.current.remainingMs).toBe(120_000);
    expect(formatRemaining(result.current.remainingMs!)).toBe("2:00");

    act(() => jest.advanceTimersByTime(119_000));
    expect(result.current.remainingMs).toBe(1_000);
    expect(onExpire).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(1_000));
    expect(result.current).toEqual({ remainingMs: 0, expired: true });
    expect(onExpire).toHaveBeenCalledTimes(1);

    act(() => jest.advanceTimersByTime(10_000));
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("expires immediately for a deadline already past", () => {
    const onExpire = jest.fn();
    renderHook(() =>
      useCountdown(new Date(T0 - 5_000).toISOString(), 0, onExpire),
    );
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("has nothing to count without a deadline", () => {
    const onExpire = jest.fn();
    const { result } = renderHook(() => useCountdown(null, 0, onExpire));
    act(() => jest.advanceTimersByTime(60_000));
    expect(result.current).toEqual({ remainingMs: null, expired: false });
    expect(onExpire).not.toHaveBeenCalled();
  });

  it("formats hours", () => {
    expect(formatRemaining(3_909_000)).toBe("1:05:09");
  });
});

describe("useIntegrityMonitor", () => {
  const sent = () =>
    sendData.mock.calls.map(
      ([, url, body]) =>
        [url, (body as { events: { type: string }[] }).events] as const,
    );

  it("batches events and flushes every 5 s", () => {
    renderHook(() => useIntegrityMonitor("sub1", true));
    act(() => {
      document.dispatchEvent(new Event("copy"));
      document.dispatchEvent(new Event("paste"));
      window.dispatchEvent(new Event("blur"));
      document.dispatchEvent(new Event("contextmenu"));
    });
    expect(sendData).not.toHaveBeenCalled();

    act(() => jest.advanceTimersByTime(INTEGRITY_FLUSH_MS));
    expect(sent()).toEqual([
      [
        "/applications/sub1/integrity",
        [
          { type: "copy", at: new Date(T0).toISOString() },
          { type: "paste", at: new Date(T0).toISOString() },
          { type: "window_blur", at: new Date(T0).toISOString() },
          { type: "context_menu", at: new Date(T0).toISOString() },
        ],
      ],
    ]);

    // Nothing new, nothing sent.
    act(() => jest.advanceTimersByTime(INTEGRITY_FLUSH_MS));
    expect(sendData).toHaveBeenCalledTimes(1);
  });

  it("records hidden tabs and leaving full screen only", () => {
    renderHook(() => useIntegrityMonitor("sub1", true));
    const visibility = jest.spyOn(document, "visibilityState", "get");
    act(() => {
      visibility.mockReturnValue("visible");
      document.dispatchEvent(new Event("visibilitychange"));
      visibility.mockReturnValue("hidden");
      document.dispatchEvent(new Event("visibilitychange"));
      // jsdom has no element in full screen, so this is an exit.
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    visibility.mockRestore();
    act(() => jest.advanceTimersByTime(INTEGRITY_FLUSH_MS));
    expect(sent()[0][1].map((e) => e.type)).toEqual([
      "tab_hidden",
      "fullscreen_exit",
    ]);
  });

  it("sends at most 50 events per call", async () => {
    renderHook(() => useIntegrityMonitor("sub1", true));
    act(() => {
      for (let i = 0; i < 120; i++) document.dispatchEvent(new Event("copy"));
    });
    // Chunks go out one after another; the async advance lets each resolve.
    await act(() => jest.advanceTimersByTimeAsync(INTEGRITY_FLUSH_MS));
    expect(sent().map(([, events]) => events.length)).toEqual([50, 50, 20]);
  });

  it("flushes on unmount and on pagehide, and swallows failures", async () => {
    sendData.mockRejectedValue(new Error("offline"));
    const { unmount } = renderHook(() => useIntegrityMonitor("sub1", true));
    act(() => {
      document.dispatchEvent(new Event("copy"));
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(sendData).toHaveBeenCalledTimes(1);

    act(() => document.dispatchEvent(new Event("paste")));
    unmount();
    expect(sendData).toHaveBeenCalledTimes(2);
    expect(sent()[1][1].map((e) => e.type)).toEqual(["paste"]);
    // Listeners are gone after unmount.
    document.dispatchEvent(new Event("copy"));
    await act(async () => jest.advanceTimersByTime(INTEGRITY_FLUSH_MS * 2));
    expect(sendData).toHaveBeenCalledTimes(2);
  });

  it("does nothing while disabled", () => {
    renderHook(() => useIntegrityMonitor("sub1", false));
    act(() => {
      document.dispatchEvent(new Event("copy"));
      jest.advanceTimersByTime(INTEGRITY_FLUSH_MS);
    });
    expect(sendData).not.toHaveBeenCalled();
  });
});
