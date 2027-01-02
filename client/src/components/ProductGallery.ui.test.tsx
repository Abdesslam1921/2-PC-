/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductGallery } from "./ProductGallery";

describe("ProductGallery", () => {
  afterEach(() => cleanup());

  it("shows a compact editorial placeholder with no counter or thumbnails when all images fail", () => {
    const { container } = render(
      <ProductGallery
        images={[
          { id: 1, url: "/broken-1.webp", alt: "صورة 1" },
          { id: 2, url: "/broken-2.webp", alt: "صورة 2" },
        ]}
        title="مصباح مكتب تجريبي للطلب"
        imageFit="contain"
        frameless
        placeholderVariant="editorial"
        placeholderEyebrow="إكسسوارات يومية"
      />
    );

    expect(screen.getByTestId("gallery-counter").textContent?.trim()).toBe("1 / 2");

    // Fail both images
    const firstImg = container.querySelector('img[src="/broken-1.webp"]');
    const secondImg = container.querySelector('img[src="/broken-2.webp"]');
    expect(firstImg).not.toBeNull();
    expect(secondImg).not.toBeNull();
    fireEvent.error(firstImg!);
    fireEvent.error(secondImg!);

    expect(screen.queryByTestId("gallery-counter")).toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(
      container.querySelectorAll('button[aria-label^="عرض الصورة"]')
    ).toHaveLength(0);
    const placeholder = container.querySelector(
      '[data-gallery-empty-placeholder="true"]'
    );
    expect(placeholder).not.toBeNull();
    expect(placeholder?.className).toContain("aspect-[16/10]");
    expect(placeholder?.textContent).toContain("مصباح مكتب تجريبي للطلب");
    expect(placeholder?.textContent).toContain("إكسسوارات يومية");
    expect(placeholder?.textContent).toContain("لا تتوفر صورة للمنتج حالياً");
  });

  it("removes broken images from thumbnails and updates the counter to count only valid images", () => {
    const { container } = render(
      <ProductGallery
        images={[
          { id: 1, url: "/good-1.webp", alt: "صورة 1" },
          { id: 2, url: "/bad-2.webp", alt: "صورة 2" },
          { id: 3, url: "/good-3.webp", alt: "صورة 3" },
        ]}
        title="حذاء جري"
        placeholderVariant="editorial"
      />
    );

    expect(screen.getByTestId("gallery-counter").textContent?.trim()).toBe("1 / 3");
    const badImg = container.querySelector('img[src="/bad-2.webp"]');
    expect(badImg).not.toBeNull();
    fireEvent.error(badImg!);

    expect(screen.getByTestId("gallery-counter").textContent?.trim()).toBe("1 / 2");
    expect(container.querySelector('img[src="/bad-2.webp"]')).toBeNull();
    expect(
      container.querySelectorAll('button[aria-label^="عرض الصورة"]')
    ).toHaveLength(2);
  });

  it("hides counter and thumbnails when only one valid image remains after failures", () => {
    const { container } = render(
      <ProductGallery
        images={[
          { id: 1, url: "/good-1.webp", alt: "صورة 1" },
          { id: 2, url: "/bad-2.webp", alt: "صورة 2" },
        ]}
        title="سترة تدريب"
      />
    );

    fireEvent.error(container.querySelector('img[src="/bad-2.webp"]')!);
    expect(screen.queryByTestId("gallery-counter")).toBeNull();
    expect(
      container.querySelectorAll('button[aria-label^="عرض الصورة"]')
    ).toHaveLength(0);
    expect(container.querySelectorAll('img[src="/good-1.webp"]')).toHaveLength(1);
  });

  it("scrolls track and updates counter, active slide, and thumbnail when controlled activeIndex changes", () => {
    const scrollTo = vi.fn();
    const { container, rerender } = render(
      <ProductGallery
        images={[
          { id: 1, url: "/variant-1.webp", alt: "خيار 1" },
          { id: 2, url: "/variant-2.webp", alt: "خيار 2" },
        ]}
        title="ساعة ذكية بإطار معدني"
        activeIndex={0}
      />
    );

    const track = container.querySelector(
      ".snap-x.snap-mandatory"
    ) as HTMLDivElement;
    expect(track).not.toBeNull();
    Object.defineProperty(track, "clientWidth", { value: 500, configurable: true });
    Object.defineProperty(track, "scrollLeft", { value: 0, configurable: true });
    track.scrollTo = scrollTo;

    expect(screen.getByTestId("gallery-counter").textContent?.trim()).toBe("1 / 2");
    expect(
      container.querySelectorAll('button[data-active-slide="true"]')
    ).toHaveLength(1);
    expect(
      container.querySelector('button[aria-label="عرض الصورة 1 من 2"]')?.getAttribute("aria-pressed")
    ).toBe("true");

    rerender(
      <ProductGallery
        images={[
          { id: 1, url: "/variant-1.webp", alt: "خيار 1" },
          { id: 2, url: "/variant-2.webp", alt: "خيار 2" },
        ]}
        title="ساعة ذكية بإطار معدني"
        activeIndex={1}
      />
    );

    expect(scrollTo).toHaveBeenCalledWith({ left: 500, behavior: "smooth" });
    expect(screen.getByTestId("gallery-counter").textContent?.trim()).toBe("2 / 2");
    expect(
      container.querySelector('button[aria-label="عرض الصورة 2 من 2"]')?.getAttribute("aria-pressed")
    ).toBe("true");
    const activeSlides = container.querySelectorAll('button[data-active-slide]');
    expect(activeSlides[0]?.getAttribute("data-active-slide")).toBe("false");
    expect(activeSlides[1]?.getAttribute("data-active-slide")).toBe("true");
  });
});
