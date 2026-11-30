"use client";

import { useState } from "react";

type Comment = { comments: string; reviewedBy: string; reviewedAt: string };
export default function ReviewComments({ kind, id, reviewer = false }: { kind: "event" | "funding" | "report"; id: string; reviewer?: boolean }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const url = `/api/review-comments/${kind}/${id}`;
  async function show() {
    if (open) { setOpen(false); return; }
    setOpen(true); setLoading(true); setError("");
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error("Review comments could not be loaded. Try again.");
      const result = await response.json();
      setComments(result.comments); setCanWrite(result.canWrite);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Review comments could not be loaded."); }
    finally { setLoading(false); }
  }
  return <section className="mt-3 min-w-0 rounded-lg border border-line p-3 text-sm font-normal">
    <button type="button" className="action-link" aria-expanded={open} onClick={show}>{reviewer ? "Leave / view review comments" : "View reviewer feedback"}</button>
    {open && <div className="mt-3 space-y-3">
      {loading ? <p role="status">Loading comments…</p> : <>
        {comments.length ? <ul className="space-y-3">{comments.map((comment, index) => <li key={index} className="rounded-md bg-paper-2 p-3">
          <p className="whitespace-pre-wrap wrap-anywhere text-navy">{comment.comments}</p>
          <p className="mt-2 wrap-anywhere text-xs text-ink-soft">{comment.reviewedBy} · {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Kigali" }).format(new Date(comment.reviewedAt))}</p>
        </li>)}</ul> : !error && <p className="text-ink-soft">No additional review comments yet.</p>}
        {canWrite && <form className="space-y-3" onSubmit={async event => {
          event.preventDefault(); if (pending) return;
          setPending(true); setError("");
          try {
            const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ comments: text }) });
            const result = await response.json().catch(() => null);
            if (!response.ok) throw new Error(result?.error ?? "The comment could not be saved. Try again.");
            setComments(previous => [result.comment, ...previous]); setText("");
          } catch (failure) { setError(failure instanceof Error ? failure.message : "The comment could not be saved."); }
          finally { setPending(false); }
        }}>
          <label className="block font-semibold text-navy">Review comments
            <textarea name="comments" className="login-input" value={text} onChange={event => setText(event.target.value)} rows={4} maxLength={2000} required />
          </label>
          <p className="text-xs text-ink-soft">Visible to the volunteer and reviewers. Saving a comment does not change the approval status.</p>
          <button type="submit" className="btn btn-primary disabled:opacity-60" disabled={pending}>{pending ? "Saving…" : "Save review comment"}</button>
        </form>}
      </>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>}
  </section>;
}
