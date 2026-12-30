import { useState } from "react";
import { Link } from "react-router-dom";
import { FileText, ChevronRight, Trash2, Layers } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { relativeTime } from "@/lib/utils";
import { useDeleteResume } from "@/hooks/useResumes";

export function ResumeRow({ resume }) {
  const del = useDeleteResume();
  const [confirming, setConfirming] = useState(false);

  async function confirmRemove() {
    await del.mutateAsync(resume._id);
    setConfirming(false);
  }

  return (
    <Card className="flex items-center gap-2.5 sm:gap-4">
      <Link
        to={`/resumes/${resume._id}`}
        className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/40"
      >
        <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-strong)] flex items-center justify-center shrink-0">
          <FileText size={18} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="font-display text-base font-semibold truncate">
            {resume.title}
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-0.5">
            <span className="text-xs text-[var(--ink-muted)]">
              Updated {relativeTime(resume.updatedAt)}
            </span>
            <Badge tone="neutral" className="gap-1 sm:hidden">
              <Layers size={10} />
              {resume.latestVersionNumber || 1}v
            </Badge>
          </div>
        </div>

        <Badge tone="neutral" className="gap-1 shrink-0 hidden sm:inline-flex">
          <Layers size={11} />
          {resume.latestVersionNumber || 1} version{(resume.latestVersionNumber || 1) > 1 ? "s" : ""}
        </Badge>
      </Link>

      {confirming ? (
        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={del.isPending}
            onClick={() => setConfirming(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={del.isPending}
            onClick={confirmRemove}
            className="bg-[var(--danger)] text-white hover:opacity-90"
          >
            {del.isPending ? "..." : "Delete"}
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={del.isPending}
          className="h-9 w-9 rounded-full hover:bg-[var(--surface-2)] flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--danger)] transition-colors cursor-pointer shrink-0"
          title={`Delete ${resume.title}`}
          aria-label={`Delete ${resume.title}`}
        >
          <Trash2 size={15} />
        </button>
      )}

      <Link
        to={`/resumes/${resume._id}`}
        aria-label={`Open ${resume.title}`}
        className="hidden sm:inline-flex text-[var(--ink-muted)] hover:text-[var(--ink)] shrink-0"
      >
        <ChevronRight size={16} />
      </Link>
    </Card>
  );
}
