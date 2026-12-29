import { TRAIT_COSTS, priceChanges, totalCost, type Purchase } from "@/lib/rules/xp";
import { FoldCard } from "../fold-card";
import { PageHead, type PageProps } from "../page-parts";
import { Card } from "../read-only";
import { useLockGuard } from "../use-lock-guard";

const line = (p: Purchase) => (p.cost === null ? `${p.label} · no level, not charged` : `${p.label} · ${p.cost} XP`);

export function AdvancePage({ active }: PageProps) {
  const x = active.sheet.tracking.experience;
  const left = x.earned - x.spent;
  const pct = x.earned ? Math.min(100, (x.spent / x.earned) * 100) : 0;
  const locked = active.locked;
  const spending = active.spending;
  const bought = spending ? priceChanges(spending.start, active.sheet) : [];
  const lockGuard = useLockGuard(active);
  return (
    <>
      {lockGuard.dialog}
      <PageHead title="Advance" sub="Turn on Spend experience, then raise traits on any tab. Experience earned is yours to change here." />
      <div className="grid">
        <Card title="Spending" className="s12">
          <button
            type="button"
            className={`btn${spending ? "" : " ghost"}`}
            aria-pressed={spending !== null}
            disabled={locked}
            onClick={() => (spending === null ? active.actions.setSpending(true) : lockGuard.guard(() => active.actions.setSpending(false)))}
          >
            Spend experience
          </button>
          <p className="hint">
            {locked
              ? "Unlock editing (More) to spend experience."
              : spending
                ? "On: a raise on any tab is charged by the table below. Lowering something raised now gives its experience back."
                : "Off: changes are free, for fixing the sheet."}
          </p>
        </Card>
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
        {spending && (
          <Card title="This session" className="s12">
            {bought.length === 0 ? (
              <p className="hint">Nothing bought yet. Raise a trait on Core or Powers, or add an advantage on Story.</p>
            ) : (
              <>
                <ul className="lst">
                  {bought.map((p, i) => (
                    <li key={`${i}-${p.label}`}>{line(p)}</li>
                  ))}
                </ul>
                <p className="total">{`Total ${totalCost(bought)} XP`}</p>
              </>
            )}
          </Card>
        )}
        <FoldCard title="Trait costs" hint="what each raise costs" storageKey="kk.traitCosts" className="s12">
          <table className="costs">
            <thead>
              <tr>
                <th scope="col">Trait</th>
                <th scope="col">Experience</th>
              </tr>
            </thead>
            <tbody>
              {TRAIT_COSTS.map((r) => (
                <tr key={r.trait}>
                  <td>
                    {r.trait}
                    {r.note && <small>{` ${r.note}`}</small>}
                  </td>
                  <td>{r.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </FoldCard>
      </div>
    </>
  );
}
