// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AiFeatureGate } from "./AiFeatureGate";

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
  document
    .querySelector('meta[name="app-ai-features"]')
    ?.remove();
});

describe("AiFeatureGate", () => {
  it("renders children when AI is enabled or no flag is injected", () => {
    const { rerender } = render(
      <AiFeatureGate>
        <div>محتوى AI</div>
      </AiFeatureGate>
    );
    expect(screen.getByText("محتوى AI")).toBeTruthy();

    setAiMeta("enabled");
    rerender(
      <AiFeatureGate>
        <div>محتوى AI</div>
      </AiFeatureGate>
    );
    expect(screen.getByText("محتوى AI")).toBeTruthy();
  });

  it("blocks children and shows an Arabic disabled state when AI is off", () => {
    setAiMeta("disabled");
    render(
      <AiFeatureGate>
        <div>محتوى AI</div>
      </AiFeatureGate>
    );
    expect(screen.queryByText("محتوى AI")).toBeNull();
    expect(screen.getByTestId("ai-features-disabled").textContent).toContain(
      "ميزات الذكاء الاصطناعي معطلة حاليًا"
    );
  });
});
