import type { Session } from "./labs/model";

// Only migrate generated training data. Keep learner notes and identifiers intact.
export const studyFlag = (text: string) => text.replaceAll("LERVIA{", "STUDY{");

export function updateLabBrand(s: Session) {
  if (s.box.hostname !== "lervia") return;
  Object.assign(s.box, {
    hostname: "study",
    machineName: "Study Box",
    operatingSystem: "Study Linux",
  });
  const rename = (value: string) =>
    studyFlag(value)
      .replaceAll("Lervia Box", "Study Box")
      .replaceAll("Lervia Observatory", "Study Observatory")
      .replaceAll("Welcome to Lervia Lab", "Welcome to Study Lab")
      .replaceAll("Welcome to LERVIA", "Welcome to STUDY");
  for (const records of [s.files, s.pages, s.r.v.files, s.disk]) {
    if (!records) continue;
    for (const [path, value] of Object.entries(records)) {
      if (typeof value === "string") records[path] = rename(value);
    }
  }
  if (s.r.v.env.HOSTNAME === "lervia") s.r.v.env.HOSTNAME = "study";
  if (s.r.v.files["/etc/hostname"] === "lervia")
    s.r.v.files["/etc/hostname"] = "study";
  s.hints = s.hints.map((group) => (group ?? []).map(rename));
  s.events = s.events.map(rename);
  s.r.out = rename(s.r.out);
}
