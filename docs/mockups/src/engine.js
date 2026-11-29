/* KindredKeeper mock-up engine. Shared by the five design mock-ups (e1..e5) so they
   behave identically and differ only in look. Throwaway mock-up code, not product code.
   Exposes one global: window.KK. */
(function () {
  "use strict";

  // ---------- Clan colours (Gothic only) ----------
  const CLANS = {
    "banu-haqim": ["Banu Haqim", "#c9a13a", "#0b0c10", "#c9a13a", "#91742a"],
    brujah: ["Brujah", "#ff5a36", "#0b0c10", "#ff5a36", "#b84127"],
    caitiff: ["Caitiff", "#d9dbe0", "#0b0c10", "#d9dbe0", "#9c9ea1"],
    gangrel: ["Gangrel", "#6fae4a", "#0b0c10", "#6fae4a", "#507d35"],
    hecata: ["Hecata", "#5fae8f", "#0b0c10", "#5fae8f", "#447d67"],
    lasombra: ["Lasombra", "#6c7a9e", "#0b0c10", "#7381a3", "#4e5872"],
    malkavian: ["Malkavian", "#8a5cd0", "#ffffff", "#966cd5", "#634296"],
    ministry: ["The Ministry", "#9c6b3a", "#ffffff", "#a67a4e", "#704d2a"],
    nosferatu: ["Nosferatu", "#8a9a4e", "#0b0c10", "#8a9a4e", "#636f38"],
    ravnos: ["Ravnos", "#d97b2e", "#0b0c10", "#d97b2e", "#9c5921"],
    salubri: ["Salubri", "#d6d2a0", "#0b0c10", "#d6d2a0", "#9a9773"],
    "thin-blood": ["Thin-blood", "#f2f1ee", "#0b0c10", "#f2f1ee", "#aeaeab"],
    toreador: ["Toreador", "#e0518f", "#0b0c10", "#e0518f", "#a13a67"],
    tremere: ["Tremere", "#c81e3a", "#ffffff", "#d6566b", "#90162a"],
    tzimisce: ["Tzimisce", "#9e5a5a", "#ffffff", "#ad7373", "#724141"],
    ventrue: ["Ventrue", "#3b74d6", "#ffffff", "#4f82da", "#2a549a"],
  };

  /** Sets CSS variables on :root for the clan:
   *  --accent, --on-accent, --text, --pip, --pip-border,
   *  --glow (small box-shadow), --glow-lg (larger box-shadow), --glow-text (text-shadow),
   *  --accent-soft (accent at low alpha for fills). Fills [data-clan-name] and [data-clan-initial]. */
  function applyClan(key) {
    const c = CLANS[key] || CLANS.toreador;
    const [label, a, fg, text, border] = c;
    const r = document.documentElement.style;
    r.setProperty("--accent", a);
    r.setProperty("--on-accent", fg);
    r.setProperty("--text", text);
    r.setProperty("--pip", a);
    r.setProperty("--pip-border", border);
    r.setProperty("--glow", `0 0 4px ${a}99`);
    r.setProperty("--glow-lg", `0 0 14px ${a}66, 0 0 3px ${a}aa`);
    r.setProperty("--glow-text", `0 0 6px ${a}aa`);
    r.setProperty("--accent-soft", `${a}22`);
    KK.clanKey = key;
    document.querySelectorAll("[data-clan-name]").forEach((e) => (e.textContent = label));
    document.querySelectorAll("[data-clan-initial]").forEach((e) => (e.textContent = label.replace("The ", "")[0]));
    const sel = document.getElementById("kk-clan");
    if (sel) sel.value = key;
  }

  /** Puts a compact clan-colour picker (a <select>) into the given element. Mock-up control only. */
  function mountControls(el) {
    el.innerHTML =
      '<label style="display:inline-flex;gap:6px;align-items:center;font:12px system-ui,sans-serif">Clan colour ' +
      '<select id="kk-clan" style="font:inherit;background:#111;color:#ddd;border:1px solid #333;border-radius:6px;padding:3px 6px">' +
      Object.entries(CLANS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join("") +
      "</select></label>";
    el.querySelector("select").addEventListener("change", (e) => applyClan(e.target.value));
  }

  // ---------- The character ----------
  const SKILLS = {
    physical: ["Athletics", "Brawl", "Craft", "Drive", "Firearms", "Larceny", "Melee", "Stealth", "Survival"],
    social: ["Animal Ken", "Etiquette", "Insight", "Intimidation", "Leadership", "Performance", "Persuasion", "Streetwise", "Subterfuge"],
    mental: ["Academics", "Awareness", "Finance", "Investigation", "Medicine", "Occult", "Politics", "Science", "Technology"],
  };
  const skillDots = {
    Athletics: 1, Brawl: 1, Drive: 1, Larceny: 1, Stealth: 2,
    Etiquette: 3, Insight: 2, Performance: 2, Persuasion: 3, Streetwise: 1, Subterfuge: 3,
    Academics: 2, Awareness: 2, Finance: 1, Investigation: 1, Occult: 1,
  };

  const character = {
    name: "Marguerite Vale",
    clan: "toreador",
    predator: "Siren",
    generation: 12,
    bloodPotency: 1,
    bloodPotencyEffects: ["Blood surge +2 dice", "Mend 1 superficial per Rouse", "Rouse re-roll for level 1 powers", "Bane severity 2"],
    concept: "Gallery owner who collects secrets",
    ambition: "Own the city's art scene",
    desire: "Get the Rothko back from Julian",
    sire: "Unknown",
    attributes: {
      physical: { Strength: 1, Dexterity: 3, Stamina: 2 },
      social: { Charisma: 4, Manipulation: 3, Composure: 3 },
      mental: { Intelligence: 2, Wits: 2, Resolve: 2 },
    },
    skills: Object.fromEntries(Object.entries(SKILLS).map(([g, list]) => [g, Object.fromEntries(list.map((s) => [s, skillDots[s] || 0]))])),
    specialties: { Persuasion: ["Art buyers"], Etiquette: ["Elysium"], Academics: ["Art history"] },
    disciplines: [
      { name: "Auspex", dots: 1, powers: ["Heightened Senses"] },
      { name: "Celerity", dots: 1, powers: ["Cat's Grace"] },
      { name: "Presence", dots: 2, powers: ["Awe", "Daunt"] },
      { name: "Obfuscate", dots: 1, powers: ["Cloak of Shadows"], outOfClan: true },
    ],
    convictions: [
      { conviction: "Never harm a child", touchstone: "Ellie, my niece" },
      { conviction: "Always repay a debt", touchstone: null },
    ],
    merits: [{ name: "Iron Gullet", dots: 3 }],
    backgrounds: [
      { name: "Contacts (Criminal)", dots: 3 },
      { name: "Herd", dots: 2, from: "predator", note: "blood-bank night shift" },
    ],
    flaws: [{ name: "Prey Exclusion (Mortals)", dots: 1 }],
    budgets: { advantages: [6, 7], flaws: [1, 2] },
    extras: { haven: "Loft above the gallery, Rue Sainte-Anne", notes: "Owes Julian a boon. Do not mention the Rothko at Elysium." },
    tracking: {
      hunger: 2,
      health: { max: 5, superficial: 1, aggravated: 0 },
      willpower: { max: 5, superficial: 1, aggravated: 0 },
      humanity: { rating: 7, stains: 1 },
      experience: { earned: 15, spent: 15 },
    },
    // Preview for the Advance page ("later" list); costs are unverified rules data.
    raises: [
      { what: "Presence 2 → 3", cost: 15 },
      { what: "Obfuscate 1 → 2", cost: 14, outOfClan: true },
      { what: "Subterfuge 3 → 4", cost: 12 },
      { what: "Wits 2 → 3", cost: 15 },
    ],
    otherCharacters: ["Julian Ash", "Sister Inés"],
  };

  // ---------- Trackers ----------
  const t = character.tracking;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const listeners = [];
  const changed = () => listeners.forEach((fn) => fn(KK));

  /** Boxes for "health" or "willpower": array of "agg" | "sup" | "" (aggravated first). */
  function boxes(track) {
    const b = t[track];
    return Array.from({ length: b.max }, (_, i) => (i < b.aggravated ? "agg" : i < b.aggravated + b.superficial ? "sup" : ""));
  }
  /** Click a box: empty → superficial → aggravated → empty. */
  function cycleBox(track, i) {
    const b = t[track];
    const kind = boxes(track)[i];
    if (kind === "") b.superficial++;
    else if (kind === "sup") { b.superficial--; b.aggravated++; }
    else b.aggravated--;
    fit(b); changed();
  }
  function fit(b) {
    b.aggravated = clamp(b.aggravated, 0, b.max);
    b.superficial = Math.max(0, b.superficial);
    // Overflow: each superficial point with no empty box left turns a superficial box into aggravated.
    const over = b.superficial + b.aggravated - b.max;
    if (over > 0) {
      b.superficial -= over;
      const conv = Math.min(over, b.superficial);
      b.superficial -= conv; b.aggravated += conv;
    }
    b.superficial = clamp(b.superficial, 0, b.max - b.aggravated);
  }
  function damage(track, kind, n) { const b = t[track]; kind === "agg" ? (b.aggravated += n) : (b.superficial += n); fit(b); changed(); }
  function heal(track, kind, n) { const b = t[track]; kind === "agg" ? (b.aggravated -= n) : (b.superficial -= n); fit(b); changed(); }
  function setMax(track, n) { const b = t[track]; b.max = clamp(n, 1, 15); fit(b); changed(); }
  /** The "formula says N" value for a max (Health = Stamina + 3, Willpower = Composure + Resolve). */
  function formulaMax(track) {
    const a = character.attributes;
    return track === "health" ? a.physical.Stamina + 3 : a.social.Composure + a.mental.Resolve;
  }
  function setHunger(n) { t.hunger = clamp(n, 0, 5); changed(); }
  function setHumanity(n) { t.humanity.rating = clamp(n, 0, 10); t.humanity.stains = clamp(t.humanity.stains, 0, 10 - t.humanity.rating); changed(); }
  function setStains(n) { t.humanity.stains = clamp(n, 0, 10 - t.humanity.rating); changed(); }
  function setXpEarned(n) { t.experience.earned = Math.max(0, n); changed(); }
  /** Set an attribute or skill dot value (Core page edits). */
  function setTrait(name, n) {
    for (const grp of [character.attributes, character.skills]) for (const g of Object.values(grp)) if (name in g) {
      g[name] = clamp(n, grp === character.attributes ? 1 : 0, 5); changed(); return;
    }
  }

  // ---------- Dice ----------
  const d10 = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return (a[0] % 10) + 1; };

  /** Every name a pool can use: attributes, skills, disciplines (current dots). */
  function traits() {
    const out = {};
    for (const g of Object.values(character.attributes)) Object.assign(out, g);
    for (const g of Object.values(character.skills)) Object.assign(out, g);
    for (const d of character.disciplines) out[d.name] = d.dots;
    return out;
  }
  /** Resolve "dex", "stealth", "animal ken" to a trait name, or throw a readable error. */
  function resolve(word) {
    const w = word.trim().toLowerCase().replace(/\s+/g, " ");
    const names = Object.keys(traits());
    const exact = names.find((n) => n.toLowerCase() === w);
    if (exact) return exact;
    const hits = names.filter((n) => n.toLowerCase().startsWith(w));
    if (hits.length === 1) return hits[0];
    if (hits.length > 1) throw new Error(`"${word}" could be ${hits.join(" or ")}`);
    throw new Error(`I don't know "${word}"`);
  }
  /** Parse "dex + stealth + 1" into { dice, parts:[{label, n}] }. */
  function parsePool(expr) {
    const tokens = expr.replace(/\s*([+-])\s*/g, " $1 ").trim().split(/ (?=[+-] )/);
    let dice = 0; const parts = [];
    for (let tok of tokens) {
      tok = tok.trim(); if (!tok) continue;
      let sign = 1;
      if (tok.startsWith("+ ")) tok = tok.slice(2); else if (tok.startsWith("- ")) { sign = -1; tok = tok.slice(2); }
      if (/^\d+$/.test(tok)) { const n = +tok * sign; dice += n; parts.push({ label: (sign < 0 ? "−" : "+") + tok, n }); continue; }
      const name = resolve(tok); const n = traits()[name] * sign; dice += n; parts.push({ label: `${name} ${Math.abs(n)}`, n });
    }
    if (!parts.length) throw new Error("Nothing to roll");
    return { dice: Math.max(1, dice), parts };
  }

  function score(regular, hunger) {
    const all = regular.concat(hunger);
    const tens = all.filter((d) => d === 10).length;
    const crits = Math.floor(tens / 2);
    const successes = all.filter((d) => d >= 6).length + crits * 2;
    return { successes, crits, hungerTen: hunger.includes(10), hungerOne: hunger.includes(1) };
  }
  function outcome(s, diff) {
    const messy = s.crits > 0 && s.hungerTen;
    if (diff == null) {
      if (s.successes === 0) return s.hungerOne ? ["bestial", "No successes, and a Hunger die shows 1: possible bestial failure"] : ["fail", "No successes"];
      return [messy ? "messy" : s.crits ? "critical" : "success", `${s.successes} success${s.successes === 1 ? "" : "es"}${messy ? ": messy critical" : s.crits ? ": critical" : ""}`];
    }
    if (s.successes >= diff) {
      const m = s.successes - diff;
      return [messy ? "messy" : s.crits ? "critical" : "win", `${messy ? "Messy critical" : s.crits ? "Critical win" : "Win"}: ${s.successes} vs ${diff}, margin ${m}`];
    }
    if (s.hungerOne) return ["bestial", `Bestial failure: ${s.successes} vs ${diff}`];
    return [s.successes === 0 ? "total-fail" : "fail", `${s.successes === 0 ? "Total failure" : "Failure"}: ${s.successes} vs ${diff}`];
  }

  // ---------- Command line ----------
  const log = [];     // entries, oldest first
  const history = []; // typed commands, oldest first
  let nextId = 1;
  let lastRoll = null;

  const HELP = [
    "dex + stealth          roll a pool (short names work)",
    "cha + persuasion + 1 diff 3   add dice, set difficulty",
    "6 diff 2               roll a plain number of dice",
    "reroll                 Willpower re-roll of up to 3 failed normal dice",
    "rouse                  Rouse check (1-5 raises Hunger)",
    "hunger 3 · hunger +1   set or change Hunger",
    "dmg 2 · dmg 1 agg wp   damage Health (or Willpower)",
    "heal 1 · heal 1 agg    heal damage",
    "stain · humanity 6     add a stain, set Humanity",
    "xp +3                  add earned experience",
    "clear                  clear this log",
  ];

  function push(e) { e.id = nextId++; e.time = Date.now(); log.push(e); if (log.length > 60) log.shift(); return e; }

  /** Run one typed command. Returns the log entry. Entry shape:
   *  { id, input, kind: "roll"|"rouse"|"set"|"help"|"error",
   *    text,                          // one-line summary, always present
   *    // roll only:
   *    pool, parts, diff, regular:[n], hunger:[n], successes, crits, result, rerolled? }
   *  result for rolls: "critical"|"messy"|"success"|"win"|"fail"|"total-fail"|"bestial". */
  function run(raw) {
    const input = String(raw || "").trim();
    if (!input) return null;
    history.push(input); if (history.length > 50) history.shift();
    try {
      const entry = exec(input); changed(); return entry;
    } catch (err) {
      const e = push({ input, kind: "error", text: err.message }); changed(); return e;
    }
  }

  function exec(input) {
    let s = input.toLowerCase().replace(/^\//, "");
    const word = (re) => { const m = s.match(re); return m; };
    let m;
    if (s === "help" || s === "?") return push({ input, kind: "help", text: "Commands", lines: HELP });
    if (s === "clear") { log.length = 0; return push({ input, kind: "set", text: "Log cleared" }); }
    if ((m = word(/^rouse(?:\s+(\d))?$/))) {
      const times = +(m[1] || 1); const dice = []; let raised = 0;
      for (let i = 0; i < times; i++) { const d = d10(); dice.push(d); if (d <= 5 && t.hunger < 5) { t.hunger++; raised++; } }
      return push({ input, kind: "rouse", dice, text: `Rouse check: rolled ${dice.join(", ")}. ${raised ? `Hunger rises to ${t.hunger}` : t.hunger >= 5 && dice.some((d) => d <= 5) ? "Already at Hunger 5: frenzy risk" : "Hunger holds at " + t.hunger}` });
    }
    if (s === "reroll" || s === "wp reroll") {
      if (!lastRoll) throw new Error("Nothing to re-roll yet");
      const idx = lastRoll.regular.map((d, i) => (d < 6 ? i : -1)).filter((i) => i >= 0).slice(0, 3);
      if (!idx.length) throw new Error("No failed normal dice to re-roll");
      const regular = lastRoll.regular.slice(); idx.forEach((i) => (regular[i] = d10()));
      t.willpower.superficial++; fit(t.willpower);
      return rollEntry(input, lastRoll.pool, lastRoll.parts, lastRoll.diff, regular, lastRoll.hunger, idx);
    }
    if ((m = word(/^hunger\s+([+-]?)(\d)$/))) { t.hunger = clamp(m[1] ? t.hunger + (m[1] === "-" ? -1 : 1) * +m[2] : +m[2], 0, 5); return push({ input, kind: "set", text: `Hunger ${t.hunger}` }); }
    if ((m = word(/^feed(?:\s+(\d))?$/))) { t.hunger = clamp(t.hunger - +(m[1] || 1), 0, 5); return push({ input, kind: "set", text: `Fed. Hunger ${t.hunger}` }); }
    if ((m = word(/^(dmg|damage|heal)\s+(\d+)(?:\s+(sup|superficial|agg|aggravated))?(?:\s+(hp|health|wp|willpower))?$/))) {
      const track = m[4] && m[4].startsWith("w") ? "willpower" : "health"; const kind = m[3] && m[3].startsWith("a") ? "agg" : "sup";
      const b = t[track]; m[1] === "heal" ? (kind === "agg" ? (b.aggravated -= +m[2]) : (b.superficial -= +m[2])) : (kind === "agg" ? (b.aggravated += +m[2]) : (b.superficial += +m[2]));
      fit(b);
      return push({ input, kind: "set", text: `${track === "health" ? "Health" : "Willpower"}: ${b.superficial} superficial, ${b.aggravated} aggravated of ${b.max}` });
    }
    if ((m = word(/^stain(?:\s+([+-]?\d+))?$/))) { const n = m[1] ? +m[1] : 1; t.humanity.stains = clamp(t.humanity.stains + n, 0, 10 - t.humanity.rating); return push({ input, kind: "set", text: `Stains ${t.humanity.stains}` }); }
    if ((m = word(/^humanity\s+(\d+)$/))) { t.humanity.rating = clamp(+m[1], 0, 10); t.humanity.stains = clamp(t.humanity.stains, 0, 10 - t.humanity.rating); return push({ input, kind: "set", text: `Humanity ${t.humanity.rating}` }); }
    if ((m = word(/^xp\s+\+?(\d+)$/))) { t.experience.earned += +m[1]; return push({ input, kind: "set", text: `Experience earned ${t.experience.earned}` }); }

    // Anything else is a roll: "[roll] <pool> [diff|vs|dc N]"
    s = s.replace(/^(roll|r)\s+/, "");
    let diff = null;
    if ((m = s.match(/\s+(?:diff|vs|dc|difficulty)\s*(\d+)$/))) { diff = +m[1]; s = s.slice(0, m.index); }
    const { dice, parts } = parsePool(s);
    const h = Math.min(t.hunger, dice);
    const regular = Array.from({ length: dice - h }, d10);
    const hunger = Array.from({ length: h }, d10);
    return rollEntry(input, dice, parts, diff, regular, hunger, null);
  }

  function rollEntry(input, pool, parts, diff, regular, hunger, rerolled) {
    const sc = score(regular, hunger);
    const [result, text] = outcome(sc, diff);
    lastRoll = { pool, parts, diff, regular, hunger };
    return push({ input, kind: "roll", pool, parts, diff, regular, hunger, successes: sc.successes, crits: sc.crits, result, rerolled, text: (rerolled ? "Re-roll. " : "") + text });
  }

  /** Completions for a partial command (for autocomplete chips or a palette). */
  function suggest(partial) {
    const p = String(partial || "").toLowerCase();
    const last = p.split(/[+\s]/).pop();
    const cmds = ["roll ", "rouse", "reroll", "hunger ", "feed", "dmg ", "heal ", "stain", "humanity ", "xp +", "help", "clear"];
    if (!p.includes(" ") && !p.includes("+")) {
      const c = cmds.filter((x) => x.startsWith(p) && p);
      const n = Object.keys(traits()).filter((x) => x.toLowerCase().startsWith(p) && p);
      return c.concat(n).slice(0, 8);
    }
    if (!last) return [];
    return Object.keys(traits()).filter((x) => x.toLowerCase().startsWith(last)).slice(0, 8)
      .map((x) => p.slice(0, p.length - last.length) + x.toLowerCase());
  }

  /** Common pools for one-tap chips (useful on phones). */
  const quickPools = ["dex + stealth", "cha + persuasion", "man + subterfuge", "wits + awareness", "res + auspex", "cha + presence"];

  /** Wire a text input as the command line: Enter runs, ArrowUp/Down walk history, Tab completes.
   *  onEntry(entry) is called after each run. Also: pressing "/" anywhere focuses it (unless typing). */
  function bindInput(input, onEntry) {
    let hi = history.length;
    input.setAttribute("autocomplete", "off"); input.setAttribute("autocapitalize", "off"); input.setAttribute("spellcheck", "false");
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const entry = run(input.value); input.value = ""; hi = history.length; if (entry && onEntry) onEntry(entry); e.preventDefault(); }
      else if (e.key === "ArrowUp") { if (hi > 0) { hi--; input.value = history[hi]; } e.preventDefault(); }
      else if (e.key === "ArrowDown") { if (hi < history.length) { hi++; input.value = history[hi] || ""; } e.preventDefault(); }
      else if (e.key === "Tab") { const s = suggest(input.value); if (s.length) { input.value = s[0]; e.preventDefault(); } }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); }
    });
  }

  const NOTICE =
    "Unofficial fan content, not official World of Darkness material. Portions of the materials are the copyrights and trademarks of Paradox Interactive AB, and are used with permission. All rights reserved. For more information please visit worldofdarkness.com.";

  const KK = {
    CLANS, applyClan, mountControls, clanKey: "toreador",
    character, SKILLS, boxes, cycleBox, damage, heal, setMax, formulaMax, setHunger, setHumanity, setStains, setXpEarned, setTrait,
    traits, parsePool, run, log, history, suggest, quickPools, bindInput, HELP, NOTICE,
    /** Call fn(KK) after every state change (tracker edits and commands). */
    subscribe(fn) { listeners.push(fn); },
  };
  window.KK = KK;
  if (typeof document !== "undefined") {
    const start = () => applyClan(character.clan);
    document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
  }
})();
