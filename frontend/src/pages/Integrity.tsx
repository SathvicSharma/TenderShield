import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronRight,
  Copy,
  History,
  Layers3,
  Download,
  FileWarning,
  Fingerprint,
  Link2,
  Lock,
  RotateCcw,
  ShieldCheck,
  ShieldX,
  Stamp,
  Wallet,
  ExternalLink,
} from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "../api/client";
import type { Snapshot, Verification } from "../api/types";
import { MST_TESTNET_EXPLORER, TENDERSHIELD_CONTRACT_ADDRESS } from "../blockchain/config";
import { commitEvidenceToBlockchain, connectWallet, contractConfigured, getEvidence, walletError, type EvidenceRecord } from "../blockchain/wallet";
import { ErrorCard, NotLoaded } from "../components/NotLoaded";
import { EvidenceStack, type Layer } from "../components/EvidenceStack";
import { Badge, Button, Callout, Card, HashText, LoadingBlock, openDoc, PageHead, useToast } from "../components/ui";
import { fmtDateTime, humanize, shortAddr, shortHash } from "../lib/format";
import { isNotLoaded, useHealth, useTid, useAuditLog, useSnapshots, useTender } from "../lib/hooks";

type SealState = "idle" | "ok" | "bad" | "empty";

function sealState(result: Verification | null, snapshot: Snapshot | null, chain: EvidenceRecord | null): { state: SealState; chainMatch: boolean } {
  const chainMatch = !!result && !!chain && chain.caseId === snapshot?.snapshot_id && chain.tenderId === snapshot?.tender_id && chain.evidenceHash.toLowerCase() === `0x${result.current_hash}`.toLowerCase() && chain.evidenceHash.toLowerCase() === `0x${snapshot?.bundle_hash}`.toLowerCase() && (!snapshot?.chain_payload || chain.auditHeadHash.toLowerCase() === `0x${snapshot.chain_payload.audit_head_hash}`.toLowerCase());
  if (!snapshot) return { state: "empty", chainMatch };
  const state: SealState = !result ? "idle" : chain && !chainMatch ? "bad" : !result.match ? "bad" : chainMatch ? "ok" : "idle";
  return { state, chainMatch };
}

function statusText(state: SealState, result: Verification | null, chainChecked: boolean) {
  if (state === "empty") return "No evidence snapshot yet";
  if (state === "ok") return "Integrity verified on MST Testnet";
  if (state === "bad") return "Integrity mismatch";
  if (result?.match) return chainChecked ? "Backend hash verified, awaiting chain commitment" : "Backend hash verified, chain not reachable";
  return "Sealed and ready to verify";
}

export function Integrity() {
  const TID = useTid();
  const health = useHealth();
  const tender = useTender();
  const snapshots = useSnapshots();
  const audit = useAuditLog();
  const qc = useQueryClient();
  const toast = useToast();
  const [auditor, setAuditor] = useState(() => {
    try {
      return localStorage.getItem("ts-auditor") ?? "";
    } catch {
      return "";
    }
  });
  const [current, setCurrent] = useState<Snapshot | null>(null);
  const [result, setResult] = useState<Verification | null>(null);
  const [doc, setDoc] = useState("DOC-V001-COMP");
  const [wallet, setWallet] = useState("");
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletMessage, setWalletMessage] = useState("");
  const [dossierHash, setDossierHash] = useState("");
  const [chain, setChain] = useState<EvidenceRecord | null>(null);
  const [chainChecked, setChainChecked] = useState(false);
  const [chainError, setChainError] = useState("");
  const [chainBusy, setChainBusy] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [commitStage, setCommitStage] = useState<"idle" | "wallet" | "pending">("idle");

  useEffect(() => {
    if (!snapshots.data) return;
    // Reloading the demo replaces the snapshot list; drop a selection that no longer exists.
    if (current && !snapshots.data.some((s) => s.snapshot_id === current.snapshot_id)) {
      setCurrent(snapshots.data.at(-1) ?? null);
      setResult(null);
    } else if (!current && snapshots.data.length) setCurrent(snapshots.data[snapshots.data.length - 1]);
  }, [snapshots.data, current]);
  // Snapshot list rows are summaries; fetch the full record (component hashes, chain payload) once selected.
  useEffect(() => {
    if (!current || current.chain_payload) return;
    let active = true;
    api.snapshot(current.snapshot_id).then((snapshot) => { if (active) setCurrent(snapshot); }).catch(() => undefined);
    return () => { active = false; };
  }, [current]);
  useEffect(() => {
    let active = true;
    setChain(null);
    setChainChecked(false);
    setChainError("");
    setTxHash("");
    if (!current || !contractConfigured()) return;
    try { setTxHash(localStorage.getItem(`ts-mst-tx:${TENDERSHIELD_CONTRACT_ADDRESS}:${current.snapshot_id}`) ?? ""); } catch { /* storage disabled */ }
    getEvidence(current.snapshot_id).then((record) => {
      if (active) { setChain(record); setChainChecked(true); }
    }).catch((error) => { if (active) setChainError(walletError(error)); });
    return () => { active = false; };
  }, [current?.snapshot_id]);

  const finalize = useMutation({
    mutationFn: () => api.finalize(TID, auditor),
    onSuccess: (s) => {
      // Add the new snapshot to the cached list first so the selection check above keeps it.
      qc.setQueryData<Snapshot[]>(["snapshots", TID], (old) => [...(old ?? []), s]);
      setCurrent(s);
      setResult(null);
      toast(
        <span>
          Evidence sealed · <span className="mono">{shortHash(s.bundle_hash, 4)}</span>
        </span>,
      );
      return qc.invalidateQueries({ queryKey: ["snapshots"] });
    },
  });
  const verify = useMutation({
    mutationFn: (sid: string) => api.verify(sid),
    onSuccess: setResult,
  });
  async function verifyIntegrity() {
    if (!current) return;
    verify.mutate(current.snapshot_id);
    if (contractConfigured()) {
      setChainBusy(true);
      setChainError("");
      try { setChain(await getEvidence(current.snapshot_id)); setChainChecked(true); }
      catch (error) { setChainError(walletError(error)); setChainChecked(false); }
      finally { setChainBusy(false); }
    }
  }

  async function connect() {
    setWalletBusy(true);
    setWalletMessage("");
    try { setWallet((await connectWallet()).address); }
    catch (error) { setWalletMessage(walletError(error)); }
    finally { setWalletBusy(false); }
  }

  async function commit() {
    if (!current?.chain_payload) return;
    setWalletMessage("");
    setCommitStage("wallet");
    try {
      const committed = await commitEvidenceToBlockchain(current.chain_payload, dossierHash, (hash) => { setTxHash(hash); setCommitStage("pending"); });
      setWallet(committed.auditor);
      setTxHash(committed.transactionHash);
      try { localStorage.setItem(`ts-mst-tx:${TENDERSHIELD_CONTRACT_ADDRESS}:${current.snapshot_id}`, committed.transactionHash); } catch { /* storage disabled */ }
      setResult(null);
      toast("Evidence committed on MST Testnet");
      try { setChain(await getEvidence(current.snapshot_id)); setChainChecked(true); }
      catch (error) { setChainError(walletError(error)); }
    } catch (error) { setWalletMessage(walletError(error)); }
    finally { setCommitStage("idle"); }
  }
  const tamper = useMutation({
    mutationFn: () => api.tamper(doc),
    onSuccess: (r) => toast(<span>{r.change} in <b>{r.filename}</b>. Now verify.</span>),
    onError: (error) => toast(<span>Could not modify the document: {String(error)}</span>),
  });
  const restore = useMutation({
    mutationFn: api.restore,
    onSuccess: (r) => toast(<span>Restored {r.restored.length} document(s)</span>),
    onError: (error) => toast(<span>Could not restore documents: {String(error)}</span>),
  });

  if (tender.isLoading) return <LoadingBlock rows={6} />;
  if (tender.error) return isNotLoaded(tender.error) ? <NotLoaded what="evidence" /> : <ErrorCard error={tender.error} />;
  const docs = tender.data!.documents;
  const dispositions = audit.data?.entries.filter((e) => e.action === "DISPOSITION").length ?? 0;
  const payload = current?.chain_payload;

  const steps = [
    { done: dispositions > 0, title: "Record auditor dispositions", body: `${dispositions} disposition(s) in the audit chain.` },
    { done: !!current, title: "Finalise the evidence package", body: "Freeze the rulebook, compliance results, findings, audit trail and document fingerprints into one SHA-256 hash." },
    { done: !!chain, title: "Commit the hash on-chain", body: "BridgeKey signs the snapshot and audit hashes on MST Testnet." },
    { done: !!result && !!chain && result.match && chain.evidenceHash.toLowerCase() === `0x${result.current_hash}`.toLowerCase(), title: "Verify at any later time", body: "Compare the current backend hash with the immutable MST Testnet record." },
  ];

  const { state } = sealState(result, current, chain);
  const layers: Layer[] = Object.keys(current?.component_hashes ?? { rulebook: 1, compliance: 1, documents: 1, findings: 1, audit_trail: 1 }).map((k) => ({
    key: k,
    label: humanize(k),
    state: result ? (result.changed_components.includes(k) ? "changed" : "intact") : undefined,
  }));
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <>
      <PageHead
        eyebrow="Evidence commitment and verification"
        title="Evidence integrity"
        sub="Documents stay off-chain. Only the fingerprint of the finalised evidence is committed, so any later change to a document, finding or decision shows."
        actions={
          <a className="btn" href={api.dossierUrl(TID)} onClick={openDoc} target="_blank" rel="noreferrer">
            <Download size={15} /> Dossier data (JSON)
          </a>
        }
      />

      <section className={`card integrity-hero integrity-hero--${state}`}>
        <EvidenceStack layers={layers} status={state} />
        <div className="integrity-hero__body">
          <span className="section-label">
            {result ? `Checked ${fmtDateTime(result.verified_at)}` : current ? "Evidence snapshot" : "Step 2 seals the evidence"}
          </span>
          <h2 className="integrity-hero__status">
            {state === "ok" ? <ShieldCheck size={22} /> : state === "bad" ? <ShieldX size={22} /> : <Lock size={20} />}
            {statusText(state, result, chainChecked)}
          </h2>
          {current && (
            <dl className="kv integrity-hero__kv">
              <dt>Snapshot</dt>
              <dd className="mono">{current.snapshot_id}</dd>
              <dt>Sealed</dt>
              <dd>{fmtDateTime(current.created_at)}</dd>
              <dt>Committed hash</dt>
              <dd><HashText value={result?.committed_hash ?? current.bundle_hash} head={16} tail={10} /></dd>
              {result && (
                <>
                  <dt>Current hash</dt>
                  <dd><HashText value={result.current_hash} head={16} tail={10} tone={result.match ? undefined : "fail"} /></dd>
                </>
              )}
            </dl>
          )}
          {result && !result.match && result.changed_documents.map((d) => (
            <Callout key={d.document_id} tone="danger">
              <b>{d.filename}</b> changed since commitment{" "}
              <span className="mono" style={{ fontSize: 11 }}>{shortHash(d.committed_sha256)} → {shortHash(d.current_sha256)}</span>
            </Callout>
          ))}
          <div className="row" style={{ marginTop: 4 }}>
            <Button variant="brand" icon={<Fingerprint size={16} />} disabled={!current} loading={verify.isPending || chainBusy} onClick={verifyIntegrity}>
              Verify integrity
            </Button>
            {result && <span className="muted" style={{ fontSize: 12.5 }}>{result.note}</span>}
          </div>
          {verify.isError && <Callout tone="danger">Verification failed: {String(verify.error)}</Callout>}
          {chainError && <Callout tone="danger">MST Testnet read failed: {chainError}</Callout>}
        </div>
      </section>

      <ol className="progress-steps" aria-label={`Commitment workflow, ${doneCount} of ${steps.length} done`}>
        {steps.map((s, i) => (
          <li key={s.title} className={s.done ? "is-done" : undefined}>
            <span className="progress-steps__num">{s.done ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
            <div>
              <b>{s.title}</b>
              <p>{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="grid grid--2 grid--equal">
        <Card title="Seal the evidence" icon={<Stamp size={15} />} actions={<span className="muted" style={{ fontSize: 12 }}>Steps 1–2</span>}>
          <div className="stack">
            <p className="dim" style={{ fontSize: 13 }}>
              Freezes the rulebook, compliance results, findings, audit trail and document fingerprints into one SHA-256
              snapshot. {dispositions} auditor disposition{dispositions === 1 ? "" : "s"} recorded so far.
            </p>
            <div className="field">
              <label htmlFor="fin-auditor">Finalising auditor</label>
              <input id="fin-auditor" className="input" value={auditor} onChange={(e) => setAuditor(e.target.value)} placeholder="Full name" />
            </div>
            <div>
              <Button variant="brand" icon={<Stamp size={15} />} disabled={!auditor.trim()} loading={finalize.isPending} onClick={() => finalize.mutate()}>
                Finalise and seal
              </Button>
            </div>
            {finalize.isError && <Callout tone="danger">{String(finalize.error)}</Callout>}
          </div>
        </Card>

        <Card title="Commit on MST Testnet" icon={<Wallet size={15} />} actions={<span className="muted" style={{ fontSize: 12 }}>Step 3</span>}>
          <div className="stack">
            <dl className="kv">
              <dt>Network</dt>
              <dd>MST Testnet (91562037)</dd>
              <dt>Wallet</dt>
              <dd className="mono">{wallet ? shortAddr(wallet, 6) : "Not connected"}</dd>
              {contractConfigured() && (
                <>
                  <dt>Contract</dt>
                  <dd>
                    <a className="mono" href={`${MST_TESTNET_EXPLORER}/address/${TENDERSHIELD_CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">
                      {shortAddr(TENDERSHIELD_CONTRACT_ADDRESS, 6)} <ExternalLink size={11} />
                    </a>
                  </dd>
                </>
              )}
              {chain && (
                <>
                  <dt>Recorded</dt>
                  <dd>{fmtDateTime(new Date(Number(chain.recordedAt) * 1000).toISOString())}</dd>
                  <dt>Auditor</dt>
                  <dd className="mono">{shortAddr(chain.auditor, 6)}</dd>
                </>
              )}
              {txHash && (
                <>
                  <dt>Transaction</dt>
                  <dd>
                    <a className="mono" href={`${MST_TESTNET_EXPLORER}/tx/${txHash}`} target="_blank" rel="noreferrer">
                      {shortAddr(txHash, 6)} <ExternalLink size={11} />
                    </a>
                  </dd>
                </>
              )}
            </dl>
            {!contractConfigured() && <Callout>Deploy the contract to MST Testnet, set <span className="mono">VITE_TENDERSHIELD_CONTRACT_ADDRESS</span> in frontend/.env.local, then restart the frontend.</Callout>}
            {payload && !chain && (
              <div className="field">
                <label htmlFor="dossier-hash">Dossier PDF SHA-256 (optional)</label>
                <input id="dossier-hash" className="input mono" value={dossierHash} onChange={(e) => setDossierHash(e.target.value.trim())} placeholder="64 hex characters, or leave empty" />
              </div>
            )}
            <div className="row">
              {chain ? (
                <Badge tone="pass" dot>Evidence committed</Badge>
              ) : wallet ? (
                <Button variant="brand" disabled={!contractConfigured() || !payload} loading={commitStage !== "idle"} onClick={commit}>
                  {commitStage === "wallet" ? "Waiting for BridgeKey" : commitStage === "pending" ? "Transaction pending" : "Commit evidence"}
                </Button>
              ) : (
                <Button icon={<Wallet size={15} />} loading={walletBusy} onClick={connect}>Connect BridgeKey</Button>
              )}
              {wallet && !chain && (
                <a href="https://faucet.mstblockchain.com/" target="_blank" rel="noreferrer" style={{ fontSize: 12.5 }}>Get testnet gas</a>
              )}
            </div>
            {walletMessage && <Callout tone="danger">
              <span>{walletMessage}</span>
              {walletMessage.includes("wallet provider") || walletMessage.includes("BridgeKey was not found") ? (
                <span> Get the <a href="https://chromewebstore.google.com/detail/bridgekey/bfjojdcfenehemjgjlepdjomkpginlkg" target="_blank" rel="noreferrer">BridgeKey Chrome extension</a>, then reopen this page in Chrome.</span>
              ) : null}
            </Callout>}
          </div>
        </Card>
      </div>

      <div className="grid grid--2 grid--equal">
        <Card title="Evidence bundle" icon={<Layers3 size={15} />} flush>
          {current?.component_hashes ? (
            <table className="table">
              <tbody>
                {Object.entries(current.component_hashes).map(([k, v]) => (
                  <tr key={k}>
                    <td style={{ fontWeight: 500 }}>{humanize(k)}</td>
                    <td><HashText value={v} /></td>
                    <td style={{ textAlign: "right", width: 90 }}>
                      {result && (result.changed_components.includes(k) ? <Badge tone="fail">changed</Badge> : <Badge tone="pass">intact</Badge>)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="card__body muted" style={{ fontSize: 13 }}>Seal the evidence to fingerprint its components.</div>
          )}
        </Card>

        <Card
          title="Audit chain"
          icon={<History size={15} />}
          flush
          actions={audit.data && <Badge tone={audit.data.chain.valid ? "pass" : "fail"} dot>{audit.data.chain.valid ? "Chain valid" : "Chain broken"}</Badge>}
        >
          <table className="table">
            <tbody>
              {audit.data?.entries.slice(-6).reverse().map((e) => (
                <tr key={e.entry_id}>
                  <td className="mono muted" style={{ width: 48 }}>#{e.entry_id}</td>
                  <td style={{ fontWeight: 500 }}>{humanize(e.action)}</td>
                  <td style={{ textAlign: "right" }}><code className="mono muted">{e.entry_hash.slice(0, 12)}…</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      {snapshots.data && snapshots.data.length > 1 && (
        <Card title="Snapshots" icon={<Fingerprint size={15} />}>
          <div className="row">
            {snapshots.data.map((s) => (
              <button
                key={s.snapshot_id}
                className={`btn btn--sm${current?.snapshot_id === s.snapshot_id ? " btn--primary" : ""}`}
                onClick={() => {
                  setCurrent(s);
                  setResult(null);
                }}
              >
                <span className="mono">{s.snapshot_id}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {payload && (
        <details className="disclosure">
          <summary>
            <ChevronRight size={14} className="disclosure__chev" />
            <Link2 size={14} /> On-chain payload
            <span style={{ marginLeft: "auto" }} onClick={(e) => e.preventDefault()}>
              <Button size="sm" icon={<Copy size={13} />} onClick={() => navigator.clipboard?.writeText(JSON.stringify(payload, null, 2)).then(() => toast("Chain payload copied"))}>
                Copy
              </Button>
            </span>
          </summary>
          <div className="disclosure__body">
            <pre className="code" style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
              {JSON.stringify(payload, null, 2)}
            </pre>
          </div>
        </details>
      )}

      {health.data?.demo_enabled && (
        <Card title="Tamper demonstration" icon={<FileWarning size={15} />}>
          <div className="stack">
            <p className="dim" style={{ fontSize: 13 }}>
              Simulate someone altering a stored evidence file after commitment, then verify.
            </p>
            <div className="row" style={{ flexWrap: "nowrap" }}>
              <select className="select" value={doc} onChange={(e) => setDoc(e.target.value)}>
                {docs.map((d) => (
                  <option key={d.document_id} value={d.document_id}>
                    {d.filename}
                  </option>
                ))}
              </select>
              <Button variant="danger" icon={<FileWarning size={15} />} loading={tamper.isPending} onClick={() => tamper.mutate()}>
                Modify document
              </Button>
              <Button icon={<RotateCcw size={15} />} loading={restore.isPending} onClick={() => restore.mutate()}>
                Restore
              </Button>
            </div>
            <Callout>
              The chain proves the committed evidence is unchanged. It does not prove the original documents were truthful or that a detected pattern was illegal.
            </Callout>
          </div>
        </Card>
      )}
    </>
  );
}
