import { PageHead, type PageProps } from "../page-parts";
import { Card } from "../read-only";

export function AdvancePage({ active }: PageProps) {
  const x = active.sheet.tracking.experience;
  const left = x.earned - x.spent;
  const pct = x.earned ? Math.min(100, (x.spent / x.earned) * 100) : 0;
  const locked = active.locked;
  return (
    <>
      <PageHead title="Advance" sub="Experience earned is yours to change here. Spending it on raises comes later." />
      <div className="grid">
        <Card
          title="Earned"
          className="neon s5 xp"
          aside={
            <div className="step">
              <button type="button" aria-label="Lower experience earned" disabled={locked} onClick={() => active.actions.setXpEarned(x.earned - 1)}>
                −
              </button>
              <button type="button" aria-label="Raise experience earned" disabled={locked} onClick={() => active.actions.setXpEarned(x.earned + 1)}>
                +
              </button>
            </div>
          }
        >
          <b className="big">{x.earned}</b>
          <span className="u">XP</span>
        </Card>
        <Card title="Spent" className="s3 xp">
          <b className="big">{x.spent}</b>
          <span className="u">XP</span>
        </Card>
        <Card title="Left" className={`s4 xp${left > 0 ? " neon" : ""}`}>
          <b className="big" style={left < 0 ? { color: "var(--text)" } : undefined}>
            {left}
          </b>
          <span className="u">{left < 0 ? "overspent" : "to spend"}</span>
          <div className="tube" aria-hidden="true">
            <i style={{ width: `${pct}%` }} />
          </div>
        </Card>
        <Card title="Raise a stat" className="s12" aside={<span className="tag later">Coming later</span>}>
          <p className="hint">Spending experience in the app comes later. For now, raise a stat in your file and add the cost to spent.</p>
        </Card>
      </div>
    </>
  );
}
