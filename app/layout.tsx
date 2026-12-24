import "@xterm/xterm/css/xterm.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/noto-sans-jp";
import "@xyflow/react/dist/style.css";
import "./style.css";
import "./utilities.css";
export const metadata = { title: "LERVIA CYBER ACADEMY" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
