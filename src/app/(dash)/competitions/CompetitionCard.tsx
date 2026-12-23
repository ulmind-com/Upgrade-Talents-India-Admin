"use client";

import { Users, Radio, Trophy, Layers, Gavel, Share2, Pencil, Trash2, UserCheck, Images, Heart } from "lucide-react";
import { Button, StatusBadge } from "@/components/Kit";
import { formatDate } from "@/lib/utils";

type CompetitionCardProps = {
  row: any;
  onOpen: (tab: "participants" | "gallery" | "workflow" | "judges" | "stage" | "rounds" | "results") => void;
  onShare: () => void;
  onTogglePublish: () => void;
  onTogglePublicForVote?: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function CompetitionCard({ row, onOpen, onShare, onTogglePublish, onTogglePublicForVote, onEdit, onDelete }: CompetitionCardProps) {
  const published = !!row.is_published;
  const resultsPublic = Boolean(row.score_visible_for_public || row.results_published || row.result_status === "PUBLISHED");
  const effectiveVotingStatus = String(row.effective_voting_status || row.voting_status || "CLOSED").toUpperCase();
  const isVotingLive = Boolean(row.can_vote ?? (effectiveVotingStatus === "OPEN" && !resultsPublic));
  const fmts = row.submission_formats || [];
  const fields = row.dynamic_submission_fields || [];
  const hasImage = fmts.includes("IMAGE") || !!row.allow_image_upload || fields.some((f: any) => String(f.type || "").toUpperCase() === "IMAGE");
  const hasVideoUpload = fmts.includes("VIDEO_UPLOAD") || !!row.allow_video_upload || fields.some((f: any) => String(f.type || "").toUpperCase() === "VIDEO" && Array.isArray(f.allowed_formats) && f.allowed_formats.some((x: string) => ["mp4", "mov", "avi", "mkv", "webm"].includes(String(x).toLowerCase())));
  const hasLink = fmts.includes("VIDEO_LINK") || !!row.allow_video_link || fields.some((f: any) => f.type === "URL" || (f.type === "VIDEO" && !hasVideoUpload) || /link|url|drive|youtube/i.test(f.name));
  const hasAudio = fmts.includes("AUDIO") || !!row.allow_audio_upload || fields.some((f: any) => f.type === "AUDIO" || /audio|mp3/i.test(f.name));
  const hasFile = (fmts.includes("FILE") || !!row.allow_file_upload || fields.some((f: any) => f.type === "DOCUMENT" || /file|document/i.test(f.name))) && !hasImage;
  const galleryPublished = !!(row.submissions_published || row.gallery_published);
  const supportsVisualGallery = Boolean(
    hasImage ||
    hasVideoUpload ||
    galleryPublished ||
    row.public_voting_gallery_enabled
  );
  const showPublicForVote = Boolean(supportsVisualGallery && row.audience_voting_enabled !== false);
  const judgeEnabled = row.judge_scoring_enabled !== false;
  const entrants = row.participants_count ?? row.total_registered ?? row.registrations_count ?? row.total_participants;

  return (
    <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4 shadow-sm transition-all hover:border-[var(--brand)]/50 hover:shadow-md dark:hover:bg-[var(--surface-2)]">
      {/* ── Identity + primary entry point ── */}
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-[240px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold leading-tight text-[var(--fg)]">
              {row.title || row.name || "Untitled"}
            </h3>
            <span className="rounded-md border border-[var(--border)] bg-[var(--surface-3)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--fg-muted)]">
              {row.category || row.type || "General"}
            </span>
            <Button
              size="sm"
              variant="primary"
              onClick={() => onOpen("participants")}
              title="View registered participants, payments and submissions"
              className="font-bold text-[11px]"
            >
              <Users className="size-3.5" aria-hidden /> Participants
              {typeof entrants === "number" && (
                <span className="ml-1 rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] tabular-nums">
                  {entrants}
                </span>
              )}
            </Button>
          </div>

          {Array.isArray(row.categories) && row.categories.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {row.categories.map((c: any, i: number) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 dark:text-amber-400"
                >
                  <span>{c.name}</span>
                  {c.age_limit
                    ? <span className="opacity-75">({c.age_limit})</span>
                    : c.min_age != null || c.max_age != null
                    ? <span className="opacity-75">({c.min_age ?? 0}-{c.max_age ?? "+"}y)</span>
                    : null}
                  {c.price != null && (
                    <span className="font-mono font-bold text-amber-500 dark:text-amber-300">
                      • {c.price === 0 ? "Free" : `₹${c.price}`}
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge value={row.status || row.state} />
          {isVotingLive && (
            <span className="inline-flex items-center gap-1 rounded-full border border-pink-500/40 bg-pink-500/15 px-2 py-0.5 text-[10.5px] font-bold text-pink-700 dark:text-pink-300">
              <Heart className="size-2.5 fill-current" /> Public Voting ON
            </span>
          )}
          {resultsPublic && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-700 dark:text-amber-300">
              <Trophy className="size-2.5" /> Results Public
            </span>
          )}
          <span
            className={
              published
                ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400"
                : "inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-3)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--fg-muted)]"
            }
          >
            <span className={published ? "size-1.5 rounded-full bg-emerald-400" : "size-1.5 rounded-full bg-[var(--fg-subtle)]"} />
            {published ? "Published" : "Not published"}
          </span>
        </div>
      </div>

      {/* ── Schedule and submission formats ── */}
      <dl className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--border)] pt-3 text-[11.5px]">
        <div className="flex items-center gap-1.5">
          <dt className="text-[var(--fg-subtle)]">Starts</dt>
          <dd className="font-medium text-[var(--fg)]">{formatDate(row.start_date || row.starts_at, true)}</dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="text-[var(--fg-subtle)]">Registration</dt>
          <dd>
            {row.registration_deadline ? (
              <span className="font-medium text-[var(--fg)]">{formatDate(row.registration_deadline, true)}</span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">
                Open / No deadline
              </span>
            )}
          </dd>
        </div>
        {(hasImage || hasVideoUpload || hasLink || hasAudio || hasFile) && (
          <div className="flex items-center gap-1.5">
            <dt className="text-[var(--fg-subtle)]">Formats</dt>
            <dd className="flex flex-wrap items-center gap-1">
              {hasImage && <span className="rounded bg-pink-500/15 px-1.5 py-0.5 text-[10.5px] font-medium text-pink-600 dark:text-pink-300">Art/Image</span>}
              {hasVideoUpload && <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10.5px] font-medium text-rose-600 dark:text-rose-300">Video File</span>}
              {hasLink && <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-sky-700 dark:text-sky-400">Link</span>}
              {hasAudio && <span className="rounded bg-violet-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-violet-700 dark:text-violet-400">MP3</span>}
              {hasFile && <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-700 dark:text-amber-400">File</span>}
            </dd>
          </div>
        )}
      </dl>

      {/* ── Run-the-event controls ── */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3">
        {onTogglePublicForVote && showPublicForVote && (
          <Button
            size="sm"
            variant={isVotingLive ? "danger" : "success"}
            onClick={onTogglePublicForVote}
            className="text-[11px] font-bold"
            title={
              isVotingLive
                ? "Close public voting for this competition"
                : "Publish submitted entries and open public voting"
            }
          >
            <Heart className="size-3.5" aria-hidden />
            {isVotingLive ? "Stop Voting" : "Public for Vote"}
          </Button>
        )}
        {supportsVisualGallery && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onOpen("gallery")}
            className="border-pink-500/40 bg-pink-500/10 text-pink-700 dark:text-pink-300 hover:bg-pink-500/20 hover:text-pink-900 dark:hover:text-white text-[11px] font-semibold"
            title="Review submitted artworks/videos, publish for public voting, and pick vote winners"
          >
            <Images className="size-3.5 text-pink-600 dark:text-pink-400" aria-hidden /> Submissions Gallery
            {galleryPublished && (
              <span className="ml-1 size-1.5 rounded-full bg-emerald-400" title="Gallery Published" />
            )}
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onOpen("stage")}
          className="border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 hover:text-rose-900 dark:hover:text-white text-[11px] font-semibold"
          title="Manage live stage performance and lineup queue"
        >
          <Radio className="size-3.5 text-rose-600 dark:text-rose-500" aria-hidden /> Live Stage
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onOpen("results")}
          className="border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 hover:text-amber-900 dark:hover:text-white text-[11px] font-semibold"
          title="Official results, category winners and judge scores"
        >
          <Trophy className="size-3.5 text-amber-600 dark:text-amber-400" aria-hidden /> Results
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onOpen("rounds")}
          className="text-[11px] font-semibold"
          title="Stages and knockout rounds"
        >
          <Layers className="size-3.5" aria-hidden /> Rounds
        </Button>
        {judgeEnabled && (
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onOpen("workflow")}
              className="text-[11px] font-semibold"
              title="Judging and session controls"
            >
              <Gavel className="size-3.5" aria-hidden /> Judging
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onOpen("judges")}
              className="border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 hover:text-emerald-900 dark:hover:text-white text-[11px] font-semibold"
              title="View and assign judges to this competition"
            >
              <UserCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden /> Judges
            </Button>
          </>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={onShare}
          className="border-sky-500/30 text-sky-700 dark:text-sky-400 hover:bg-sky-500/10 hover:text-sky-900 dark:hover:text-sky-300 text-[11px] font-semibold"
          title="Share and promote this competition"
        >
          <Share2 className="size-3.5" aria-hidden /> Share
        </Button>

        <div className="ml-auto flex items-center gap-1.5">
          <Button
            size="sm"
            variant={published ? "secondary" : "success"}
            className="text-[11px] font-semibold"
            onClick={onTogglePublish}
          >
            {published ? "Unpublish" : "Publish"}
          </Button>
          <button
            onClick={onEdit}
            aria-label="Edit competition"
            title="Edit competition"
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-[var(--fg-muted)] transition-colors hover:bg-[var(--surface-3)] hover:text-[var(--brand)]"
          >
            <Pencil className="size-4" aria-hidden />
          </button>
          <button
            onClick={onDelete}
            aria-label="Delete competition"
            title="Delete competition"
            className="grid size-8 cursor-pointer place-items-center rounded-lg text-[var(--fg-muted)] transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        </div>
      </div>
    </article>
  );
}
