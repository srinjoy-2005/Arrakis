"use client";

import { useEffect, useRef } from "react";
import { CloseIcon } from "./icons";
import { ProjectDiscussion } from "./project-discussion";

export function ProjectCommentsDialog({ projectId, title, onClose, onCommentAdded }: {
  projectId: string;
  title: string;
  onClose: () => void;
  onCommentAdded: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="project-comments-dialog-title" onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-2xl border border-border bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/65 sm:inset-0 sm:m-auto sm:max-w-xl sm:rounded-2xl"
    >
      <div className="min-w-0">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-surface px-5 py-4">
          <div className="min-w-0">
            <h2 id="project-comments-dialog-title" className="font-display text-lg font-bold">Comments</h2>
            <p className="truncate text-sm text-muted">{title}</p>
          </div>
          <button type="button" aria-label="Close comments" onClick={() => dialog.current?.close()}
            className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-dune">
            <CloseIcon aria-hidden="true" className="size-5" />
          </button>
        </header>
        <div className="px-5 pb-6">
          <ProjectDiscussion projectId={projectId} onCommentAdded={onCommentAdded} inDialog />
        </div>
      </div>
    </dialog>
  );
}
