import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { api } from "@/lib/api";
import * as http from "@/lib/http";
import { Inbox } from "./components/inbox";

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
