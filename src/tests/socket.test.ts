import { io } from "socket.io-client";
import { createRealtimeClient, getSocketOrigin } from "@/lib/socket";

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
const sockets: FakeSocket[] = [];
const ioMock = jest.mocked(io);

const flush = () => act(async () => {});
import { act } from "@testing-library/react";

function setup(tokens: (string | null)[], extra = {}) {
  const onEvent = jest.fn();
  const onStatusChange = jest.fn();
  let call = 0;
  const getToken = jest.fn(
    async () => tokens[Math.min(call++, tokens.length - 1)],
  );
  const client = createRealtimeClient({
    origin: "https://api.example.com",
    getToken,
    onEvent,
    onStatusChange,
    ...extra,
  });
  return { client, getToken, onEvent, onStatusChange };
}

beforeEach(() => {
  jest.useFakeTimers();
  sockets.length = 0;
  ioMock.mockReset();
  ioMock.mockImplementation((() => {
    const socket = new FakeSocket();
    sockets.push(socket);
    return socket;
  }) as never);
});
afterEach(() => jest.useRealTimers());

it("derives the socket origin from the API URL", () => {
  expect(getSocketOrigin("https://api.example.com/api/v1")).toBe(
    "https://api.example.com",
  );
  expect(getSocketOrigin("")).toBeNull();
});

it("connects over websocket with the access token in auth and reports status", async () => {
  const { client, onStatusChange } = setup(["tok-1"]);
  client.start();
  await flush();
  expect(ioMock).toHaveBeenCalledWith(
    "https://api.example.com",
    expect.objectContaining({
      auth: { token: "tok-1" },
      transports: ["websocket"],
    }),
  );
  act(() => sockets[0].fire("connect"));
  expect(onStatusChange).toHaveBeenLastCalledWith(true);
  client.stop();
  expect(sockets[0].disconnect).toHaveBeenCalled();
  expect(onStatusChange).toHaveBeenLastCalledWith(false);
});

it("does not connect without a token and retries later", async () => {
  const { client } = setup([null, "tok-2"]);
  client.start();
  await flush();
  expect(ioMock).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(1_000);
  });
  expect(ioMock).toHaveBeenCalledWith(
    "https://api.example.com",
    expect.objectContaining({ auth: { token: "tok-2" } }),
  );
  client.stop();
});

it("reconnects with a fresh token after unauthorized and after disconnect", async () => {
  const { client, getToken, onStatusChange } = setup(["old", "fresh", "newer"]);
  client.start();
  await flush();
  act(() => sockets[0].fire("connect"));
  // `unauthorized` is followed by the server closing the socket: one retry only.
  act(() => {
    sockets[0].fire("unauthorized");
    sockets[0].fire("disconnect");
  });
  expect(onStatusChange).toHaveBeenLastCalledWith(false);
  await act(async () => {
    jest.advanceTimersByTime(1_000);
  });
  expect(getToken).toHaveBeenCalledTimes(2);
  expect(ioMock).toHaveBeenLastCalledWith(
    "https://api.example.com",
    expect.objectContaining({ auth: { token: "fresh" } }),
  );
  act(() => sockets[1].fire("connect"));
  act(() => sockets[1].fire("disconnect", "io server disconnect"));
  await act(async () => {
    jest.advanceTimersByTime(1_000);
  });
  expect(ioMock).toHaveBeenLastCalledWith(
    "https://api.example.com",
    expect.objectContaining({ auth: { token: "newer" } }),
  );
  client.stop();
});

it("backs off exponentially (capped) and gives up after repeated failures", async () => {
  const { client } = setup(["t"], {
    baseDelayMs: 100,
    maxDelayMs: 300,
    maxAttempts: 3,
  });
  client.start();
  await flush();
  act(() => sockets[0].fire("connect_error"));
  await act(async () => {
    jest.advanceTimersByTime(99);
  });
  expect(sockets).toHaveLength(1);
  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(sockets).toHaveLength(2);
  act(() => sockets[1].fire("connect_error")); // 200 ms
  await act(async () => {
    jest.advanceTimersByTime(200);
  });
  expect(sockets).toHaveLength(3);
  act(() => sockets[2].fire("connect_error")); // capped at 300 ms
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(sockets).toHaveLength(4);
  act(() => sockets[3].fire("connect_error")); // third retry used: stop
  await act(async () => {
    jest.advanceTimersByTime(60_000);
  });
  expect(sockets).toHaveLength(4);
});

it("forwards server events and never emits", async () => {
  const { client, onEvent } = setup(["t"]);
  client.start();
  await flush();
  act(() => {
    sockets[0].fire("message", { engagementId: "e1" });
    sockets[0].fire("support", { userId: "u1" });
  });
  expect(onEvent).toHaveBeenCalledWith("message", { engagementId: "e1" });
  expect(onEvent).toHaveBeenCalledWith("support", { userId: "u1" });
  expect(sockets[0]).not.toHaveProperty("emit");
  client.stop();
  act(() => sockets[0].fire("message", { engagementId: "late" }));
  expect(onEvent).toHaveBeenCalledTimes(2);
});

it("stays closed after too_many_connections", async () => {
  const { client } = setup(["t"]);
  client.start();
  await flush();
  act(() => {
    sockets[0].fire("too_many_connections");
    sockets[0].fire("disconnect");
  });
  await act(async () => {
    jest.advanceTimersByTime(120_000);
  });
  expect(sockets).toHaveLength(1);
});
