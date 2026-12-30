/* @vitest-environment jsdom */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SharkCodExitPopup,
  type SharkCodExitPopupHandle,
} from "./SharkCodExitPopup";

const mocks = vi.hoisted(() => ({
  settings: undefined as
    | undefined
    | {
        id: number;
        ownerId: number;
        enabled: boolean;
        title: string;
        descriptionBefore: string;
        descriptionAfter: string;
        buttonText: string;
        discountPercent: number;
        targetMode: "all" | "product" | "landing";
        targetProductId: number | null;
        targetLandingPageId: number | null;
      },
  trackMutate: vi.fn(),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    sharkCod: {
      publicSettings: {
        useQuery: () => ({ data: mocks.settings, isLoading: false }),
      },
      track: {
        useMutation: () => ({ mutate: mocks.trackMutate }),
      },
    },
  },
}));

const activeSettings = {
  id: 1,
  ownerId: 10,
  enabled: true,
  title: "انتظر لحظة!",
  descriptionBefore: "احصل على خصم خاص الآن",
  descriptionAfter: "العرض متاح لهذه الجلسة فقط",
  buttonText: "تفعيل الخصم",
  discountPercent: 15,
  targetMode: "all" as const,
  targetProductId: null,
  targetLandingPageId: null,
};

describe("SharkCodExitPopup", () => {
  beforeEach(() => {
    mocks.settings = activeSettings;
    mocks.trackMutate.mockReset();
    window.history.replaceState(null, "", "/p/42");
  });

  afterEach(cleanup);

  it("opens on browser back (popstate) with configured discount and single view track", () => {
    const onApply = vi.fn();
    render(
      <SharkCodExitPopup productId={42} onApplyDiscount={onApply} />
    );

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate", { state: { sharkExit: true } }));
    });

    expect(screen.getByRole("dialog", { name: "انتظر لحظة!" })).toBeTruthy();
    expect(screen.getByText("15%")).toBeTruthy();
    expect(mocks.trackMutate).toHaveBeenCalledTimes(1);
    expect(mocks.trackMutate).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 42, eventType: "view" })
    );

    // Second back does not duplicate view tracking
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate", { state: { sharkExit: true } }));
    });
    expect(
      mocks.trackMutate.mock.calls.filter(c => c[0]?.eventType === "view")
    ).toHaveLength(1);
  });

  it("opens from attemptExit ('العودة للمتجر'), applies discount on accept, and stays on page", () => {
    const ref = createRef<SharkCodExitPopupHandle>();
    const onApply = vi.fn();
    const onProceed = vi.fn();

    render(
      <SharkCodExitPopup ref={ref} productId={42} onApplyDiscount={onApply} />
    );

    let blocked = false;
    act(() => {
      blocked = ref.current!.attemptExit(onProceed);
    });

    expect(blocked).toBe(true);
    expect(onProceed).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog", { name: "انتظر لحظة!" })).toBeTruthy();
    expect(screen.getByText("15%")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "تفعيل الخصم" }));
    expect(onApply).toHaveBeenCalledWith(15);
    expect(onProceed).not.toHaveBeenCalled();
    expect(mocks.trackMutate).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 42, eventType: "cta_click" })
    );
    expect(
      mocks.trackMutate.mock.calls.filter(c => c[0]?.eventType === "view")
    ).toHaveLength(1);
  });

  it("navigates to store cleanly after reject + survey submit with no loop or duplicate view", () => {
    const ref = createRef<SharkCodExitPopupHandle>();
    const onApply = vi.fn();
    const onProceed = vi.fn();

    render(
      <SharkCodExitPopup ref={ref} productId={42} onApplyDiscount={onApply} />
    );

    act(() => {
      ref.current!.attemptExit(onProceed);
    });
    expect(onProceed).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "لا، شكرًا" }));
    expect(screen.getByRole("dialog", { name: "لماذا تريد المغادرة؟" })).toBeTruthy();
    expect(onProceed).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /السعر غالي/ }));
    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(mocks.trackMutate).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 42, eventType: "reject_price" })
    );
    expect(
      mocks.trackMutate.mock.calls.filter(c => c[0]?.eventType === "view")
    ).toHaveLength(1);

    // Calling attemptExit again does not re-open
    act(() => {
      expect(ref.current!.attemptExit(vi.fn())).toBe(false);
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("navigates cleanly when dismissing survey with 'إغلاق'", () => {
    const ref = createRef<SharkCodExitPopupHandle>();
    const onProceed = vi.fn();

    render(
      <SharkCodExitPopup ref={ref} productId={42} onApplyDiscount={vi.fn()} />
    );

    act(() => {
      ref.current!.attemptExit(onProceed);
    });
    fireEvent.click(screen.getByRole("button", { name: "لا، شكرًا" }));
    fireEvent.click(screen.getByRole("button", { name: "إغلاق" }));

    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      mocks.trackMutate.mock.calls.filter(c => c[0]?.eventType === "view")
    ).toHaveLength(1);
  });

  it("exits immediately without popup or tracking when Shark COD is disabled", () => {
    mocks.settings = undefined;
    const ref = createRef<SharkCodExitPopupHandle>();
    const onProceed = vi.fn();

    render(
      <SharkCodExitPopup ref={ref} productId={42} onApplyDiscount={vi.fn()} />
    );

    let blocked = true;
    act(() => {
      blocked = ref.current!.attemptExit(onProceed);
    });

    expect(blocked).toBe(false);
    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(mocks.trackMutate).not.toHaveBeenCalled();
  });
});
