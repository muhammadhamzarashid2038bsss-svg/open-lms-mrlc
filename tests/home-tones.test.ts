import { describe, expect, it } from "vitest";
import type { RoleName } from "@/lib/auth/permissions";
import {
  HOME_TONE_MAX_INDEX,
  ROLE_TONE,
  TONE_FAMILY,
  homeToneAt,
  homeWidgetTones,
} from "@/src/components/ui/tones";

const ROLE_SEQUENCE: Partial<Record<RoleName, number[]>> = {
  STUDENT: [0, 1, 2, 3, 4],
  TEACHER: [0, 1, 2, 3, 4, 5, 6],
  CENTER_DIRECTOR: [0, 1, 2, 3, 4],
  ADMIN: [0, 1, 2, 3, 4],
};

describe("home widget tones", () => {
  it("provides a colour for every configured homepage slot", () => {
    for (const role of Object.keys(HOME_TONE_MAX_INDEX) as RoleName[]) {
      const max = HOME_TONE_MAX_INDEX[role];
      expect(max, role).toBeDefined();
      const pool = homeWidgetTones(role);
      expect(pool.length).toBeGreaterThan(max!);
      for (let index = 0; index <= max!; index += 1) {
        expect(() => homeToneAt(role, index)).not.toThrow();
        expect(TONE_FAMILY[homeToneAt(role, index)]).toBe(TONE_FAMILY[pool[index]!]);
      }
    }
  });

  it("keeps neighbouring homepage cards in different colour families", () => {
    for (const [role, indices] of Object.entries(ROLE_SEQUENCE) as [RoleName, number[]][]) {
      const tones = indices.map((index) => homeToneAt(role, index));
      for (let i = 1; i < tones.length; i += 1) {
        const left = TONE_FAMILY[tones[i - 1]!];
        const right = TONE_FAMILY[tones[i]!];
        expect(left, `${role} slots ${indices[i - 1]} and ${indices[i]}`).not.toBe(right);
      }
    }
  });

  it("does not reuse the role banner family in the widget pool", () => {
    for (const role of Object.keys(HOME_TONE_MAX_INDEX) as RoleName[]) {
      const bannerFamily = TONE_FAMILY[ROLE_TONE[role]];
      for (const tone of homeWidgetTones(role)) {
        expect(TONE_FAMILY[tone]).not.toBe(bannerFamily);
      }
    }
  });

  it("separates director attendance and student widgets", () => {
    expect(homeToneAt("CENTER_DIRECTOR", 0)).not.toBe(homeToneAt("CENTER_DIRECTOR", 1));
  });

  it("does not assign stone on homepage widgets", () => {
    for (const role of Object.keys(HOME_TONE_MAX_INDEX) as RoleName[]) {
      const max = HOME_TONE_MAX_INDEX[role]!;
      for (let index = 0; index <= max; index += 1) {
        expect(homeToneAt(role, index)).not.toBe("stone");
      }
    }
  });
});