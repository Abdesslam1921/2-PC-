// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FloatingChatbot from "./FloatingChatbot";

const sent = vi.fn();
const sentOwner = vi.fn();

vi.mock("@/components/AIChatBox", () => ({
  AIChatBox: ({
    messages,
    onSendMessage,
    placeholder,
  }: {
    messages: Array<{ role: string; content: string }>;
    onSendMessage: (content: string) => void;
    placeholder?: string;
  }) => {
    const [value, setValue] = useState("");
    return (
      <div>
        {messages.map((message, index) => (
          <p key={index}>{message.content}</p>
        ))}
        <textarea
          placeholder={placeholder}
          value={value}
          onChange={event => setValue(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              const content = value.trim();
              if (!content) return;
              onSendMessage(content);
              setValue("");
            }
          }}
        />
      </div>
    );
  },
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    chatbot: {
      owner: {
        useMutation: (options: { onSuccess: (content: string) => void }) => ({
          mutate: (input: unknown) => {
            sentOwner(input);
            options.onSuccess("بيانات الربحية متاحة من لوحة المتجر.");
          },
          isPending: false,
        }),
      },
      buyer: {
        useMutation: (options: { onSuccess: (content: string) => void }) => ({
          mutate: (input: unknown) => {
            sent(input);
            options.onSuccess("يمكنني مساعدتك في معرفة المنتجات المتوفرة.");
          },
          isPending: false,
        }),
      },
    },
  },
}));

function setMeta(name: string, content: "enabled" | "disabled") {
  let meta = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = name;
    document.head.appendChild(meta);
  }
  meta.content = content;
}

function setAiMeta(content: "enabled" | "disabled") {
  setMeta("app-ai-features", content);
}

afterEach(() => {
  cleanup();
  document.querySelector('meta[name="app-ai-features"]')?.remove();
  document.querySelector('meta[name="app-buyer-chat"]')?.remove();
});

describe("FloatingChatbot", () => {
  it("hides the chatbot entirely when AI is disabled", () => {
    setAiMeta("disabled");
    const { container } = render(<FloatingChatbot audience="buyer" />);
    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("button", { name: "فتح الشاتبوت" })).toBeNull();
  });

  it("opens the buyer assistant and sends a conversation message", async () => {
    render(<FloatingChatbot audience="buyer" />);
    fireEvent.click(screen.getByRole("button", { name: "فتح الشاتبوت" }));
    expect(screen.getByText("مساعد التسوق")).toBeTruthy();
    const input = await screen.findByPlaceholderText(
      "اكتب سؤالك عن المنتجات..."
    );
    fireEvent.change(input, { target: { value: "هل يوجد منتج متوفر؟" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(sent).toHaveBeenCalledWith({
      messages: expect.arrayContaining([
        { role: "user", content: "هل يوجد منتج متوفر؟" },
      ]),
    });
    expect(
      screen.getByText("يمكنني مساعدتك في معرفة المنتجات المتوفرة.")
    ).toBeTruthy();
  });

  it("opens the owner assistant with the management context", async () => {
    render(<FloatingChatbot audience="owner" />);
    fireEvent.click(screen.getByRole("button", { name: "فتح الشاتبوت" }));
    expect(screen.getByText("مساعد صاحب المتجر")).toBeTruthy();
    const input = await screen.findByPlaceholderText(
      "اسأل عن إدارة متجرك..."
    );
    fireEvent.change(input, { target: { value: "ما حالة الربحية؟" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });
    expect(sentOwner).toHaveBeenCalledWith({
      messages: expect.arrayContaining([
        { role: "user", content: "ما حالة الربحية؟" },
      ]),
    });
    expect(
      screen.getByText("بيانات الربحية متاحة من لوحة المتجر.")
    ).toBeTruthy();
  });

  it("hides the compact floating toggle on mobile when open so it cannot overlap the send button", async () => {
    render(
      <FloatingChatbot
        audience="buyer"
        variant="compact"
        positionClassName="bottom-[92px] left-3 lg:bottom-5 lg:left-5"
      />
    );

    const openBtn = screen.getByRole("button", { name: "فتح الشاتبوت" });
    expect(openBtn.className).toContain("grid");
    expect(openBtn.className).not.toContain("hidden lg:grid");

    fireEvent.click(openBtn);
    await screen.findByPlaceholderText("اكتب سؤالك عن المنتجات...");

    const closeButtons = screen.getAllByRole("button", {
      name: "إغلاق الشاتبوت",
    });
    expect(closeButtons).toHaveLength(2);
    expect(closeButtons[1].className).toContain("hidden lg:grid");

    fireEvent.click(closeButtons[0]);
    const restoredOpenBtn = screen.getByRole("button", {
      name: "فتح الشاتبوت",
    });
    expect(restoredOpenBtn.className).not.toContain("hidden lg:grid");
  });

  it("hides only buyer chat when app-buyer-chat is disabled while keeping owner chat enabled", () => {
    setAiMeta("enabled");
    setMeta("app-buyer-chat", "disabled");

    const buyerDefault = render(<FloatingChatbot audience="buyer" />);
    expect(buyerDefault.container.innerHTML).toBe("");
    buyerDefault.unmount();

    const buyerCompact = render(
      <FloatingChatbot audience="buyer" variant="compact" />
    );
    expect(buyerCompact.container.innerHTML).toBe("");
    buyerCompact.unmount();

    render(<FloatingChatbot audience="owner" />);
    expect(screen.getByRole("button", { name: "فتح الشاتبوت" })).toBeTruthy();
  });

  it("renders buyer chat when both app-ai-features and app-buyer-chat are enabled", async () => {
    setAiMeta("enabled");
    setMeta("app-buyer-chat", "enabled");

    render(<FloatingChatbot audience="buyer" variant="compact" />);
    fireEvent.click(screen.getByRole("button", { name: "فتح الشاتبوت" }));
    expect(
      await screen.findByPlaceholderText("اكتب سؤالك عن المنتجات...")
    ).toBeTruthy();
  });

  it("hides the redundant floating toggle on default buyer chat when open while keeping owner toggle visible", async () => {
    const buyer = render(<FloatingChatbot audience="buyer" />);
    const buyerOpenBtn = screen.getByRole("button", { name: "فتح الشاتبوت" });
    expect(buyerOpenBtn.className).toContain("grid");
    expect(buyerOpenBtn.className).not.toContain("hidden");

    fireEvent.click(buyerOpenBtn);
    await screen.findByPlaceholderText("اكتب سؤالك عن المنتجات...");

    const buyerCloseButtons = screen.getAllByRole("button", {
      name: "إغلاق الشاتبوت",
    });
    expect(buyerCloseButtons).toHaveLength(2);
    expect(buyerCloseButtons[0].className).not.toContain("hidden");
    expect(buyerCloseButtons[1].className).toContain("hidden");
    expect(buyerCloseButtons[1].className).not.toContain("grid");

    fireEvent.click(buyerCloseButtons[0]);
    const buyerRestored = screen.getByRole("button", { name: "فتح الشاتبوت" });
    expect(buyerRestored.className).toContain("grid");
    expect(buyerRestored.className).not.toContain("hidden");
    buyer.unmount();

    render(<FloatingChatbot audience="owner" />);
    fireEvent.click(screen.getByRole("button", { name: "فتح الشاتبوت" }));
    await screen.findByPlaceholderText("اسأل عن إدارة متجرك...");

    const ownerCloseButtons = screen.getAllByRole("button", {
      name: "إغلاق الشاتبوت",
    });
    expect(ownerCloseButtons).toHaveLength(2);
    expect(ownerCloseButtons[1].className).toContain("grid");
    expect(ownerCloseButtons[1].className).not.toContain("hidden");
  });});
