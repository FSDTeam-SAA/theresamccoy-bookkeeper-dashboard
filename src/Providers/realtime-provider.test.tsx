import { act, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { getSession, useSession } from "next-auth/react";
import { io } from "socket.io-client";
import { useRealtimeConnected } from "@/lib/realtime-status";
import { queryKeys } from "@/lib/query-keys";
import { messageKeys } from "@/features/messages/api";
import { requestKeys } from "@/features/interviews/api";
import {
  createEventHandler,
  INVALIDATE_DEBOUNCE_MS,
  RealtimeProvider,
} from "./realtime-provider";

type Handler = (...args: unknown[]) => void;
class FakeSocket {
  handlers = new Map<string, Handler[]>();
  disconnect = jest.fn();
  on(event: string, fn: Handler) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), fn]);
    return this;
  }
  fire(event: string, ...args: unknown[]) {
    for (const fn of this.handlers.get(event) ?? []) fn(...args);
  }
}
jest.mock("socket.io-client", () => ({ io: jest.fn() }));
jest.mock("next-auth/react", () => ({
  useSession: jest.fn(),
  getSession: jest.fn(),
}));
const sockets: FakeSocket[] = [];

function Probe() {
  return <p>{useRealtimeConnected() ? "live" : "offline"}</p>;
}
const mount = (client: QueryClient) =>
  render(
    <QueryClientProvider client={client}>
      <RealtimeProvider>
        <Probe />
      </RealtimeProvider>
    </QueryClientProvider>,
  );
const flush = () => act(async () => {});

beforeEach(() => {
  jest.clearAllMocks();
  process.env.NEXT_PUBLIC_API_URL = "https://api.example.com/api/v1";
  sockets.length = 0;
  jest.mocked(io).mockImplementation((() => {
    const s = new FakeSocket();
    sockets.push(s);
    return s;
  }) as never);
  jest.mocked(getSession).mockResolvedValue({ accessToken: "tok" } as never);
});
afterEach(() => jest.useRealTimers());

describe("RealtimeProvider", () => {
  it("does not connect while signed out", async () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: "unauthenticated" } as never);
    mount(new QueryClient());
    await flush();
    expect(io).not.toHaveBeenCalled();
    expect(screen.getByText("offline")).toBeInTheDocument();
  });

  it("connects once authenticated with the token in auth, exposes status, disconnects on unmount", async () => {
    jest
      .mocked(useSession)
      .mockReturnValue({ status: "authenticated" } as never);
    const view = mount(new QueryClient());
    await flush();
    expect(io).toHaveBeenCalledWith(
      "https://api.example.com",
      expect.objectContaining({
        auth: { token: "tok" },
        transports: ["websocket"],
      }),
    );
    act(() => sockets[0].fire("connect"));
    expect(screen.getByText("live")).toBeInTheDocument();
    view.unmount();
    expect(sockets[0].disconnect).toHaveBeenCalled();
  });

  it("reconnects with a fresh token after unauthorized", async () => {
    jest.useFakeTimers();
    jest
      .mocked(useSession)
      .mockReturnValue({ status: "authenticated" } as never);
    mount(new QueryClient());
    await flush();
    jest
      .mocked(getSession)
      .mockResolvedValue({ accessToken: "tok-2" } as never);
    act(() => sockets[0].fire("unauthorized"));
    await act(async () => {
      jest.advanceTimersByTime(1_000);
    });
    expect(jest.mocked(io).mock.calls[1][1]).toEqual(
      expect.objectContaining({ auth: { token: "tok-2" } }),
    );
  });

  it("does not connect when the session carries a refresh error", async () => {
    jest.useFakeTimers();
    jest
      .mocked(useSession)
      .mockReturnValue({ status: "authenticated" } as never);
    jest
      .mocked(getSession)
      .mockResolvedValue({
        accessToken: "",
        error: "RefreshAccessTokenError",
      } as never);
    mount(new QueryClient());
    await flush();
    expect(io).not.toHaveBeenCalled();
  });
});

describe("event handling", () => {
  const setup = () => {
    jest.useFakeTimers();
    const client = new QueryClient();
    const spy = jest.spyOn(client, "invalidateQueries");
    const events = createEventHandler(client);
    const keys = () => spy.mock.calls.map((c) => c[0]?.queryKey);
    const settle = () =>
      act(() => void jest.advanceTimersByTime(INVALIDATE_DEBOUNCE_MS));
    return { client, events, keys, settle };
  };

  it("notification bumps unread, prepends to a cached list and invalidates notifications", () => {
    const { client, events, keys, settle } = setup();
    client.setQueryData(queryKeys.notificationsUnread, 2);
    client.setQueryData(queryKeys.notifications, {
      data: [],
      meta: { page: 1, limit: 20, total: 0, unread: 2 },
    });
    events.handle("notification", { _id: "n9", title: "Hi" });
    expect(client.getQueryData(queryKeys.notificationsUnread)).toBe(3);
    expect(
      (
        client.getQueryData(queryKeys.notifications) as {
          data: { _id: string }[];
        }
      ).data[0]._id,
    ).toBe("n9");
    settle();
    expect(keys()).toEqual([queryKeys.notificationsAll]);
  });

  it("message invalidates that thread, the inbox and unread counts", () => {
    const { events, keys, settle } = setup();
    events.handle("message", { engagementId: "e1" });
    settle();
    expect(keys()).toEqual([
      messageKeys.thread("e1"),
      messageKeys.inbox,
      messageKeys.unread,
    ]);
  });

  it("support invalidates the support thread, inbox and support unread", () => {
    const { events, keys, settle } = setup();
    events.handle("support", { userId: "u1" });
    settle();
    expect(keys()).toEqual([
      messageKeys.thread("support"),
      messageKeys.inbox,
      messageKeys.supportUnread,
    ]);
  });

  it("engagement invalidates engagement/contract queries and the dashboard", () => {
    const { events, keys, settle } = setup();
    events.handle("engagement", {
      engagementId: "e1",
      kind: "engagement.signed",
    });
    settle();
    expect(keys()).toEqual(
      expect.arrayContaining([requestKeys.all, ["dashboard", "bookkeeper"]]),
    );
  });

  it("debounces bursts into one invalidation per query", () => {
    const { events, keys, settle } = setup();
    for (let i = 0; i < 5; i++)
      events.handle("message", { engagementId: "e1" });
    expect(keys()).toHaveLength(0);
    settle();
    expect(keys()).toHaveLength(3);
  });
});
