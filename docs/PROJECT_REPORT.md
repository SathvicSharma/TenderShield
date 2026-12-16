# TenderShield: project report

A plain-language reference for anyone who wants to understand what TenderShield is, how it works, what it
was tested on and how to run it. Every number below comes from a run recorded in this repository. The
section "Where the numbers come from" says which file.

---

## 1. In one paragraph

TenderShield is a decision-support tool for public procurement in India, built around UN Sustainable
Development Goal 9.3 (access for small enterprises to value chains). It does two jobs. **First**, it reads
a large government tender and proposes how to split it into smaller, technically sound packages so that
small and medium enterprises (SMEs) can bid, showing the evidence for every package and the suppliers
who could do the work. **Second**, once bids arrive, it checks every bidder against the tender's rules,
looks for relationships between bidders that deserve a second look, and turns each concern into a cited
case file. The finished evidence is fingerprinted and anchored on a blockchain test network, so any later
edit is visible.

The guiding rule: **AI finds the signals, rules verify the facts, the chain protects the evidence, and
people make the decision.** TenderShield never awards a contract, never declares a firm qualified and
never calls a relationship collusion.

---

## 2. The problem

- Large public contracts are often tendered as one package. Only big firms meet the turnover and
  experience requirements, so SMEs are shut out even when they could do most of the work.
- Splitting a contract is not free: some parts must stay together (for example, safety control logic and
  the software that runs it are certified together). Officers need to see these trade-offs, not guess.
- Auditing bids is manual. A suspicious tender usually shows several weak signals at once (shared
  directors, repeated co-bidding, near-identical proposals, close prices) that only make sense together.
- Evidence must hold up later. If a document or decision changes after the fact, an auditor needs to be
  able to prove it.

---

## 3. What the product does

### 3.1 Restructuring (primary objective)

1. **Read the tender.** Upload the tender PDF; optionally add the Scope of Work, the technical
   specification and the Bill of Quantities (BOQ, CSV or Excel).
2. **Find the work items** in the text or the BOQ, each linked to its document, page or row.
3. **Classify each item into one of 13 capabilities** (civil, electrical, ICT and control systems,
   signalling, telecom, operation and maintenance, and so on) with a trained classifier.
4. **Value each component**, in this order of preference: BOQ amounts, amounts in the text, a share of
   the stated estimate (flagged as an assumption), unknown. Officers can override values.
5. **Map technical dependencies** between components (safety, interface, schedule, installation), from a
   written table of engineering rules plus cues in the text. Strong links are hard constraints: those
   components are never split apart.
6. **Generate every feasible package structure** and score each one:

   `value = 0.20 × competition + 0.25 × coverage + 0.25 × SME access − 0.10 × coordination − 0.15 × integration risk − 0.05 × scale loss`

   The current single contract is always shown as Scenario A, and it wins whenever splitting does not pay
   for itself. A robustness test re-scores with randomly perturbed weights 300 times and reports how
   often the recommendation stays best.
7. **Find suppliers for each package** from real Indian contract-award records, checking scale with the
   CPWD similar-work rule (one past work of 80%, two of 50% or three of 40% of the package value).
8. **Produce a PDF dossier** (sections A to F) for the procurement committee.

### 3.2 Bid assurance (secondary objective)

| Step | What happens |
|---|---|
| Rule extraction | Tender clauses become machine-checkable rules (pattern extractor by default, Claude optional). Each rule keeps its clause and page. |
| Compliance | A deterministic engine checks every bidder against every rule: PASS, FAIL, UNKNOWN or N/A. **Missing evidence is UNKNOWN, never FAIL.** |
| Entity resolution | Matches directors, addresses and contacts across bidders, even when spelled differently. |
| Relationship graph | Vendors, directors, premises, tenders and documents in one graph. |
| Proposal similarity | Compares technical bids by document, section and passage, against the tender's own median. |
| Bid behaviour | Co-bidding, win rotation, price closeness and submission timing, judged against what chance would produce, plus an Isolation Forest for unusual combinations. |
| Findings | Signals are escalated only when independent evidence families agree (see below). |
| Robustness | "Remove this evidence" re-scores the finding live, so an officer can see whether it still holds. |
| Human decision | The officer records Verified, Further review or Dismissed. It goes into a hash-chained audit trail. |
| Evidence integrity | Snapshot of rulebook, results, findings, audit trail and document fingerprints, hashed with SHA-256 and anchored on MST Testnet. |

**Escalation rule.** Evidence comes in three families: corporate (director, address, contact),
behavioural (co-bidding, rotation, prices, timing) and document (proposal similarity).

| Level | Rule |
|---|---|
| HIGH | support ≥ 0.90, behavioural evidence present, at least 2 independent families |
| MEDIUM | support ≥ 0.45, at least 2 independent families |
| LOW | evidence present but not corroborated: relationship noted, not escalated |

The Isolation Forest adds support but never counts as a family by itself.

---

## 4. Screens in the app

| Screen | What an officer sees |
|---|---|
| Tenders | Upload a tender PDF, or open an existing one |
| Restructuring plan | Recommended packages, dependency map, scenario comparison, capability components, dossier download |
| Assurance overview | Compliance donut, findings by severity, bids against the estimate, bidder table |
| Rules & compliance | Matrix of every bidder against every rule; click a cell for the clause and the evidence |
| Relationship graph | Interactive graph; trace the connection between any two vendors |
| Bid intelligence | Bidder pairs ranked by proposal similarity, with section scores and matching passages |
| Findings | Each finding with its evidence, reasoning chain, robustness report and the officer's decision |
| Evidence integrity | 3D evidence stack, commitment workflow, wallet commit on MST Testnet and verification |
| Product page (`/product`) | Public overview of the product for visitors |

Roles: **viewer** (read only), **officer** (upload, run analyses, record decisions) and **admin** (manage
users). The signed-in user is recorded as the actor in the audit trail.

---

## 5. Architecture and technology

```text
React dashboard (TypeScript, Vite, TanStack Query, Cytoscape.js)
        │  REST API
        ▼
FastAPI backend (Python)
  ├─ restructuring/  components, classifier, dependencies, packaging, matching, dossier
  ├─ market/         supplier store built from real award data
  ├─ nlp/            clause segmentation, pattern and LLM rule extraction
  ├─ compliance/     deterministic rule engine
  ├─ entities/       entity resolution (rapidfuzz)
  ├─ graph/          relationship graph (NetworkX)
  ├─ intelligence/   proposal similarity, bid behaviour, Isolation Forest
  ├─ reasoning/      findings, scoring, counterfactuals
  └─ evidence/       audit chain, evidence bundle, dossier data
        │
        ▼
SQLite (local) or PostgreSQL (Alembic migrations)
        │
        ▼
Solidity contract on MST Testnet (Hardhat), signed with the BridgeKey wallet
```

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, TanStack Query, React Router, Cytoscape.js, lucide icons |
| Backend | Python, FastAPI, Pydantic, JWT sessions with roles |
| ML and NLP | scikit-learn (logistic regression, HistGradientBoosting, Isolation Forest), TF-IDF, optional sentence-transformers, rapidfuzz, NetworkX, pypdf |
| Optional LLM | Claude for rule extraction (`TS_EXTRACTOR=llm`), with automatic fallback to the pattern extractor |
| Reports | ReportLab PDF dossier |
| Data store | SQLite by default, PostgreSQL with Alembic |
| Blockchain | Solidity contract `TenderShieldEvidence.sol`, Hardhat, MST Testnet (chain ID 91562037) |
| Deployment | Dockerfile, docker-compose (PostgreSQL + app), `render.yaml` |

---

## 6. Data used

| Dataset | Size | Used for |
|---|---|---|
| World Bank Major Contract Awards (CC BY 4.0) | about 244,000 rows; **7,434 Indian awards** kept after cleaning, from **3,496 Indian suppliers** (2,858 small and 638 large by size proxy) | The supplier evidence base for proposing SMEs |
| World Bank procurement notices, India | 500 notices, of which **134** are Invitations for Bids | The real tenders the system was tested on |
| CPV 2008 vocabulary (EU) | 9,454 codes | Training the capability classifier |
| Prozorro (Ukraine, CC BY 4.0) | 92,802 lots, 238,228 bids, 95,272 contracts | Training the expected-bidders model only; never used to propose Indian suppliers |
| Hand-labelled Indian tender lines (made in this project) | 152 lines from 85 notices | Teaching Indian phrasing (train half) and measuring it (test half) |

The demo tender **TN-2026-014** ("Integrated Traffic Management System & Smart Road Works", 6 bidders) is
synthetic. It has planted scenarios so every feature can be shown, and it is only enabled for local
rehearsal (`TS_ENABLE_DEMO=1`).

---

## 7. Models and how well they work

| Stage | Method | Measured result |
|---|---|---|
| Requirement extraction | Rule-based: line-item tables, "Details of Works" lists, labelled fields, boilerplate filter | **Precision 0.91** on 89 held-out lines from 47 notices (recall not measured) |
| Capability classification | TF-IDF (word 1–2-grams + character 3–5-grams) + logistic regression, blended with a keyword lexicon | **Held-out Indian lines: accuracy 0.84, macro-F1 0.79** (up from 0.63 / 0.50). CPV 5-fold CV: accuracy 0.79, macro-F1 0.74 |
| Expected bidders | HistGradientBoosting, Poisson loss, trained on 92,438 Prozorro lots | Poisson deviance 0.691 vs 0.701 baseline on 14,170 later lots. Ukrainian data, used as an indicator only |
| Dependencies, packaging, SME matching | Written engineering rules, exhaustive search, CPWD scale rule | Not yet compared with experts |
| Bid anomalies | Isolation Forest (300 trees) | Adds support only |
| Proposal similarity | TF-IDF, or sentence-transformers with `TS_EMBEDDING_BACKEND=sbert` | Compared against each tender's median |

---

## 8. Results on real tenders

All 134 Indian Invitations for Bids were run through the system:

| Outcome | Notices |
|---|---|
| Restructuring plan produced | 88 |
| No scope found (the notice only says "see the bidding document") | 32 |
| No usable text (TenderShield does not read scanned PDFs) | 14 |

### Worked example: Ukai Dam, Gujarat (notice OP00460403)

The notice lists seven civil and electro-mechanical works with separate estimated costs, ₹46.84 crore in
total. TenderShield read all seven and their costs.

- **Original structure:** one contract worth ₹46.84 cr, score 0.093.
- **Recommended:** 3 packages, score 0.489, best of 15 feasible structures, all within SME size:

| Package | Scope | Value | Turnover required | Suppliers meeting scale | SME candidates |
|---|---|---|---|---|---|
| P1 | Civil works (4 works) | ₹25.06 cr | ₹7.52 cr | 373 | 795 |
| P2 | Dam-top lighting and electrification | ₹6.51 cr | ₹1.95 cr | 141 | 162 |
| P3 | CCTV and fire safety + SCADA monitoring | ₹15.27 cr | ₹4.58 cr | 5 | 2 |

- CCTV and SCADA stay together because they share an interface and safety dependency.
- The 3-package structure stays best in **89%** of 300 weight perturbations.
- Known error: the SCADA work was classified as operation and maintenance instead of control systems.

The other three test tenders (Gurugram Metro viaduct, a 132 kV substation in Uttarakhand, a millet
processing plant in Maharashtra) are each a single trade, so TenderShield correctly kept them as one
contract.

### Demo tender TN-2026-014 (planted scenarios)

| Scenario | Vendors | Result |
|---|---|---|
| Multi-signal case | A + B | **HIGH**, 8 evidence items, robustness 100% (shared director and address, 9 common tenders, alternating wins, 80.8% proposal similarity) |
| Single weak relationship | C + D | LOW: shared director only, not escalated |
| Compliance failure | E | FAIL: ISO 9001 certificate expired before the bid date |
| Missing information | F | UNKNOWN: ownership disclosure missing, raised as a data-quality finding |

---

## 9. Evidence integrity and blockchain

- Every officer action is written to an audit log where each entry includes the hash of the one before
  it, so removing or editing an entry breaks the chain.
- Finalising creates a **snapshot**: the hash of the rulebook, compliance results, findings, audit trail
  and the SHA-256 of every stored document, combined into one bundle hash.
- The officer commits that hash on **MST Testnet** from the BridgeKey wallet. Documents never leave the
  server; only the hash goes on chain.
- **Verify integrity** recomputes the hash and compares it with the stored value and the on-chain record.
  Any change to a document, finding or decision shows up as a mismatch, and the changed layer is
  highlighted.
- Contract: `0xC5a5Eae08f4c33A720073AF5379667cb662d8D80` on MST Testnet. A demo snapshot was committed and
  its on-chain hash matches the backend.

What this proves: the committed evidence has not changed since it was sealed. What it does not prove: that
the original documents were truthful, or that a detected pattern was illegal.

---

## 10. Running it

```bash
make setup && make data && make market   # install, download real data, train models, build supplier store
make user EMAIL=you@dept.gov.in ROLE=admin
make run                                  # API on http://localhost:8000 (docs at /docs)
make web                                  # dashboard on http://localhost:5173
```

Other useful targets: `make test` (backend tests), `make up` (Docker Compose with PostgreSQL),
`make seed` (load the demo tender for rehearsal), `make web-build`.

For a live demo, the files to upload and a suggested order are in
[`demo-datasets/README.md`](../demo-datasets/README.md).

---

## 11. Quality checks

- Backend: 79 test functions (`backend/tests/`), linted with ruff; can also run against PostgreSQL.
- Smart contract: Hardhat tests in `blockchain/test/`.
- Frontend: TypeScript type-check and production build; the layout was checked at desktop and phone width.
- Evaluation scripts and before/after results are in `docs/results/real-data-check/`.

---

## 12. Limitations and honest caveats

- Scanned PDFs are not read (no OCR).
- Full bidding documents (BOQ, specifications) sit on state e-procurement portals that need bidder
  registration, so the real tests used the published notices only.
- MSME status is a size proxy (largest past award) until Udyam registration data is imported.
- The expected-bidders model is trained on Ukrainian data and is only an indicator for India.
- No Indian bid-level data was available, so relationship screening found nothing in the Indian runs.
- Package scoring and dependency rules have not yet been validated against procurement experts.
- The bid-assurance demo uses a synthetic tender.

---

## 13. Team

| Area | Owner |
|---|---|
| Backend and AI/ML | Samarth S |
| Frontend | Team member |
| Blockchain and dossier | Team member |

---

## 14. Where the numbers come from

| Section | Source in this repository |
|---|---|
| Data, models, real-tender results | `docs/results/real-data-check/README.md`, `backend/models/*.card.json` |
| Restructuring method and scoring formula | `docs/restructuring.md` |
| Assurance pipeline and escalation rule | `docs/pipeline.md` |
| Blockchain deployment | `blockchain/README.md` |
| Demo files | `demo-datasets/README.md` |
