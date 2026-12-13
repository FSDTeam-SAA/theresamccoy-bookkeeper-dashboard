import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { api } from "@/lib/api";
import * as http from "@/lib/http";
import { downloadDocument } from "@/features/documents/api";
import { RealtimeContext } from "@/lib/realtime-status";
import { Inbox } from "./components/inbox";
import { messageKeys, POLL_CONNECTED_MS, THREAD_POLL_MS } from "./api";

jest.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated" }),
}));
jest.mock("next/image", () => ({
  __esModule: true,
  default: (p: { alt: string }) => <span role="img" aria-label={p.alt} />,
}));
jest.mock("@/features/account/api", () => ({
  useCurrentUser: () => ({ data: { _id: "me" } }),
}));
jest.mock("@/lib/api", () => ({
  api: { patch: jest.fn().mockResolvedValue({ data: {} }) },
}));
jest.mock("@/features/documents/api", () => ({
  ...jest.requireActual("@/features/documents/api"),
  downloadDocument: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/lib/http", () => ({
  ...jest.requireActual("@/lib/http"),
  getData: jest.fn(),
  sendData: jest.fn(),
}));
const getData = jest.mocked(http.getData);
const sendData = jest.mocked(http.sendData);

const inbox = {
  supportThread: {
    title: "Platform Support",
    lastMessage: {
      _id: "s9",
      text: "Welcome!",
      fromAdmin: true,
      senderId: "admin",
      createdAt: new Date().toISOString(),
    },
  },
  engagements: [
    {
      engagementId: "e1",
      projectTitle: "Cleanup",
      status: "active",
      otherParty: { _id: "biz", firstName: "Verde", lastName: "Co" },
      lastMessage: {
        _id: "m2",
        text: "Please send the bank file",
        senderId: "biz",
        createdAt: new Date().toISOString(),
      },
    },
  ],
};

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {ui}
    </QueryClientProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  window.matchMedia = jest.fn().mockReturnValue({ matches: true }) as never;
  Element.prototype.scrollIntoView = jest.fn();
  getData.mockImplementation(async (url: string) => {
    if (url === "/engagement/messages/inbox") return inbox as never;
    if (url === "/engagement/inbox/me")
      return [{ engagement: { _id: "e1" }, unreadCount: 2 }] as never;
    if (url === "/support/me/unread") return { unreadCount: 0 } as never;
    if (url === "/engagement/e1/messages")
      return [
        {
          _id: "m2",
          text: "Please send the bank file",
          senderId: "biz",
          createdAt: new Date().toISOString(),
        },
        {
          _id: "m1",
          text: "Sure thing",
          senderId: "me",
          createdAt: new Date().toISOString(),
          readAt: "x",
        },
      ] as never;
    if (url === "/support/me")
      return [
        {
          _id: "s9",
          text: "Welcome!",
          fromAdmin: true,
          senderId: "admin",
          createdAt: new Date().toISOString(),
        },
      ] as never;
    throw new Error(`unexpected ${url}`);
  });
});

it("lists support and project threads with unread markers", async () => {
  wrap(<Inbox />);
  expect(await screen.findByText("Verde Co")).toBeInTheDocument();
  expect(screen.getAllByText("Platform Support").length).toBeGreaterThan(0);
  expect(screen.getByText("2 unread")).toBeInTheDocument();
  expect(screen.getByText("Cleanup")).toBeInTheDocument();
});

it("shows a project thread oldest-first, marks incoming messages read, and sends", async () => {
  sendData.mockResolvedValue({});
  wrap(<Inbox conversationId="e1" />);
  const log = await screen.findByRole("log", {
    name: /Conversation with Verde Co/,
  });
  await waitFor(() => expect(log).toHaveTextContent("Sure thing"));
  const text = log.textContent ?? "";
  expect(text.indexOf("Sure thing")).toBeLessThan(
    text.indexOf("Please send the bank file"),
  );
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith("/engagement/e1/messages/read", {
      through: "m2",
    }),
  );

  fireEvent.change(screen.getByLabelText("Message Verde Co"), {
    target: { value: "Here it is" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await waitFor(() =>
    expect(sendData).toHaveBeenCalledWith("post", "/engagement/e1/messages", {
      text: "Here it is",
    }),
  );
});

it("uses the support endpoints for the Platform Support thread", async () => {
  sendData.mockResolvedValue({});
  wrap(<Inbox conversationId="support" />);
  expect(
    await screen.findByText("Welcome!", { selector: "p" }),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledWith("/support/me/read", {
      through: "s9",
    }),
  );
  fireEvent.change(screen.getByLabelText("Message Platform Support"), {
    target: { value: "Help" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  await waitFor(() =>
    expect(sendData).toHaveBeenCalledWith("post", "/support/me", {
      text: "Help",
    }),
  );
});

it("keeps the draft and shows an error when sending fails", async () => {
  sendData.mockRejectedValue(new Error("offline"));
  wrap(<Inbox conversationId="e1" />);
  const box = await screen.findByLabelText("Message Verde Co");
  fireEvent.change(box, { target: { value: "Hello" } });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  expect(await screen.findByRole("alert")).toBeInTheDocument();
  expect(box).toHaveValue("Hello");
});

describe("live updates and polling", () => {
  const intervalOf = (client: QueryClient, key: readonly unknown[]) =>
    client.getQueryCache().find({ queryKey: key })?.observers[0]?.options
      .refetchInterval;

  it.each([
    [false, THREAD_POLL_MS],
    [true, POLL_CONNECTED_MS],
  ])(
    "polls the thread slowly only while the socket is connected (%s)",
    async (connected, ms) => {
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      render(
        <QueryClientProvider client={client}>
          <RealtimeContext.Provider value={connected}>
            <Inbox conversationId="e1" />
          </RealtimeContext.Provider>
        </QueryClientProvider>,
      );
      await screen.findByText("Sure thing");
      expect(intervalOf(client, messageKeys.thread("e1"))).toBe(ms);
    },
  );
});

describe("load earlier messages", () => {
  const page = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => ({
      _id: `m${to - i}`,
      text: `msg ${to - i}`,
      senderId: "biz",
      createdAt: new Date().toISOString(),
      readAt: "x",
    }));

  it("prepends older pages with ?before=<oldest id> and hides the button at the end", async () => {
    const base = getData.getMockImplementation()!;
    getData.mockImplementation(async (url, config) => {
      if (url === "/engagement/e1/messages")
        return (config?.params?.before ? page(1, 3) : page(101, 150)) as never;
      return base(url, config);
    });
    wrap(<Inbox conversationId="e1" />);
    await screen.findByText("msg 150");
    expect(screen.queryByText("msg 3")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Load earlier messages" }),
    );
    await screen.findByText("msg 3");
    expect(getData).toHaveBeenCalledWith("/engagement/e1/messages", {
      params: { before: "m101" },
    });
    const text = screen.getByRole("log").textContent ?? "";
    expect(text.indexOf("msg 1")).toBeLessThan(text.indexOf("msg 150"));
    // The older page was short: nothing further to load.
    expect(
      screen.queryByRole("button", { name: "Load earlier messages" }),
    ).not.toBeInTheDocument();
  });

  it("does not offer the button for short threads", async () => {
    wrap(<Inbox conversationId="e1" />);
    await screen.findByText("Sure thing");
    expect(
      screen.queryByRole("button", { name: "Load earlier messages" }),
    ).not.toBeInTheDocument();
  });
});

describe("attachments", () => {
  const pick = (...files: File[]) =>
    fireEvent.change(screen.getByTestId("attach-input"), {
      target: { files },
    });
  const pdf = (name = "bank.pdf") =>
    new File(["x"], name, { type: "application/pdf" });

  it("uploads each file to the engagement, then sends their ids (text optional)", async () => {
    sendData.mockImplementation((async (_m: string, url: string) =>
      url === "/documents"
        ? { _id: `doc-${sendData.mock.calls.length}` }
        : {}) as never);
    wrap(<Inbox conversationId="e1" />);
    await screen.findByText("Sure thing");
    pick(pdf("a.pdf"), pdf("b.pdf"));
    expect(
      screen.getByRole("button", { name: "Remove a.pdf" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() =>
      expect(sendData).toHaveBeenCalledWith("post", "/engagement/e1/messages", {
        text: "",
        attachments: ["doc-1", "doc-2"],
      }),
    );
    const upload = sendData.mock.calls[0];
    expect(upload[1]).toBe("/documents");
    const form = upload[2] as FormData;
    expect(form.get("engagementId")).toBe("e1");
    expect((form.get("file") as File).name).toBe("a.pdf");
    // uploads happen before the message
    expect(sendData.mock.calls.at(-1)?.[1]).toBe("/engagement/e1/messages");
  });

  it("blocks sending when an upload fails and allows remove", async () => {
    sendData.mockRejectedValue(new Error("boom"));
    wrap(<Inbox conversationId="e1" />);
    await screen.findByText("Sure thing");
    pick(pdf());
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findAllByRole("alert")).not.toHaveLength(0);
    expect(sendData).toHaveBeenCalledTimes(1);
    expect(sendData).not.toHaveBeenCalledWith(
      "post",
      "/engagement/e1/messages",
      expect.anything(),
    );
    expect(
      screen.getByRole("button", { name: "Retry upload of bank.pdf" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove bank.pdf" }));
    expect(screen.queryByText("bank.pdf")).not.toBeInTheDocument();
  });

  it("limits a message to 5 files and rejects unsupported types", async () => {
    wrap(<Inbox conversationId="e1" />);
    await screen.findByText("Sure thing");
    pick(
      pdf("1.pdf"),
      pdf("2.pdf"),
      pdf("3.pdf"),
      pdf("4.pdf"),
      pdf("5.pdf"),
      pdf("6.pdf"),
    );
    expect(screen.getByRole("alert")).toHaveTextContent("up to 5 files");
    expect(screen.queryByText("6.pdf")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Attach files" })).toBeDisabled();
  });

  it("rejects unsupported file types", async () => {
    wrap(<Inbox conversationId="e1" />);
    await screen.findByText("Sure thing");
    pick(new File(["x"], "run.exe"));
    expect(screen.getByRole("alert")).toHaveTextContent("isn't supported");
  });

  it("keeps Platform Support text-only", async () => {
    wrap(<Inbox conversationId="support" />);
    await screen.findByLabelText("Message Platform Support");
    expect(
      screen.queryByRole("button", { name: "Attach files" }),
    ).not.toBeInTheDocument();
  });

  it("renders attachment chips and downloads through the vault helper", async () => {
    const base = getData.getMockImplementation()!;
    getData.mockImplementation(async (url, config) =>
      url === "/engagement/e1/messages"
        ? ([
            {
              _id: "m5",
              text: "",
              senderId: "biz",
              createdAt: new Date().toISOString(),
              readAt: "x",
              attachments: [
                {
                  _id: "d9",
                  title: "Bank file",
                  originalName: "bank.pdf",
                  mime: "application/pdf",
                  size: 2048,
                },
              ],
            },
          ] as never)
        : base(url, config),
    );
    wrap(<Inbox conversationId="e1" />);
    const chip = await screen.findByRole("button", {
      name: "Download bank.pdf, 2 KB",
    });
    fireEvent.click(chip);
    await waitFor(() =>
      expect(downloadDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          _id: "d9",
          latest: { originalName: "bank.pdf" },
        }),
      ),
    );
  });
});
