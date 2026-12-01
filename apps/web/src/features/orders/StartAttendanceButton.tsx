"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { attendanceUrl } from "./attendance-route";
import { createDraft, saveDraft } from "./draft-storage";
import { notifyApiError } from "@/features/feedback/api-feedback";

export function StartAttendanceButton({ children, className }: { children: ReactNode; className?: string }) {
  const router = useRouter();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  return <button type="button" className={className} disabled={busy} onClick={() => {
    if (pending.current) return;
    pending.current = true; setBusy(true);
    try {
      const draft = createDraft();
      saveDraft(draft);
      router.push(attendanceUrl(draft.id));
    } catch (cause) {
      pending.current = false; setBusy(false);
      notifyApiError("draft", cause);
    }
  }}>{children}</button>;
}
