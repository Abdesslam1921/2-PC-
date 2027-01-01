// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { dictionaries } from "@/i18n/dictionaries";

const mocks = vi.hoisted(() => ({
  setLocation: vi.fn(),
  stateData: null as unknown,
  saveMutate: vi.fn(),
  completeMutate: vi.fn(),
  takenSlugs: [] as string[],
  invalidateMe: vi.fn(async () => {}),
  invalidateOnboarding: vi.fn(async () => {}),
}));

vi.mock("wouter", () => ({
  useLocation: () => ["/stores/new", mocks.setLocation],
}));

vi.mock("@/_core/hooks/useAuth", () => ({
  useAuth: () => ({
    user: { id: 1, role: "merchant", onboardingStatus: "in_progress" },
    loading: false,
    isAuthenticated: true,
    error: null,
    refresh: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock("@/components/onboarding/TemplatePreview", () => ({
  default: ({ templateKey }: { templateKey: string }) => (
    <div data-testid="template-preview" data-template-key={templateKey} />
  ),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    useUtils: () => ({
      auth: { me: { invalidate: mocks.invalidateMe } },
      onboarding: { getState: { invalidate: mocks.invalidateOnboarding } },
    }),
    onboarding: {
      getState: {
        useQuery: () => ({
          data: mocks.stateData,
          error: null,
          isLoading: false,
        }),
      },
      saveStep: {
        useMutation: () => ({
          mutateAsync: mocks.saveMutate,
          mutate: mocks.saveMutate,
        }),
      },
      complete: {
        useMutation: () => ({ mutateAsync: mocks.completeMutate }),
      },
    },
    stores: {
      checkSlugAvailability: {
        useQuery: (
          input: { slug: string },
          options?: { enabled?: boolean }
        ) => {
          if (!options?.enabled) {
            return { data: undefined, isFetching: false, error: null };
          }
          return {
            data: { available: !mocks.takenSlugs.includes(input.slug) },
            isFetching: false,
            error: null,
          };
        },
      },
    },
  },
}));

import Onboarding from "./Onboarding";

const ar = (key: string) =>
  (dictionaries.ar as Record<string, string>)[key] ?? key;

function renderPage() {
  return render(
    <LanguageProvider>
      <Onboarding />
    </LanguageProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
  mocks.setLocation.mockReset();
  mocks.saveMutate.mockReset();
  mocks.completeMutate.mockReset();
  mocks.invalidateMe.mockClear();
  mocks.invalidateOnboarding.mockClear();
  mocks.takenSlugs = [];
  mocks.stateData = {
    onboardingStatus: "not_started",
    currentStep: 1,
    phone: null,
    activityCode: null,
    selectedPlanCode: null,
    preferredLocale: "ar",
    storeLocale: null,
    draftStore: null,
  };
  mocks.saveMutate.mockImplementation(async (input: Record<string, any>) => ({
    onboardingStatus: "in_progress",
    currentStep: input.step,
    phone: input.phone ?? null,
    activityCode: input.activityCode ?? null,
    selectedPlanCode: input.selectedPlanCode ?? null,
    preferredLocale: "ar",
    storeLocale: input.storeLocale ?? "ar",
    draftStore:
      input.step === 1
        ? {
            id: 5,
            name: input.name,
            slug: input.slug,
            templateId: null,
            storeStatus: "draft",
            storeLocale: input.storeLocale,
          }
        : null,
  }));
  mocks.completeMutate.mockResolvedValue({ onboardingStatus: "completed" });
});

afterEach(() => {
  cleanup();
});

describe("Onboarding page", () => {
  it("resumes from saved state and going back keeps saved values", async () => {
    mocks.stateData = {
      onboardingStatus: "in_progress",
      currentStep: 2,
      phone: "0550123456",
      activityCode: "fashion",
      selectedPlanCode: null,
      preferredLocale: "ar",
      storeLocale: "ar",
      draftStore: {
        id: 5,
        name: "دار سلمى",
        slug: "dar-salma",
        templateId: "bold",
        storeStatus: "draft",
        storeLocale: "ar",
      },
    };
    renderPage();
    expect(
      await screen.findByRole("heading", { name: ar("onb.step2.title") })
    ).toBeTruthy();
    expect(screen.getByDisplayValue("0550123456")).toBeTruthy();
    expect(screen.getByDisplayValue("fashion")).toBeTruthy();
    expect(screen.getByText(ar("onb.resume"))).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: ar("onb.back") }));
    expect(
      screen.getByRole("heading", { name: ar("onb.step1.title") })
    ).toBeTruthy();
    expect(screen.getByDisplayValue("دار سلمى")).toBeTruthy();
    expect(screen.getByDisplayValue("dar-salma")).toBeTruthy();
    expect(screen.getByText(ar("onb.slug.available"))).toBeTruthy();
  });

  it("shows live slug format, taken and available states without auto-suffix", async () => {
    mocks.takenSlugs = ["taken-slug"];
    renderPage();
    await screen.findByRole("heading", { name: ar("onb.step1.title") });
    const slugInput = screen.getByPlaceholderText(ar("onb.slug.placeholder"));

    fireEvent.change(slugInput, { target: { value: "Bad Slug!" } });
    expect(screen.getByText(ar("onb.slug.invalid"))).toBeTruthy();

    fireEvent.change(slugInput, { target: { value: "taken-slug" } });
    await waitFor(
      () => expect(screen.getByText(ar("onb.slug.taken"))).toBeTruthy(),
      { timeout: 2000 }
    );
    expect((slugInput as HTMLInputElement).value).toBe("taken-slug");

    fireEvent.change(slugInput, { target: { value: "free-slug" } });
    await waitFor(
      () => expect(screen.getByText(ar("onb.slug.available"))).toBeTruthy(),
      { timeout: 2000 }
    );
  });

  it("walks through all four steps with real templates, display-only plans and completes to dashboard", async () => {
    renderPage();
    await screen.findByRole("heading", { name: ar("onb.step1.title") });

    fireEvent.change(screen.getByPlaceholderText(ar("onb.name.placeholder")), {
      target: { value: "متجر تجريبي" },
    });
    fireEvent.change(screen.getByPlaceholderText(ar("onb.slug.placeholder")), {
      target: { value: "test-store" },
    });
    await waitFor(
      () => expect(screen.getByText(ar("onb.slug.available"))).toBeTruthy(),
      { timeout: 2000 }
    );
    fireEvent.click(screen.getByRole("button", { name: ar("onb.next") }));

    expect(
      await screen.findByRole("heading", { name: ar("onb.step2.title") })
    ).toBeTruthy();
    expect(mocks.saveMutate).toHaveBeenCalledWith({
      step: 1,
      name: "متجر تجريبي",
      slug: "test-store",
      storeLocale: "ar",
    });

    fireEvent.click(screen.getByRole("button", { name: ar("onb.next") }));
    expect(screen.getByText(ar("onb.phone.error"))).toBeTruthy();

    fireEvent.change(screen.getByPlaceholderText(ar("onb.phone.placeholder")), {
      target: { value: "0550112233" },
    });
    fireEvent.click(screen.getByRole("button", { name: ar("onb.next") }));
    expect(
      await screen.findByRole("heading", { name: ar("onb.step3.title") })
    ).toBeTruthy();
    expect(mocks.saveMutate).toHaveBeenCalledWith({
      step: 2,
      phone: "0550112233",
      activityCode: null,
    });

    for (const name of [
      "Modern",
      "Minimal",
      "Bold",
      "Boutique",
      ar("tp.label.showcase"),
      "Luxury Minimal",
    ]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    expect(screen.getAllByTestId("template-preview")).toHaveLength(6);

    fireEvent.click(screen.getByRole("button", { name: /Bold/ }));
    fireEvent.click(screen.getByRole("button", { name: ar("onb.next") }));
    expect(
      await screen.findByRole("heading", { name: ar("onb.step4.title") })
    ).toBeTruthy();
    expect(mocks.saveMutate).toHaveBeenCalledWith({
      step: 3,
      templateId: "bold",
    });

    expect(screen.getByText(ar("onb.plans.notice"))).toBeTruthy();
    expect(screen.getByText(ar("onb.draftNote"))).toBeTruthy();
    for (const code of ["free", "trial", "18k", "21k", "24k", "enterprise"]) {
      expect(
        screen.getByText(ar(`onb.plan.${code}.name`))
      ).toBeTruthy();
    }

    fireEvent.click(screen.getByRole("button", { name: /18K/ }));
    fireEvent.click(
      screen.getByRole("button", { name: ar("onb.createStore") })
    );

    await waitFor(() => {
      expect(mocks.saveMutate).toHaveBeenCalledWith({
        step: 4,
        selectedPlanCode: "18k",
      });
      expect(mocks.completeMutate).toHaveBeenCalledTimes(1);
      expect(mocks.invalidateMe).toHaveBeenCalled();
      expect(mocks.setLocation).toHaveBeenCalledWith("/dashboard", {
        replace: true,
      });
    });
  });

  it("redirects completed/legacy merchants straight to the dashboard", async () => {
    mocks.stateData = {
      onboardingStatus: "completed",
      currentStep: 4,
      phone: "0550123456",
      activityCode: null,
      selectedPlanCode: "18k",
      preferredLocale: "ar",
      storeLocale: "ar",
      draftStore: null,
    };
    renderPage();
    await waitFor(() => {
      expect(mocks.setLocation).toHaveBeenCalledWith("/dashboard", {
        replace: true,
      });
    });
    expect(
      screen.queryByRole("heading", { name: ar("onb.step1.title") })
    ).toBeNull();
  });
});
