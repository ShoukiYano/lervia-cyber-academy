import { vi } from "vitest";
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://test.invalid");
vi.stubEnv("SUPABASE_SECRET_KEY", "test-only");
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getUser: async (id: string) => ({ data: { user: { id } } }) },
    from: () => ({
      select() {
        return this;
      },
      eq() {
        return this;
      },
      single() {
        return { data: { role: "student" } };
      },
      maybeSingle() {
        return { data: null };
      },
      data: [],
      insert() {
        return {};
      },
      upsert() {
        return {};
      },
    }),
  }),
}));
