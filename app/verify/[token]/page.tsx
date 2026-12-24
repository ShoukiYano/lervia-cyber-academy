import { checkCertificate } from "../../../lib/v2/engine";
import { notFound } from "next/navigation";
export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Verify({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  let c;
  try {
    c = checkCertificate(token);
  } catch {
    notFound();
  }
  return (
    <div style={{ padding: "8%", maxWidth: 820, margin: "auto" }}>
      <article>
        <p>LERVIA CYBER ACADEMY　/　署名確認済み</p>
        <h1>修了証　{c.course}</h1>
        <p>得点 {c.score} / 100</p>
        <p>
          {new Date(c.issued).toISOString().slice(0, 10)} UTC　発行番号{" "}
          {c.serial}
        </p>
        <p>
          このURLで発行記録の署名を確認できます。個人学習用であり、受験者の本人確認や公的資格を証明するものではありません。
        </p>
      </article>
    </div>
  );
}
