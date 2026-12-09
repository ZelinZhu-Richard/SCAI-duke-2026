// EqualVoice web scorecard. Renders web/data.json (written by scripts/export_web_data.py).
(() => {
  "use strict";

  const pct = (v, d = 1) => (v == null ? "N/A" : `${(v * 100).toFixed(d)}%`);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (id) => document.getElementById(id);
  const SVGNS = "http://www.w3.org/2000/svg";
  const INITIAL_CLIPS = 8;

  const state = { data: null, group: "All", sort: "cer", showAll: false };

  function svg(tag, attrs = {}, text) {
    const el = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (text != null) el.textContent = text;
    return el;
  }

  function renderKpis(d) {
    const k = d.kpis;
    const tiles = [
      ["Audio clips", k.total_samples, `${k.cer_unevaluable} unevaluable for CER`],
      ["Accent groups", k.accent_groups, `reference: ${d.baseline}`],
      ["Clips per group", k.samples_per_group.join("–"), "balanced design"],
      ["Mean CER, all groups", pct(k.overall_cer), `95% CI ${pct(k.overall_cer_ci[0])} – ${pct(k.overall_cer_ci[1])}`],
      ["Intent label coverage", pct(k.intent_coverage, 0), `${k.known_intent} of ${k.total_samples} labeled`],
    ];
    $("kpis").innerHTML = tiles.map(([label, value, sub], i) =>
      `<div class="kpi" id="kpi-${i}"><div class="kpi-label">${esc(label)}</div>` +
      `<div class="kpi-value">${esc(value)}</div><div class="kpi-sub">${esc(sub)}</div></div>`).join("");
  }

  function renderForest(d) {
    const groups = d.groups;
    const W = 760, rowH = 72, top = 34, left = 118, right = 210;
    const H = top + groups.length * rowH + 44;
    const maxHi = Math.max(0, ...groups.map((g) => g.cer_ci[1] ?? 0));
    // Keep at least one 5% tick of axis: an all-zero-error run would otherwise give xMax = 0 and NaN coordinates.
    const xMax = Math.max(0.05, Math.ceil((maxHi * 1.08) / 0.05) * 0.05);
    const x = (v) => left + (v / xMax) * (W - left - right);
    const root = svg("svg", { viewBox: `0 0 ${W} ${H}` });

    const grid = svg("g", { class: "grid" });
    for (let t = 0; t <= xMax + 1e-9; t += 0.05) {
      grid.append(svg("line", { x1: x(t), x2: x(t), y1: top - 10, y2: H - 40 }));
      grid.append(svg("text", { x: x(t), y: H - 20, "text-anchor": "middle", class: "tick" }, `${Math.round(t * 100)}%`));
    }
    root.append(grid);
    root.append(svg("text", { x: (left + W - right) / 2, y: H - 2, "text-anchor": "middle", class: "tick" }, "Character error rate (lower is better)"));

    const base = groups.find((g) => g.is_baseline);
    if (base && base.cer_mean != null) {
      root.append(svg("line", { x1: x(base.cer_mean), x2: x(base.cer_mean), y1: top - 16, y2: H - 40, class: "ref" }));
      root.append(svg("text", { x: x(base.cer_mean) + 6, y: top - 8, class: "tick" }, "reference mean"));
    }

    groups.forEach((g, i) => {
      const cy = top + i * rowH + rowH / 2;
      const row = svg("g", { class: "frow", "data-group": g.name, id: `forest-row-${g.name}` });
      row.append(svg("text", { x: left - 18, y: cy - 2, "text-anchor": "end", class: "glabel" }, g.is_baseline ? `${g.name} (ref)` : g.name));
      row.append(svg("text", { x: left - 18, y: cy + 16, "text-anchor": "end", class: "gn" }, `n = ${g.n}`));
      if (g.cer_mean == null) {
        row.append(svg("text", { x: left + 8, y: cy + 4, class: "gn" }, "N/A: no evaluable references"));
        root.append(row);
        return;
      }
      const [lo, hi] = g.cer_ci;
      const len = Math.max(1, x(hi) - x(lo));
      const delay = `${0.15 + i * 0.12}s`;
      row.append(svg("line", { x1: x(lo), x2: x(hi), y1: cy, y2: cy, stroke: g.color, class: "ci", style: `--len:${len};animation-delay:${delay}` }));
      if (g.name === d.highest_cer_group) {
        row.append(svg("circle", { cx: x(g.cer_mean), cy, r: 15, class: "ring" }));
        row.append(svg("text", { x: x(g.cer_mean), y: cy + 32, "text-anchor": "middle", class: "row-label-hl" }, "highest mean CER"));
      }
      row.append(svg("circle", { cx: x(g.cer_mean), cy, r: 9, fill: g.color, stroke: g.is_baseline ? "#142438" : "#fff", "stroke-width": g.is_baseline ? 2.4 : 2, class: "dot", style: `animation-delay:${delay}` }));
      row.append(svg("text", { x: x(hi) + 14, y: cy + 5, class: "val" }, pct(g.cer_mean)));
      row.append(svg("text", { x: x(hi) + 70, y: cy + 5, class: "ci-text" }, `[${pct(lo)}, ${pct(hi)}]`));
      root.append(row);
    });
    $("forest").replaceChildren(root);
  }

  function renderSignal(d) {
    const hi = d.groups.find((g) => g.name === d.highest_cer_group);
    const base = d.groups.find((g) => g.is_baseline);
    if (!hi || !base || hi.cer_mean == null || base.cer_mean == null) { $("signal").textContent = "Not enough data."; return; }
    // A zero reference mean makes the ratio undefined (0/0 or x/0): show a dash, never "NaN×" or "Infinity×".
    const ratio = base.cer_mean > 0 ? `${(hi.cer_mean / base.cer_mean).toFixed(1)}×` : "—";
    const overlap = hi.cer_ci[0] <= base.cer_ci[1];
    const scale = Math.max(hi.cer_ci[1], base.cer_ci[1]);
    const bar = (g) => `<span>${esc(g.name)}</span><span class="bar"><i style="width:${scale > 0 ? (g.cer_mean / scale) * 100 : 0}%;background:${g.color}"></i></span><b>${pct(g.cer_mean)}</b>`;
    $("signal").innerHTML =
      `<div class="signal-big"><strong>${ratio}</strong><span>${esc(hi.name)} mean CER vs. ${esc(base.name)} (point estimates)</span></div>` +
      `<div class="signal-compare">${bar(hi)}${bar(base)}</div>` +
      `<p class="note">${overlap
        ? `The 95% intervals still overlap (${pct(hi.cer_ci[0])} vs. ${pct(base.cer_ci[1])}). That makes this a signal to investigate, not an established effect.`
        : `The 95% intervals do not overlap, but this group was picked after seeing the data, so treat it as a lead, not a verdict.`}</p>`;
  }

  function renderCoverage(d) {
    $("coverage").innerHTML = d.groups.map((g) => {
      const w = g.n ? (g.n_known / g.n) * 100 : 0;
      return `<span>${esc(g.name)}</span><span class="bar"><i style="width:${w}%;background:${g.color}"></i></span>` +
        `<span class="frac${g.n_known ? "" : " zero"}">${g.n_known}/${g.n}</span>`;
    }).join("");
  }

  function diffLines(ops) {
    const ref = [], heard = [];
    for (const [op, r, h] of ops) {
      if (op === "equal") { ref.push(esc(r)); heard.push(esc(h)); continue; }
      if (r) ref.push(`<span class="d-miss">${esc(r)}</span>`);
      if (h) heard.push(`<span class="d-got">${esc(h)}</span>`);
    }
    return { ref: ref.join(" ") || "<em>(empty)</em>", heard: heard.join(" ") || "<em>(nothing)</em>" };
  }

  function renderChips(d) {
    const names = ["All", ...d.groups.map((g) => g.name)];
    const color = Object.fromEntries(d.groups.map((g) => [g.name, g.color]));
    $("chips").innerHTML = names.map((n) =>
      `<button type="button" class="chip" data-group="${esc(n)}" aria-pressed="${n === state.group}">` +
      `${n === "All" ? "" : `<span class="sw" style="background:${color[n]}"></span>`}${esc(n)}</button>`).join("");
  }

  function renderClips(d) {
    const color = Object.fromEntries(d.groups.map((g) => [g.name, g.color]));
    const order = d.groups.map((g) => g.name);
    let rows = d.samples.filter((s) => state.group === "All" || s.group === state.group);
    if (state.sort === "group") rows = [...rows].sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || (b.cer ?? -1) - (a.cer ?? -1));
    const shown = state.showAll ? rows : rows.slice(0, INITIAL_CLIPS);
    $("clips").innerHTML = shown.map((s, i) => {
      const { ref, heard } = diffLines(s.diff);
      const meter = Math.min(1, s.cer ?? 0) * 100;
      const intent = s.known_intent
        ? `<div class="clip-intent">Intent <b>${esc(s.true_intent)}</b> → routed to <span class="${s.predicted_intent === s.true_intent ? "" : "wrong"}">${esc(s.predicted_intent)}</span></div>`
        : "";
      return `<li class="clip" id="clip-${i}" data-file="${esc(s.file)}">
        <div class="clip-meta"><span class="clip-group"><span class="sw" style="background:${color[s.group]}"></span>${esc(s.group)}</span>
          <span class="clip-file">${esc(s.file)}</span></div>
        <div class="clip-lines"><div class="ref"><span class="lab">Said</span>${ref}</div>
          <div class="heard"><span class="lab">Heard</span>${heard}</div></div>
        <div class="clip-cer"><small>CER</small><b>${pct(s.cer)}</b><div class="meter"><i style="width:${meter}%;background:${color[s.group]}"></i></div></div>
        ${intent}</li>`;
    }).join("");
    const btn = $("more");
    btn.hidden = rows.length <= INITIAL_CLIPS;
    btn.textContent = state.showAll ? "Show fewer" : `Show all ${rows.length} clips`;
  }

  function renderMethod(d) {
    const m = d.methodology;
    const items = [
      ["Character error rate", `Levenshtein edits ÷ reference length per utterance; group value is the utterance mean with a ${m.cer_interval.replace(/_/g, " ")}.`],
      ["Intent accuracy", `Only rows with a known ground-truth intent, with ${m.rate_interval.replace(/_/g, " ")}s. No labels → N/A, never 0.`],
      ["Disparity", `Jeffreys-smoothed error ratio vs. ${d.baseline}, with a ${m.disparity_interval.replace(/_/g, " ")}.`],
      ["Reproducible", `Fixed seed ${m.seed}. ${m.assumptions[0]}`],
    ];
    $("method-grid").innerHTML = items.map(([t, b]) => `<div><dt>${esc(t)}</dt><dd>${esc(b)}</dd></div>`).join("");
  }

  function wire() {
    $("chips").addEventListener("click", (e) => {
      const b = e.target.closest(".chip");
      if (!b) return;
      state.group = b.dataset.group; state.showAll = false;
      renderChips(state.data); renderClips(state.data);
    });
    $("sort").addEventListener("change", (e) => { state.sort = e.target.value; renderClips(state.data); });
    $("more").addEventListener("click", () => { state.showAll = !state.showAll; renderClips(state.data); });
  }

  fetch("data.json")
    .then((r) => { if (!r.ok) throw new Error(`data.json: HTTP ${r.status}`); return r.json(); })
    .then((d) => {
      state.data = d;
      renderKpis(d); renderForest(d); renderSignal(d); renderCoverage(d);
      renderChips(d); renderClips(d); renderMethod(d); wire();
      document.documentElement.dataset.ready = "1";
    })
    .catch((err) => {
      document.querySelector("main").insertAdjacentHTML("afterbegin",
        `<p class="wrap note" style="margin-top:24px">Could not load data.json (${esc(err.message)}). Run <code>python scripts/export_web_data.py</code> and serve this folder with <code>python -m http.server</code>.</p>`);
    });
})();
