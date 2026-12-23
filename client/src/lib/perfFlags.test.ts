import { describe, expect, it } from "vitest";
import {
  ENABLE_LCP_FETCH_PRIORITY_HIGH,
  LCP_FETCH_PRIORITY,
} from "./perfFlags";

describe("LCP fetchPriority switch", () => {
  it("is disabled by default (must be re-enabled only after 7.7 measurement)", () => {
    expect(ENABLE_LCP_FETCH_PRIORITY_HIGH).toBe(false);
    expect(LCP_FETCH_PRIORITY).toBeUndefined();
  });
});
