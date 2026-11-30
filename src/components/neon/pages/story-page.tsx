import type { Advantage } from "@/lib/sheet/types";
import { EDIT_HINT, PageHead, type PageProps } from "../page-parts";
import { Card, FileNotes, Pips, PlainValue } from "../read-only";

const FROM: Record<NonNullable<Advantage["from"]>, string> = {
  predator: "from predator type",
  clan_curse: "from clan curse",
  thin_blood: "thin-blood",
};

function Items({ list }: { list: Advantage[] }) {
  if (list.length === 0) return <p className="none">None in your file.</p>;
  return (
    <ul className="lst">
      {list.map((a) => (
        <li key={a.name}>
          <span className="n2">{a.name}</span>
          <Pips value={a.dots} />
          {a.from && <span className="tag">{FROM[a.from]}</span>}
          {a.note && <span className="note">{a.note}</span>}
        </li>
      ))}
    </ul>
  );
}

function Quote({ title, text, className }: { title: string; text: string | null; className: string }) {
  return (
    <Card title={title} file className={className}>
      {text ? <p className="q">{text}</p> : <p className="q none">Not in your file.</p>}
    </Card>
  );
}

export function StoryPage({ active }: PageProps) {
  const { sheet, warnings } = active;
  const { advantages, flaws } = sheet.budgets;
  const facts = [sheet.predatorType && `Predator: ${sheet.predatorType}`, sheet.generation !== null && `Generation ${sheet.generation}`].filter(Boolean).join(" · ");
  return (
    <>
      <PageHead title="Story" sub={EDIT_HINT} file />
      <div className="grid">
        <Quote title="Concept" text={sheet.concept} className="s8 lg" />
        <Card title="Sire" file className="s4">
          <p className="q">{sheet.sire ?? <span className="none">Not in your file.</span>}</p>
          {facts && <p className="hint">{facts}</p>}
        </Card>
        <Quote title="Ambition" text={sheet.ambition} className="s6" />
        <Quote title="Desire" text={sheet.desire} className="s6" />
        <Card title="Convictions" file className="s12">
          {sheet.convictions.length === 0 ? (
            <p className="none">No convictions in your file yet.</p>
          ) : (
            <ul className="lst">
              {sheet.convictions.map((c, i) => (
                <li key={i}>
                  <span className="n2">{c.conviction}</span>
                  {c.touchstone ? (
                    <span>
                      Touchstone: <b>{c.touchstone}</b>
                    </span>
                  ) : (
                    <span className="none">No touchstone yet</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card
          title="Advantages"
          file
          className="s7"
          aside={
            <span className="bud">
              {advantages.used}
              <small> of {advantages.limit} pts</small>
            </span>
          }
        >
          <h4 className="sub">Merits</h4>
          <Items list={sheet.merits} />
          <h4 className="sub">Backgrounds</h4>
          <Items list={sheet.backgrounds} />
          {sheet.loresheets.length > 0 && (
            <>
              <h4 className="sub">Loresheets</h4>
              <Items list={sheet.loresheets} />
            </>
          )}
        </Card>
        <Card
          title="Flaws"
          file
          className="s5"
          aside={
            <span className="bud">
              {flaws.used}
              <small> of {flaws.limit} pts</small>
            </span>
          }
        >
          <Items list={sheet.flaws} />
        </Card>
        {sheet.extras.map((x) => (
          <Card key={x.key} title={x.key} file className="s6 ex">
            <PlainValue value={x.value} />
          </Card>
        ))}
        <FileNotes warnings={warnings} />
      </div>
    </>
  );
}
