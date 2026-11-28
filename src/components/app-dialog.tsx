"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Opens a native modal so focus stays inside it and returns to the triggering control. */
export function AppDialog({ className, titleId, onDismiss, busy, children }: {
  className: string;
  titleId: string;
  onDismiss: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return <dialog ref={ref} className={"modal app-dialog " + className} aria-labelledby={titleId}
    onCancel={(event) => {
      event.preventDefault();
      if (!busy) onDismiss();
    }}>
    {children}
  </dialog>;
}
