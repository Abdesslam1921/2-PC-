// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import {
  buildResponsiveSrcSet,
  ResponsiveImage,
} from "./ResponsiveImage";

afterEach(cleanup);

describe("ResponsiveImage", () => {
  it("derives srcset and sizes only from a processed master URL", () => {
    const src =
      "/manus-storage/products/42/abc-img-a1b2c3d4-e5f6a7-w1600.webp";
    const { container } = render(
      <ResponsiveImage
        src={src}
        alt="حقيبة"
        sizes="(max-width: 640px) 50vw, 25vw"
        width={1600}
        height={1200}
        loading="eager"
        fetchPriority="high"
      />
    );
    const img = container.querySelector("img")!;
    expect(img.getAttribute("src")).toBe(src);
    expect(img.getAttribute("sizes")).toBe("(max-width: 640px) 50vw, 25vw");
    expect(img.getAttribute("width")).toBe("1600");
    expect(img.getAttribute("height")).toBe("1200");
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("decoding")).toBe("async");
    expect(img.getAttribute("fetchpriority")).toBe("high");
    const srcset = img.getAttribute("srcset")!;
    expect(srcset).toContain(
      "/manus-storage/products/42/abc-img-a1b2c3d4-e5f6a7-w320.webp 320w"
    );
    expect(srcset).toContain(
      "/manus-storage/products/42/abc-img-a1b2c3d4-e5f6a7-w640.webp 640w"
    );
    expect(srcset).toContain(
      "/manus-storage/products/42/abc-img-a1b2c3d4-e5f6a7-w960.webp 960w"
    );
    expect(srcset).toContain(
      "/manus-storage/products/42/abc-img-a1b2c3d4-e5f6a7-w1600.webp 1600w"
    );
    expect(srcset).not.toContain("-w2400");
  });

  it("includes the image's own width when it is between standard steps", () => {
    const srcset = buildResponsiveSrcSet(
      "/manus-storage/storefront/7/x-img-1234abcd-abcdef-w800.webp"
    )!;
    expect(srcset).toContain("-w320.webp 320w");
    expect(srcset).toContain("-w640.webp 640w");
    expect(srcset).toContain("-w800.webp 800w");
    expect(srcset).not.toContain("-w960");
  });

  it("leaves legacy URLs as a plain img without srcset or sizes", () => {
    const { container } = render(
      <ResponsiveImage
        src="/manus-storage/products/42/cotton_ab12.jpg"
        alt="قديم"
        sizes="50vw"
      />
    );
    const img = container.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/manus-storage/products/42/cotton_ab12.jpg");
    expect(img.getAttribute("srcset")).toBeNull();
    expect(img.getAttribute("sizes")).toBeNull();
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("decoding")).toBe("async");
  });

  it("builds multiple candidates for a 2400px master", () => {
    const srcset = buildResponsiveSrcSet(
      "/manus-storage/products/42/p-img-aabbccdd-112233-w2400.webp"
    )!;
    expect(srcset.split(", ").map(part => part.split(" ")[1])).toEqual([
      "320w",
      "640w",
      "960w",
      "1600w",
      "2400w",
    ]);
  });
});
