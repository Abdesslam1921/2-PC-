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

function setAiMeta(content: "enabled" | "disabled") {
  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="app-ai-features"]'
  );
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "app-ai-features";
    document.head.appendChild(meta);
  }
  meta.content = content;
}

afterEach(() => {
  cleanup();
  document.querySelector('meta[name="app-ai-features"]')?.remove();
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
});
