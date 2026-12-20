import { describe, expect, it } from "vitest";
import { matrix } from "../scripts/matrix";

describe("equilibrio de builds", () => {
  const rows = matrix(40);
  it.each(rows.filter((r) => !r.hybrid).map((r) => [r.id, r.rate] as const))("%s (pura) gana entre el 38 %% y el 62 %%", (_id, rate) => {
    expect(rate).toBeGreaterThanOrEqual(0.38);
    expect(rate).toBeLessThanOrEqual(0.62);
  });
  it.each(rows.filter((r) => r.hybrid).map((r) => [r.id, r.rate] as const))("%s (híbrida) gana entre el 30 %% y el 70 %%", (_id, rate) => {
    expect(rate).toBeGreaterThanOrEqual(0.3);
    expect(rate).toBeLessThanOrEqual(0.7);
  });
});
