import { test, expect } from "vitest";
import { updateLabBrand } from "../lib/branding";
import { createSession } from "../lib/labs/session";
import { rooms } from "../lib/labs/rooms";

test("Resume a saved lab with sparse hints and preserve the flag value", () => {
  const session = createSession(rooms[0], "member", 1000);
  session.box.hostname = "lervia";
  session.files["flag.txt"] = "LERVIA{abc123}";
  session.hints[3] = ["LERVIA{abc123}"];
  session.earned = 100;
  const saved = JSON.parse(JSON.stringify(session));
  updateLabBrand(saved);
  updateLabBrand(saved);
  expect(saved.box.hostname).toBe("study");
  expect(saved.hints[3][0]).toBe("STUDY{abc123}");
  expect(saved.files["flag.txt"]).toBe("STUDY{abc123}");
  expect(saved.earned).toBe(100);
});
