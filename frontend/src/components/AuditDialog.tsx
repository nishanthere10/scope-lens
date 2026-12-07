"use client";

import { useEffect, useRef } from "react";
import { ShieldCheckIcon } from "@/components/icons";

interface AuditDialogProps {
  open: boolean;
  auditId: string;
  onClose: () => void;
}

/** Native modal for the audit-chain facts; no readable request text is shown. */
export function AuditDialog({ open, auditId, onClose }: AuditDialogProps) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="audit-dialog"
      aria-labelledby="audit-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="audit-head">
        <div>
          <h2 id="audit-title">
            <ShieldCheckIcon size={22} /> Audit log
          </h2>
          <p className="audit-sub">Every analysis is appended to a hash-chained log.</p>
        </div>
        <button
          type="button"
          className="audit-close pressable"
          onClick={onClose}
          aria-label="Close audit log"
        >
          ×
        </button>
      </div>
      <dl className="audit-rows">
        <div>
          <dt>Audit id</dt>
          <dd>
            <code className="audit-code">{auditId}</code>
          </dd>
        </div>
        <div>
          <dt>Chain</dt>
          <dd>HMAC-SHA256 · append-only</dd>
        </div>
        <div>
          <dt>Stored text</dt>
          <dd>Readable request text is not stored.</dd>
        </div>
        <div>
          <dt>Verification</dt>
          <dd>Deterministic quote matching + slot coverage, not the model.</dd>
        </div>
        <div>
          <dt>Extraction</dt>
          <dd>
            Groq <code>openai/gpt-oss-120b</code> when available; deterministic rules
            always run.
          </dd>
        </div>
      </dl>
      <div className="audit-actions">
        <button type="button" className="btn-copy pressable ink" onClick={onClose}>
          Close
        </button>
      </div>
    </dialog>
  );
}
