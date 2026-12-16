const pptxgen = require("pptxgenjs");
const SKILL = process.argv[2], OUT = process.argv[3];
const { applyTheme } = require(SKILL + "/scripts/apply_theme.js");

const THEME = { name: "TenderShield", headFontFace: "Cambria", bodyFontFace: "Calibri",
  colors: { dk1: "1B1B1B", lt1: "FFFFFF", dk2: "005EA2", lt2: "F0F0F0", accent1: "005EA2", accent2: "B50909",
            accent3: "5A6B7B", accent4: "7FAFD3", accent5: "D9E7F2", accent6: "3D3D3D", hlink: "005EA2", folHlink: "5A6B7B" } };
const HEX = { blue: "005EA2", ink: "1B1B1B", grey: "F0F0F0", red: "B50909", mute: "5A6B7B", pale: "D9E7F2", white: "FFFFFF" };

(async () => {
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
  pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
  pres.title = "TenderShield Nexus - Partial Results";
  const C = pres.SchemeColor;

  pres.defineSlideMaster({
    title: "Title only", background: { color: C.background1 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.5, y: 0.3, w: 12.33, h: 0.75, fontSize: 30, bold: true,
          color: C.text1, fontFace: THEME.headFontFace, valign: "middle", margin: 0 }, text: "" } },
      { text: { text: "TenderShield Nexus  |  Partial results  |  Real World Bank India data, run 13 Nov 2026",
          options: { x: 0.5, y: 7.05, w: 9, h: 0.3, fontSize: 10, color: C.accent3, margin: 0 } } },
    ],
    slideNumber: { x: 12.3, y: 7.05, w: 0.6, h: 0.3, fontSize: 10, color: C.accent3, align: "right" },
  });

  const card = (slide, name, x, y, w, h, fill) => slide.addShape(pres.shapes.ROUNDED_RECTANGLE,
    { x, y, w, h, rectRadius: 0.08, fill: { color: fill }, line: { color: fill }, objectName: name });
  const txt = (slide, name, text, opts) => slide.addText(text, { isTextBox: true, objectName: name, margin: 0, valign: "top", ...opts });

  // ---------------- Slide 1 ----------------
  pres.addSection({ title: "Partial results" });
  const s1 = pres.addSlide({ masterName: "Title only", sectionTitle: "Partial results" });
  s1.addText("Implementation results: one real tender, end to end", { placeholder: "title" });

  // Data collected: stat callouts
  const stats = [
    ["134", "real Indian tender notices processed", "World Bank procurement notices API"],
    ["7,434", "Indian contract awards, 3,496 suppliers", "World Bank contract awards"],
    ["9,454 + 152", "CPV codes + hand-labelled Indian lines", "classifier training and evaluation"],
    ["92,802", "Prozorro lots, 238,228 bids", "expected-bidders model"],
  ];
  stats.forEach(([big, label, src], i) => {
    const x = 0.5 + i * 3.13, y = 1.2, w = 2.95, h = 1.4;
    card(s1, `stat-${i}`, x, y, w, h, HEX.grey);
    txt(s1, `stat-${i}-num`, big, { x: x + 0.2, y: y + 0.12, w: w - 0.4, h: 0.55, fontSize: 28, bold: true, color: C.accent1, fontFace: THEME.headFontFace });
    txt(s1, `stat-${i}-label`, label, { x: x + 0.2, y: y + 0.66, w: w - 0.4, h: 0.45, fontSize: 13, color: C.text1 });
    txt(s1, `stat-${i}-src`, src, { x: x + 0.2, y: y + 1.12, w: w - 0.4, h: 0.2, fontSize: 10, color: C.accent3 });
  });

  txt(s1, "flow-heading", "Ukai Dam, Gujarat (World Bank notice OP00460403): tender PDF to SME matches",
      { x: 0.5, y: 2.8, w: 12.33, h: 0.35, fontSize: 16, bold: true, color: C.text1 });

  const steps = [
    ["1  Tender PDF", ["Notice lists 7 works", "Each with its own cost", "No overall estimate"]],
    ["2  Requirements", ["All 7 works extracted, each with its cost", "Total: ₹46.84\u00A0cr", "4 capability categories"]],
    ["3  Dependency graph", []],
    ["4  Packages", ["1 contract → 3 packages", "Score 0.09 → 0.49", "Best in 89% of 300 weight tests"]],
    ["5  SME matches", ["SME candidates:", "P1 795 · P2 162 · P3 2", "One contract: 0"]],
  ];
  const fw = 2.3, gap = 0.21, fy = 3.25, fh = 3.05;
  steps.forEach(([head, lines], i) => {
    const x = 0.5 + i * (fw + gap);
    card(s1, `step-${i}`, x, fy, fw, fh, i === 4 ? HEX.blue : HEX.pale);
    const ink = i === 4 ? C.background1 : C.text1;
    txt(s1, `step-${i}-head`, head, { x: x + 0.18, y: fy + 0.18, w: fw - 0.36, h: 0.4, fontSize: 16, bold: true, color: i === 4 ? C.background1 : C.accent1 });
    if (lines.length) txt(s1, `step-${i}-body`, lines.map((l, k) => ({ text: l, options: { breakLine: k < lines.length - 1 } })),
        { x: x + 0.18, y: fy + 0.7, w: fw - 0.36, h: fh - 0.9, fontSize: 14, color: ink, paraSpaceAfter: 6 });
    if (i < 4) s1.addShape(pres.shapes.ISOSCELES_TRIANGLE, { x: x + fw + 0.01, y: fy + fh / 2 - 0.08, w: 0.2, h: 0.16, rotate: 90,
        fill: { color: HEX.mute }, line: { color: HEX.mute }, objectName: `arrow-${i}` });
  });
  // Step 2 capability chips
  // Step 3: mini dependency graph (4 nodes)
  const gx = 0.5 + 2 * (fw + gap), gy = fy + 0.72;
  const nodes = { C: [gx + 0.4, gy], E: [gx + 1.5, gy], T: [gx + 0.4, gy + 0.85], O: [gx + 1.5, gy + 0.85] };
  const edge = (a, b, strong) => {
    const [x1, y1] = nodes[a], [x2, y2] = nodes[b];
    s1.addShape(pres.shapes.LINE, { x: Math.min(x1, x2) + 0.2, y: Math.min(y1, y2) + 0.2, w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001,
      flipV: (x2 - x1) * (y2 - y1) < 0, line: { color: strong ? HEX.red : "A6B4C2", width: strong ? 3.5 : 1, dashType: strong ? "solid" : "dash" },
      objectName: `dep-${a}${b}` });
  };
  [["C", "E"], ["C", "T"], ["C", "O"], ["E", "T"], ["E", "O"]].forEach(([a, b]) => edge(a, b, false));
  edge("T", "O", true);
  Object.entries(nodes).forEach(([k, [x, y]]) => {
    s1.addShape(pres.shapes.OVAL, { x, y, w: 0.4, h: 0.4, fill: { color: HEX.blue }, line: { color: HEX.white, width: 1.5 }, objectName: `node-${k}` });
    txt(s1, `node-${k}-label`, k, { x, y, w: 0.4, h: 0.4, fontSize: 14, bold: true, color: C.background1, align: "center", valign: "middle" });
  });
  txt(s1, "dep-caption", [
    { text: "C Civil · E Electrical", options: { breakLine: true } },
    { text: "T CCTV · O SCADA", options: { breakLine: true } },
    { text: "Red: moderate link (kept together)", options: { breakLine: true, color: C.accent2, bold: true } },
    { text: "Dashed: weak (separable)", options: {} } ],
    { x: gx + 0.18, y: fy + 2.0, w: fw - 0.3, h: 0.95, fontSize: 11, color: C.text1 });

  txt(s1, "s1-note", "SCADA gate control is currently labelled O&M (should be control systems): a known classification error. Indian award evidence covers 1992 to Jan 2020.",
      { x: 0.5, y: 6.47, w: 12.33, h: 0.4, fontSize: 11, italic: true, color: C.accent3 });
  s1.addNotes("Data: 134 real World Bank India Invitations for Bids were run through the system; 88 produced a plan, 32 had no scope in the notice, 14 had no usable text. " +
    "SME proposals come only from Indian World Bank contract awards (7,434 awards, 3,496 suppliers, 1992 to January 2020). Prozorro (Ukraine) only trains the expected-bidders model. " +
    "Ukai Dam: the notice lists seven works with separate estimated costs adding to Rs 46.84 crore. The system extracted all seven with their costs. " +
    "Packages: P1 civil works Rs 25.06 cr, P2 dam-top lighting Rs 6.51 cr, P3 CCTV/fire safety + SCADA Rs 15.27 cr. CCTV and SCADA stay together because of an interface/safety dependency. " +
    "The recommendation is decision support only; the procurement authority decides.");

  // ---------------- Slide 2 ----------------
  const s2 = pres.addSlide({ masterName: "Title only", sectionTitle: "Partial results" });
  s2.addText("System outputs and evaluation", { placeholder: "title" });

  txt(s2, "cmp-heading", "Original vs proposed structure (Ukai Dam, ₹46.84 cr)", { x: 0.5, y: 1.2, w: 7.3, h: 0.35, fontSize: 16, bold: true, color: C.text1 });
  const H = (t) => ({ text: t, options: { bold: true, color: HEX.white, fill: { color: HEX.blue } } });
  const rows = [
    [H("Measure"), H("One contract"), H("P1 Civil"), H("P2 Electrical"), H("P3 CCTV, SCADA")],
    ["Value", "₹46.84 cr", "₹25.06 cr", "₹6.51 cr", "₹15.27 cr"],
    ["Turnover required (30%)", "₹14.05 cr", "₹7.52 cr", "₹1.95 cr", "₹4.58 cr"],
    ["Suppliers with evidence", "1", "1,119", "230", "6"],
    ["SME candidates", "0", "795", "162", "2"],
    ["Expected bidders (model)", "0.25", "2.8", "2.4", "0.2"],
  ];
  s2.addTable(rows, { x: 0.5, y: 1.6, w: 7.3, colW: [2.2, 1.25, 1.15, 1.25, 1.45], fontSize: 13, fontFace: THEME.bodyFontFace, color: HEX.ink,
    border: { type: "solid", pt: 0.75, color: "C8CFD6" }, fill: { color: HEX.white }, valign: "middle", rowH: 0.42, objectName: "comparison-table" });
  txt(s2, "cmp-note", "Score 0.093 → 0.489 across 15 feasible structures. P3 has thin evidence: few Indian suppliers have done both CCTV and SCADA.",
      { x: 0.5, y: 4.45, w: 7.3, h: 0.45, fontSize: 12, color: C.accent3 });

  // Evaluation chart
  txt(s2, "eval-heading", "Classifier on held-out Indian tender lines", { x: 8.2, y: 1.2, w: 4.63, h: 0.35, fontSize: 16, bold: true, color: C.text1 });
  s2.addChart(pres.charts.BAR, [
    { name: "Before (CPV only)", labels: ["Accuracy", "Macro-F1"], values: [0.63, 0.50] },
    { name: "After (+ Indian labels)", labels: ["Accuracy", "Macro-F1"], values: [0.84, 0.79] },
  ], { x: 8.2, y: 1.55, w: 4.63, h: 2.6, barDir: "col", barGapWidthPct: 60, chartColors: ["A6B4C2", HEX.blue],
    showValue: true, dataLabelPosition: "outEnd", dataLabelFormatCode: "0.00", dataLabelFontSize: 12, dataLabelColor: HEX.ink, dataLabelFontFace: "+mn-lt",
    valAxisHidden: true, valAxisMaxVal: 1, valAxisMinVal: 0, valGridLine: { style: "none" }, catGridLine: { style: "none" },
    catAxisLabelColor: HEX.ink, catAxisLabelFontSize: 12, catAxisLabelFontFace: "+mn-lt",
    showLegend: true, legendPos: "b", legendFontSize: 11, legendFontFace: "+mn-lt", legendColor: HEX.ink, objectName: "classifier-chart" });

  // Metric stats row
  const ms = [["0.91", "extraction precision", "89 held-out lines, 47 notices"],
              ["0.691", "bidder-model deviance", "vs 0.701 baseline, 14,170 lots"],
              ["89%", "recommendation stability", "300 random weight changes"]];
  ms.forEach(([n, l, sub], i) => {
    const x = 0.5 + i * 2.5, y = 5.1;
    card(s2, `metric-${i}`, x, y, 2.35, 1.1, HEX.grey);
    txt(s2, `metric-${i}-num`, n, { x: x + 0.18, y: y + 0.1, w: 2.0, h: 0.5, fontSize: 24, bold: true, color: C.accent1, fontFace: THEME.headFontFace });
    txt(s2, `metric-${i}-label`, [{ text: l, options: { breakLine: true, fontSize: 12, color: C.text1 } }, { text: sub, options: { fontSize: 10, color: C.accent3 } }],
        { x: x + 0.18, y: y + 0.6, w: 2.05, h: 0.45 });
  });

  // Limitations / pending
  card(s2, "limits-card", 8.2, 4.4, 4.63, 2.5, HEX.white);
  s2.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 8.2, y: 4.4, w: 4.63, h: 2.5, rectRadius: 0.08, fill: { color: HEX.white },
    line: { color: HEX.red, width: 1.25 }, objectName: "limits-frame" });
  txt(s2, "limits-heading", "Limitations and pending work", { x: 8.4, y: 4.52, w: 4.3, h: 0.35, fontSize: 15, bold: true, color: C.accent2 });
  const lim = [
    "Supplier relationships: 0 found; no Indian bid data, false-positive rate not measured",
    "Indian award evidence ends Jan 2020",
    "Supplier names not merged (e.g. three Alstom entries)",
    "Not yet measured: extraction recall, matching precision, packages vs expert",
    "152 labels need expert review",
  ];
  txt(s2, "limits-list", lim.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < lim.length - 1 } })),
      { x: 8.4, y: 4.92, w: 4.3, h: 1.9, fontSize: 12, color: C.text1, paraSpaceAfter: 3 });

  s2.addNotes("Classifier accuracy is measured on 81 scope lines from 47 held-out notices that were never used for training or tuning. " +
    "Settings (lead-in stripping, label weight 8, lexicon weight 0.8) were chosen on the train half only. " +
    "Extraction precision 0.91 is optimistic: the extraction rules were built while looking at all 134 notices. " +
    "Expected-bidders model is trained on Ukrainian Prozorro lots and used for India only as an indicator. " +
    "Relationship detection could not be demonstrated on Indian data because no Indian bid records were available. " +
    "Files: docs/results/real-data-check in the repository.");

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})();
