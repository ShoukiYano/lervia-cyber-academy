import {
  ArrowRight,
  Terminal,
  Monitor,
  Flag,
  Route,
  ChevronRight,
  AudioLines,
} from "lucide-react";
export function Brand({ click }: { click: () => void }) {
  return (
    <button className="brand ghost" onClick={click}>
      <svg viewBox="0 0 48 48">
        <path fill="#268bff" d="M5 34h25l3-5H16l-7-8h28l7 8-8 13H1z" />
        <path fill="#41dfff" d="M12 6h35l-5 8H18l-3 5H5z" />
      </svg>
      <span>
        STUDY<small>CYBER ACADEMY</small>
      </span>
    </button>
  );
}
export function Wall() {
  return (
    <svg
      className="wall"
      viewBox="0 0 1440 620"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="o">
          <stop stopColor="#107aff" stopOpacity=".1" />
          <stop offset=".72" stopColor="#1abaff" />
          <stop offset="1" stopColor="#286cff" />
        </linearGradient>
      </defs>
      {Array.from({ length: 170 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 313) % 1440}
          cy={(i * i * 71) % 620}
          r={i % 6 === 0 ? 1.5 : 0.7}
          fill="#49bcff"
          opacity=".52"
        />
      ))}
      <g fill="none" stroke="url(#o)">
        {Array.from({ length: 42 }, (_, i) => (
          <path
            key={i}
            opacity={0.68 - i * 0.014}
            d={`M-10 ${460 + i * 5} Q220 ${600 + i * 5} 500 ${520 + i * 4} T940 ${453 + i * 4} T1450 ${250 + i * 9}`}
          />
        ))}
      </g>
      <g stroke="#1885ff" opacity=".23">
        {Array.from({ length: 60 }, (_, i) => (
          <path
            key={i}
            d={`M970 430L${i * 85 - 1600} 620 M0 ${460 + i * i}h1440`}
          />
        ))}
      </g>
    </svg>
  );
}
export function Landing({
  go,
  auth,
}: {
  go: () => void;
  auth: (x: string) => void;
}) {
  return (
    <>
      <header>
        <Brand click={() => window.scrollTo(0, 0)} />
        <div className="push" />
        <button className="ghost" onClick={() => auth("ログイン")}>
          ログイン
        </button>
        <button className="primary" onClick={() => auth("新規登録")}>
          新規登録申請 <ArrowRight />
        </button>
      </header>
      <section className="hero">
        <Wall />
        <div className="stage">
          <div>
            <div className="row tag">
              <AudioLines /> INTERACTIVE CYBER LAB
            </div>
            <h1>
              コマンドを打つたび、
              <br />
              <strong>世界の仕組み</strong>が見えてくる。
            </h1>
            <p className="lead">
              ブラウザひとつで始める、
              <br />
              Linux・サイバーセキュリティ実践学習。
            </p>
            <p>登録なしでLinux基礎の最初の5問を体験できます。</p>
            <div className="row">
              <button className="primary large" onClick={go}>
                <Terminal />
                ゲスト体験を始める <ArrowRight />
              </button>
              <button className="large" onClick={() => auth("新規登録")}>
                利用登録を申請 <ChevronRight />
              </button>
            </div>
          </div>
          <div className="demo">
            <div className="row bar">
              <i className="dot" />
              <small>student@study: ~</small>
              <Terminal className="push" size={17} />
            </div>
            <pre>
              ┌──(<span className="green">student㉿study</span>)-[~]{"\n"}└─${" "}
              <b>ls -a</b>
              {"\n"}
              <span style={{ color: "#82adff" }}>
                Documents/ welcome.txt .signal
              </span>
              {"\n\n"}┌──(<span className="green">student㉿study</span>)-[~]
              {"\n"}└─$ <b>cat .signal</b>
              {"\n"}
              <span className="green">orbit</span>
              {"\n\n"}┌──(<span className="green">student㉿study</span>)-[~]
              {"\n"}└─$ <span className="blink">▋</span>
            </pre>
          </div>
        </div>
      </section>
      <section className="strip">
        <div className="tag">LEARNING ENVIRONMENT</div>
        <h2>実践で身につく、4つの学習体験</h2>
        <div className="grid">
          {[Monitor, Terminal, Route, Flag].map((Icon, i) => (
            <article className="feature" key={i}>
              <Icon size={30} />
              <h3>
                {
                  [
                    "仮想デスクトップ",
                    "コマンド解説",
                    "ストーリーミッション",
                    "CTF チャレンジ",
                  ][i]
                }
              </h3>
              <p>
                {
                  [
                    "専用の環境構築は不要。仮想OSでファイルを自由に操作。",
                    "入力中に意味を確認。処理の流れを一歩ずつ再生。",
                    "36の任務をクリアし、経験値を集めてレベルアップ。",
                    "30の事件に残された証拠から隠されたFLAGを発見。",
                  ][i]
                }
              </p>
            </article>
          ))}
        </div>
      </section>
      <footer className="strip row wrap">
        <small>STUDY CYBER ACADEMY — 教育用サイバーセキュリティ演習環境</small>
        <div className="push row wrap">
          <a href="/terms">利用規約</a>
          <a href="/privacy">プライバシーポリシー</a>
        </div>
      </footer>
    </>
  );
}
