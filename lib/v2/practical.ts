import type { Cascade } from "./cascade";

export const drills = [
  {
    course: 7,
    org: 3,
    goal: "根拠の差し戻しなしで発端を特定し、復旧を確認する",
  },
  {
    course: 8,
    org: 1,
    goal: "起動前に証拠を保全し、二次障害を発生させずに復旧する",
  },
  {
    course: 10,
    org: 0,
    goal: "波及した業務を代替窓口で支え、受付期限を守って全件を復旧する",
  },
];
export function practical(org: number, c: Cascade) {
  if (!c.finish || !c.soc?.required || c.soc.identified === undefined)
    return false;
  switch (org) {
    case 3:
      return c.soc.misses === 0;
    case 1:
      return !!c.early && !c.impact.length;
    case 0:
      return !!c.impact.length && c.fallback && !c.breached;
    default:
      return false;
  }
}
