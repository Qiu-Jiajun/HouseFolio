"use client";

import { previewRestore, RestoreSummary } from "./settings-local-data-panel";
import type { RestoreDiffSummary } from "@/lib/privacy/restore-diff";
import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { syncCopy as c, zhCN } from "@/content/zh-cn";
import { applyFullHouseFolioArchive, buildFullHouseFolioArchiveBytes, parseFullHouseFolioArchive } from "@/lib/privacy/full-archive";
import { buildSyncPairingUrl, decryptArchiveBytes, encryptArchiveBytes, generateSyncSecret,
  normalizeSyncSecret, parseSyncPairingHash } from "@/lib/sync/e2ee-crypto";
import { renderQrSvg } from "@/lib/sync/qr-svg";

const relay = "/api/sync/relay";
type Drop = { code: string; expiresAt: number; secret: string; link: string; svg: string };
type Preview = { diff: RestoreDiffSummary; archive: Awaited<ReturnType<typeof parseFullHouseFolioArchive>>; bytes: number };

async function request(path: string, init?: RequestInit) {
  const response = await fetch(relay + path, { ...init, cache: "no-store", referrerPolicy: "no-referrer" });
  if (!response.ok) {
    const message = ({ 404: c.missing, 413: c.tooLarge, 429: zhCN.rateLimited, 503: c.capacity })[response.status];
    throw new Error(message ?? c.failed);
  }
  return response;
}

function download(bytes: Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = new Date().toISOString().slice(0, 10) + ".housefolio.enc";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SettingsE2eeSyncPanel({ initialSyncCode }: { initialSyncCode: string }) {
  const toast = useToast();
  const receiver = useRef<HTMLFieldSetElement>(null);
  const [code, setCode] = useState(initialSyncCode);
  const [secret, setSecret] = useState("");
  const [drop, setDrop] = useState<Drop>();
  const [fileSecret, setFileSecret] = useState("");
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function readPairing() {
      const hash = location.hash;
      if (hash.startsWith("#k=")) {
        history.replaceState(history.state, "", location.pathname + location.search);
        const key = parseSyncPairingHash(hash);
        setSecret(key ?? "");
        if (!key) setError(c.invalidSecret);
      }
      if (initialSyncCode || hash.startsWith("#k=")) receiver.current?.scrollIntoView({ block: "center" });
    }
    readPairing();
    window.addEventListener("hashchange", readPairing);
    return () => window.removeEventListener("hashchange", readPairing);
  }, [initialSyncCode]);

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (e) {
      const message = e instanceof Error && (Object.values(c).some(v => v === e.message) ||
        e.message === zhCN.rateLimited) ? e.message : c.failed;
      setError(message);
      toast(message);
    } finally { setBusy(false); }
  }

  async function send(offline: boolean) {
    const key = generateSyncSecret();
    const bytes = await encryptArchiveBytes(await buildFullHouseFolioArchiveBytes(), key);
    if (offline) {
      download(bytes);
      setFileSecret(key);
      return;
    }
    const response = await request("", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: bytes });
    const { code, expiresAt } = await response.json();
    const link = buildSyncPairingUrl(location.origin, code, key);
    const svg = new TextEncoder().encode(link).length <= 152 ? renderQrSvg(link) : "";
    setDrop({ code, expiresAt, secret: key, link, svg });
  }

  async function receive() {
    normalizeSyncSecret(secret);
    if (!file && !/^[1-9]\d{5}$/.test(code)) throw new Error(c.invalidCode);
    const data = file ?? await request("?code=" + code);
    const bytes = await decryptArchiveBytes(new Uint8Array(await data.arrayBuffer()), secret);
    try {
      const archive = await parseFullHouseFolioArchive(bytes);
      const diff = await previewRestore(archive.payload, archive.photoCount, true);
      setPreview({ archive, diff, bytes: bytes.length });
    }
    catch { throw new Error(c.badArchive); }
  }

  async function restore() {
    if (!preview) return;
    try {
      await applyFullHouseFolioArchive(preview.archive);
      setSecret("");
      setCode("");
      setFile(undefined);
      toast(c.restored);
    } finally { setPreview(undefined); }
  }

  return <section id="sync" className="hf-panel hf-sync scroll-mt-20" aria-busy={busy}>
    <h2 className="text-xl font-semibold">{c.title}</h2>
    <p className="hf-muted mt-2">{c.intro}</p>
    <div className="mt-5 grid items-start gap-6 md:grid-cols-2">
      <fieldset disabled={busy}>
        <legend>{c.send}</legend>
        {!drop ? <button className="hf-button hf-button-primary" onClick={() => perform(() => send(false))}>{c.generate}</button> :
          <div className="hf-pairing">
            {drop.svg ? <div className="hf-sync-qr" role="img" aria-label={c.qr} dangerouslySetInnerHTML={{ __html: drop.svg }} /> : <p>{c.tooLong}</p>}
            <dl>
              <dt>{c.code}</dt><dd>{drop.code}</dd>
              <dt>{c.secret}</dt><dd>{drop.secret}</dd>
            </dl>
            <p>{c.expiry(new Date(drop.expiresAt).toLocaleTimeString("zh-CN"))}</p>
            <button className="hf-button" onClick={() => perform(async () => {
              try { await navigator.clipboard.writeText(drop.link); toast(c.copied); }
              catch { throw new Error(c.copyFailed); }
            })}>{c.copy}</button>
            <button className="hf-button hf-button-danger" onClick={() => perform(async () => {
              await request("?code=" + drop.code, { method: "DELETE" });
              setDrop(undefined);
              toast(c.removed);
            })}>{c.destroy}</button>
          </div>}
        <p className="hf-muted mt-3">{c.privacy}</p>
        <h4 className="mt-5 font-semibold">{c.offlineTitle}</h4>
        <p className="hf-muted">{c.offlineNote}</p>
        <button className="hf-button" onClick={() => perform(() => send(true))}>{c.offline}</button>
        {fileSecret && <div className="hf-pairing mt-2" role="status"><dl><dt>{c.fileSecret}</dt><dd>{fileSecret}</dd></dl>{c.keep}</div>}
      </fieldset>
      <fieldset disabled={busy} ref={receiver}>
        <legend>{c.receive}</legend>
        <label>{c.code}<input id="sync-code" className="hf-field" inputMode="numeric" maxLength={6}
          autoComplete="off" disabled={!!file} value={code} onChange={e => setCode(e.target.value.trim())} /></label>
        <label className="mt-3">{c.file}<input className="hf-field" type="file" accept=".enc"
          onChange={e => { setFile(e.currentTarget.files?.[0]); e.currentTarget.value = ""; }} /></label>
        {file && <button className="hf-button" onClick={() => setFile(undefined)}>{c.removeFile(file.name)}</button>}
        <label className="mt-3">{c.secret}<input id="sync-secret" type="password" autoComplete="off" spellCheck={false}
          className="hf-field" value={secret} onChange={e => setSecret(e.target.value)} /></label>
        <button className="hf-button hf-button-primary" onClick={() => perform(receive)}>{file ? c.previewFile : c.preview}</button>
        <p className="hf-muted mt-3">{c.review}</p>
      </fieldset>
    </div>
    {busy && <p role="status">{c.working}</p>}
    {error && <p role="alert" className="mt-4 text-[#923315]">{error}</p>}
    <ConfirmDialog isOpen={!!preview} isPending={busy} title={c.restoreTitle}
      description={preview && <><RestoreSummary diff={preview.diff} />
        {c.summary(preview.archive.importableKeys.length, preview.archive.photoCount, preview.bytes)}</>}
      confirmLabel={c.confirm} pendingLabel={c.working} cancelLabel={c.cancel}
      onCancel={() => setPreview(undefined)} onConfirm={() => perform(restore)} />
  </section>;
}
