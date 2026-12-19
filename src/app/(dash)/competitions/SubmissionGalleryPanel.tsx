"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  ExternalLink,
  Film,
  Heart,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Music,
  RefreshCw,
  Search,
  Send,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import { Button, Loading, Modal, Panel, StatusBadge, useConfirm, useResource } from "@/components/Kit";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useToast } from "@/components/Providers";
import { competitionsApi } from "@/lib/api";
import { useRealtimeSubscription } from "@/lib/realtime";
import { cn, formatDate } from "@/lib/utils";

const VIDEO_EXT_RE = /\.(mp4|mov|avi|mkv|webm|m4v|mpeg|mpg|mpe|mpv|m2v|mpeg4|qt|flv|wmv|ts|mts|m2ts|vob|ogv|ogm|3gp|3gpp|3g2|rmvb|rm|asf|divx|f4v|mxf)(\?|$)/i;
const TRANSCODE_VIDEO_EXT_RE = /\.(avi|mkv|wmv|flv|vob|3gp|3gpp|3g2|ts|mts|m2ts)(\?|$)/i;
const AUDIO_EXT_RE = /\.(mp3|wav|wave|aac|ogg|oga|m4a|m4b|m4r|flac|opus|amr|awb|wma|aiff|aif|caf|weba|mka|mpga|mp2|mid|midi)(\?|$)/i;
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif|svg)(\?|$)/i;

export function getPlayableCloudinaryVideoUrl(url: string): string {
  if (!url) return url;
  if (
    url.includes("res.cloudinary.com/") &&
    url.includes("/video/upload/") &&
    !url.includes("/f_mp4") &&
    TRANSCODE_VIDEO_EXT_RE.test(url)
  ) {
    return url.replace("/video/upload/", "/video/upload/f_mp4,vc_auto,q_auto/");
  }
  return url;
}

function getYouTubeEmbed(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]{11}).*/);
  return m ? `https://www.youtube.com/embed/${m[2]}` : null;
}

function detectSubmissionMedia(sub: any): {
  kind: "image" | "video" | "youtube" | "audio" | "file";
  url: string;
  playableUrl: string;
  allImages: string[];
} {
  const candidates: string[] = [];
  const pushUrl = (val: unknown) => {
    if (typeof val === "string" && val.trim().startsWith("http")) {
      const clean = val.trim();
      if (!candidates.includes(clean)) candidates.push(clean);
    }
  };

  if (Array.isArray(sub?.image_urls)) sub.image_urls.forEach(pushUrl);
  if (sub?.files && typeof sub.files === "object" && !Array.isArray(sub.files)) {
    Object.values(sub.files).forEach(pushUrl);
  }
  pushUrl(sub?.video_url);
  pushUrl(sub?.audio_url);
  pushUrl(sub?.primary_image_url);
  pushUrl(sub?.artwork_url);
  pushUrl(sub?.image_url);
  pushUrl(sub?.submission_url);
  pushUrl(sub?.media_url);

  const primary = candidates[0] || "";
  const allImages = candidates.filter(
    (u) => IMAGE_EXT_RE.test(u) || (u.includes("res.cloudinary.com/") && u.includes("/image/upload/") && !AUDIO_EXT_RE.test(u) && !VIDEO_EXT_RE.test(u))
  );

  const explicitBackendType = String(sub?.media_type || "").toLowerCase();
  const explicitYtUrl = typeof sub?.youtube_url === "string" && sub.youtube_url.trim() ? sub.youtube_url.trim() : "";
  if (explicitBackendType === "youtube" && explicitYtUrl) {
    const yt = getYouTubeEmbed(explicitYtUrl);
    if (yt) return { kind: "youtube", url: explicitYtUrl, playableUrl: yt, allImages };
  }
  if (explicitBackendType === "image" && (sub?.image_url || sub?.artwork_url || sub?.primary_image_url)) {
    const iUrl = String(sub.image_url || sub.artwork_url || sub.primary_image_url).trim();
    if (iUrl) return { kind: "image", url: iUrl, playableUrl: iUrl, allImages: allImages.length ? allImages : [iUrl] };
  }

  // Explicit audio or audio extension
  const audioCandidate = (typeof sub?.audio_url === "string" && sub.audio_url.trim()) || candidates.find((u) => AUDIO_EXT_RE.test(u) || u.includes("/audio/"));
  const videoCandidate = (typeof sub?.video_url === "string" && sub.video_url.trim()) || candidates.find((u) => VIDEO_EXT_RE.test(u) || getYouTubeEmbed(u) || (u.includes("res.cloudinary.com/") && u.includes("/video/upload/") && !AUDIO_EXT_RE.test(u)));

  if (videoCandidate) {
    const yt = getYouTubeEmbed(videoCandidate);
    if (yt) {
      return { kind: "youtube", url: videoCandidate, playableUrl: yt, allImages };
    }
    return {
      kind: "video",
      url: videoCandidate,
      playableUrl: getPlayableCloudinaryVideoUrl(videoCandidate),
      allImages,
    };
  }

  if (allImages.length > 0) {
    return { kind: "image", url: allImages[0], playableUrl: allImages[0], allImages };
  }

  if (audioCandidate) {
    return { kind: "audio", url: audioCandidate, playableUrl: audioCandidate, allImages };
  }

  if (primary && getYouTubeEmbed(primary)) {
    return { kind: "youtube", url: primary, playableUrl: getYouTubeEmbed(primary)!, allImages };
  }

  return { kind: "file", url: primary, playableUrl: primary, allImages };
}

export function SubmissionGalleryPanel({
  compId,
  comp,
  onCompetitionUpdated,
}: {
  compId: string;
  comp: any;
  onCompetitionUpdated?: () => void;
}) {
  const { push } = useToast();
  const { confirm, dialog: confirmDialog } = useConfirm();

  const [category, setCategory] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [visibilityFilter, setVisibilityFilter] = useState<"ALL" | "PUBLISHED" | "HIDDEN">("ALL");
  const [search, setSearch] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [topNWinners, setTopNWinners] = useState<number>(3);
  const [previewItem, setPreviewItem] = useState<{ url: string; title: string; author: string } | null>(null);
  const [rejectTarget, setRejectTarget] = useState<{ id: string; name: string } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const { data, loading, reload } = useResource(
    () => (!compId ? Promise.resolve(null) : competitionsApi.submissions(compId, { limit: 300 })),
    [compId]
  );

  useRealtimeSubscription(
    compId ? [`competition:${compId}`, "admin:competitions", "global"] : ["admin:competitions"],
    (evt) => {
      const targetCid = String(evt.data?.competition_id || evt.channel?.replace("competition:", "") || "");
      if (compId && targetCid && targetCid !== String(compId)) return;
      reload();
    },
    10000
  );

  const submissions: any[] = Array.isArray(data?.submissions) ? data.submissions : [];
  const categories = useMemo(() => {
    const s = new Set<string>();
    if (Array.isArray(comp?.categories)) {
      comp.categories.forEach((c: any) => {
        const name = typeof c === "string" ? c : c?.name;
        if (name) s.add(String(name).trim());
      });
    }
    submissions.forEach((sub) => {
      if (sub.category) s.add(String(sub.category).trim());
    });
    return Array.from(s);
  }, [comp?.categories, submissions]);

  const filtered = useMemo(() => {
    return submissions.filter((s) => {
      if (category !== "ALL" && String(s.category || "General").trim().toLowerCase() !== category.toLowerCase()) {
        return false;
      }
      if (statusFilter !== "ALL" && String(s.status || "SUBMITTED").toUpperCase() !== statusFilter) {
        return false;
      }
      if (visibilityFilter === "PUBLISHED" && !s.is_published_for_voting) return false;
      if (visibilityFilter === "HIDDEN" && s.is_published_for_voting) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${s.user_name || ""} ${s.user_email || ""} ${s.registration_reference || ""} ${s.title || ""} ${s.description || ""} ${s.category || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [submissions, category, statusFilter, visibilityFilter, search]);

  const handlePublishAll = async () => {
    const ok = await confirm(
      "Publish Submissions to Public Gallery",
      "All valid SUBMITTED/APPROVED entries will become visible on the public competition page so users can view them and vote. Audience voting will also open. Continue?"
    );
    if (!ok) return;
    setBusyKey("publish-all");
    try {
      const res = await competitionsApi.publishSubmissions(compId, {
        open_voting: true,
        publish_competition: true,
      });
      push("success", res?.message || "Submissions published for public viewing and voting.");
      reload();
      onCompetitionUpdated?.();
    } catch (e: any) {
      push("error", e?.message || "Failed to publish submissions gallery.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnpublishAll = async () => {
    const ok = await confirm(
      "Hide Submissions Gallery",
      "Hide all submissions from the public voting gallery? Existing votes will remain saved."
    );
    if (!ok) return;
    setBusyKey("unpublish-all");
    try {
      const res = await competitionsApi.unpublishSubmissions(compId);
      push("info", res?.message || "Submissions gallery hidden from public view.");
      reload();
      onCompetitionUpdated?.();
    } catch (e: any) {
      push("error", e?.message || "Failed to unpublish submissions.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleFinalizeByVotes = async () => {
    const ok = await confirm(
      "Pick & Publish Winners by Votes",
      `Close voting, rank all contestants strictly by audience vote counts, and publish the Top ${topNWinners} winner(s) publicly?`
    );
    if (!ok) return;
    setBusyKey("finalize-votes");
    try {
      const res = await competitionsApi.finalizeByVotes(compId, {
        top_n_winners: topNWinners,
        publish_results: true,
        close_voting: true,
      });
      push("success", res?.message || `Published Top ${topNWinners} vote-based winners!`);
      reload();
      onCompetitionUpdated?.();
    } catch (e: any) {
      push("error", e?.message || "Failed to finalize winners by votes.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleSinglePublish = async (sub: any) => {
    const subId = sub.submission_id || sub._id;
    const currentlyPub = Boolean(sub.is_published_for_voting);
    setBusyKey(`pub-${subId}`);
    try {
      if (currentlyPub) {
        await competitionsApi.updateSubmissionStatus(compId, subId, {
          is_published_for_voting: false,
        });
        push("info", `Hidden ${sub.user_name || "submission"} from public gallery.`);
      } else {
        await competitionsApi.publishSingleSubmission(compId, subId);
        push("success", `Published ${sub.user_name || "submission"} for public voting.`);
      }
      reload();
      onCompetitionUpdated?.();
    } catch (e: any) {
      push("error", e?.message || "Failed to update submission visibility.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setBusyKey(`rej-${rejectTarget.id}`);
    try {
      await competitionsApi.rejectSingleSubmission(compId, rejectTarget.id, rejectReason.trim() || undefined);
      push("info", `Rejected ${rejectTarget.name}'s submission and removed it from voting.`);
      setRejectTarget(null);
      setRejectReason("");
      reload();
      onCompetitionUpdated?.();
    } catch (e: any) {
      push("error", e?.message || "Failed to reject submission.");
    } finally {
      setBusyKey(null);
    }
  };

  if (loading && !data) {
    return <Loading rows={5} />;
  }

  const galleryPublished = Boolean(data?.submissions_published || comp?.submissions_published);
  const votingIsOpen = String(data?.voting_status || comp?.voting_status || "").toUpperCase() === "OPEN" && galleryPublished && !comp?.results_published;
  const leaderboardPublished = Boolean(comp?.results_published || comp?.score_visible_for_public);
  const hasVideoUpload =
    Boolean(comp?.allow_video_upload) ||
    (Array.isArray(comp?.submission_formats) && comp.submission_formats.includes("VIDEO_UPLOAD"));
  const isArtComp =
    !hasVideoUpload &&
    (Boolean(comp?.allow_image_upload) ||
      (Array.isArray(comp?.submission_formats) && comp.submission_formats.includes("IMAGE")) ||
      /\b(art|drawing|painting|sketch)\b/i.test(String(comp?.category || "")));

  return (
    <div className="flex flex-col gap-5 text-xs">
      {/* ── Top Stats & Global Publishing Controls ── */}
      <div className="rounded-2xl border border-pink-500/30 bg-gradient-to-r from-pink-500/10 via-[var(--surface-2)] to-violet-500/10 p-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                <ImageIcon className="size-4 text-pink-400" />
                {isArtComp ? "Art Gallery, Public Voting & Leaderboard" : "Submissions Gallery & Public Voting Control"}
              </h3>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border",
                  galleryPublished
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                    : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                )}
              >
                {votingIsOpen
                  ? "Public Voting: LIVE"
                  : galleryPublished
                  ? "Public Gallery: LIVE"
                  : "Gallery: HIDDEN (Admin Review)"}
              </span>
              {isArtComp && (
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border",
                    leaderboardPublished
                      ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                      : "bg-slate-500/20 text-slate-300 border-slate-500/30"
                  )}
                >
                  {leaderboardPublished ? "Leaderboard: PUBLISHED" : "Leaderboard: HIDDEN"}
                </span>
              )}
            </div>
            <p className="mt-1 text-[11.5px] text-[var(--fg-muted)]">
              {isArtComp
                ? "Step 1: After the Art Competition ends and competitors upload their drawing photos, click 'Open Public Voting'. Step 2: While voting runs, leaderboard stays hidden. Step 3: When voting finishes, click 'Close Voting & Publish Leaderboard' to reveal category-wise winners (no judges)."
                : "Review uploaded artworks, dance videos, or music entries. Publish them when ready so normal users can view and vote, then pick winners by votes."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              loading={busyKey === "publish-all"}
              disabled={busyKey !== null}
              onClick={handlePublishAll}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
            >
              <Send className="size-3.5 mr-1" /> {isArtComp ? "Open Public Voting (Publish Photos)" : "Publish All & Open Voting"}
            </Button>

            {galleryPublished && (
              <Button
                size="sm"
                variant="secondary"
                loading={busyKey === "unpublish-all"}
                disabled={busyKey !== null}
                onClick={handleUnpublishAll}
                className="text-xs"
              >
                <EyeOff className="size-3.5 mr-1" /> Unpublish Gallery
              </Button>
            )}

            <div className="flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 p-1">
              <select
                value={topNWinners}
                onChange={(e) => setTopNWinners(Number(e.target.value) || 3)}
                aria-label="Number of vote winners"
                className="rounded-lg bg-[var(--surface)] px-2 py-1 text-[11px] font-bold text-amber-300 outline-none"
              >
                <option value={1}>Top 1</option>
                <option value={3}>Top 3</option>
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
              </select>
              <Button
                size="sm"
                variant="secondary"
                loading={busyKey === "finalize-votes"}
                disabled={busyKey !== null}
                onClick={handleFinalizeByVotes}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px]"
              >
                <Trophy className="size-3.5 mr-1" /> {isArtComp ? "Close Voting & Publish Leaderboard" : "Pick Winners by Votes"}
              </Button>
            </div>

            <button
              type="button"
              onClick={reload}
              title="Refresh gallery"
              className="grid size-8 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: "Confirmed Entries", val: data?.confirmed_participants_count ?? 0, tone: "text-sky-300" },
            { label: "Total Submissions", val: data?.total_submissions ?? submissions.length, tone: "text-white" },
            { label: "Published to Vote", val: data?.published_submissions_count ?? 0, tone: "text-emerald-300" },
            { label: "Pending Review", val: data?.submitted_pending_count ?? 0, tone: "text-amber-300" },
            { label: "Rejected", val: data?.rejected_submissions_count ?? 0, tone: "text-rose-300" },
            { label: "Total Audience Votes", val: data?.total_votes ?? 0, tone: "text-pink-300" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[var(--fg-subtle)]">{stat.label}</p>
              <p className={cn("mt-0.5 font-display text-lg font-extrabold tabular-nums", stat.tone)}>{stat.val}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Filters & Search ── */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className={cn(
              "cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold transition-all",
              category === "ALL" ? "bg-[var(--brand)] text-white" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
            )}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold transition-all",
                category === cat ? "bg-[var(--brand)] text-white" : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)]"
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-white outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUBMITTED">Submitted (Pending)</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            value={visibilityFilter}
            onChange={(e) => setVisibilityFilter(e.target.value as any)}
            className="h-8 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[11px] font-semibold text-white outline-none"
          >
            <option value="ALL">All Visibility</option>
            <option value="PUBLISHED">Published Only</option>
            <option value="HIDDEN">Hidden Only</option>
          </select>

          <div className="relative w-52">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search artist, title, CRG…"
              className="h-8 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] pl-8 pr-2.5 text-xs text-white outline-none focus:border-[var(--brand)]"
            />
          </div>
        </div>
      </div>

      {/* ── Submissions Media Grid ── */}
      {filtered.length === 0 ? (
        <Panel className="py-12 text-center">
          <p className="text-sm font-semibold text-white">No submissions match your filters yet</p>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">
            Once contestants upload artworks, dance videos, or audio tracks, they will appear here for review and publishing.
          </p>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => {
            const subId = s.submission_id || s._id;
            const media = detectSubmissionMedia(s);
            const isPub = Boolean(s.is_published_for_voting);
            const isRejected = String(s.status || "").toUpperCase() === "REJECTED";

            return (
              <article
                key={subId}
                className={cn(
                  "flex flex-col overflow-hidden rounded-2xl border bg-[var(--surface)] transition-all",
                  isRejected
                    ? "border-rose-500/40 opacity-75"
                    : isPub
                    ? "border-emerald-500/35 shadow-sm"
                    : "border-[var(--border)]"
                )}
              >
                {/* Media Preview Box */}
                <div className="relative bg-black/50 border-b border-[var(--border)]">
                  {media.kind === "image" && media.url ? (
                    <div className="group relative aspect-[4/3] w-full overflow-hidden bg-slate-950">
                      <img
                        src={media.url}
                        alt={s.title || s.user_name || "Submitted artwork"}
                        referrerPolicy="no-referrer"
                        className="size-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewItem({
                            url: media.url,
                            title: s.title || "Submitted Artwork",
                            author: s.user_name || s.user_email || "Participant",
                          })
                        }
                        className="cursor-pointer absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-lg bg-black/75 px-2.5 py-1 text-[10.5px] font-bold text-white border border-white/15 hover:bg-black"
                      >
                        <Maximize2 className="size-3" /> Full View
                      </button>
                    </div>
                  ) : media.kind === "video" && media.playableUrl ? (
                    <div className="aspect-video w-full bg-black flex flex-col">
                      <video
                        controls
                        playsInline
                        preload="metadata"
                        src={media.playableUrl}
                        className="size-full object-contain"
                      />
                    </div>
                  ) : media.kind === "youtube" && media.playableUrl ? (
                    <div className="aspect-video w-full bg-black">
                      <iframe
                        src={media.playableUrl}
                        title={s.title || s.user_name || "Video Submission"}
                        className="size-full"
                        allowFullScreen
                      />
                    </div>
                  ) : media.kind === "audio" && media.url ? (
                    <div className="p-4 bg-gradient-to-br from-violet-950/60 to-slate-950 flex flex-col gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-violet-300">
                        <Music className="size-3.5" /> Uploaded Audio Track
                      </span>
                      <audio controls preload="metadata" src={media.url} className="w-full h-8" />
                    </div>
                  ) : (
                    <div className="flex aspect-video items-center justify-center p-4 text-center text-xs text-[var(--fg-muted)]">
                      {media.url ? (
                        <a
                          href={media.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 font-bold text-sky-300 hover:bg-sky-500/25"
                        >
                          <ExternalLink className="size-3.5" /> Open Submitted File
                        </a>
                      ) : (
                        <span>No media URL attached</span>
                      )}
                    </div>
                  )}

                  {/* Top overlay badges */}
                  <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/75 border border-white/15 px-2.5 py-0.5 text-[10.5px] font-extrabold text-pink-300">
                      <Heart className="size-3 fill-pink-500 text-pink-500" /> {s.audience_votes ?? 0} votes
                    </span>
                    <span className="rounded-full bg-black/75 border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                      {s.category || "General"}
                    </span>
                  </div>
                </div>

                {/* Metadata & Actions */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[13px] text-white flex items-center gap-1">
                          <span>{s.user_name || "Participant"}</span>
                          {s.is_verified && <VerifiedBadge size="xs" />}
                        </p>
                        <p className="truncate font-mono text-[10.5px] text-[var(--fg-subtle)]">
                          {s.registration_reference} • {s.user_email}
                        </p>
                      </div>
                      <StatusBadge value={s.status || "SUBMITTED"} />
                    </div>

                    {s.title && <p className="mt-2 font-semibold text-xs text-amber-200">{s.title}</p>}
                    {s.description && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-[var(--fg-muted)]">{s.description}</p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[10.5px] text-[var(--fg-subtle)]">
                      <span>Submitted: {formatDate(s.submitted_at, true)}</span>
                      {media.url && (
                        <a
                          href={media.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline font-semibold"
                        >
                          <ExternalLink className="size-3" /> Original File
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-2.5">
                    <Button
                      size="sm"
                      variant={isPub ? "secondary" : "primary"}
                      loading={busyKey === `pub-${subId}`}
                      disabled={busyKey !== null}
                      onClick={() => handleToggleSinglePublish(s)}
                      className={cn(
                        "flex-1 text-[11px] font-bold",
                        !isPub && "bg-emerald-600 hover:bg-emerald-500 text-white"
                      )}
                    >
                      {isPub ? (
                        <>
                          <EyeOff className="size-3 mr-1" /> Hide
                        </>
                      ) : (
                        <>
                          <Eye className="size-3 mr-1" /> Publish to Vote
                        </>
                      )}
                    </Button>

                    {!isRejected && (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busyKey !== null}
                        onClick={() => {
                          setRejectTarget({ id: subId, name: s.user_name || "Participant" });
                          setRejectReason("");
                        }}
                        className="text-[11px]"
                      >
                        <XCircle className="size-3 mr-1" /> Reject
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen Artwork Modal */}
      {previewItem && (
        <Modal
          open={!!previewItem}
          onClose={() => setPreviewItem(null)}
          title={previewItem.title}
          subtitle={`Submitted by ${previewItem.author}`}
          wide
        >
          <div className="flex flex-col items-center gap-3">
            <img
              src={previewItem.url}
              alt={previewItem.title}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] w-auto rounded-xl border border-[var(--border)] object-contain bg-black"
            />
            <a
              href={previewItem.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2 text-xs font-bold text-white hover:border-[var(--brand)]"
            >
              <ExternalLink className="size-3.5" /> Open Full Resolution in New Tab
            </a>
          </div>
        </Modal>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <Modal
          open={!!rejectTarget}
          onClose={() => setRejectTarget(null)}
          title="Reject Submission"
          subtitle={`Reject ${rejectTarget.name}'s entry and hide it from public voting`}
        >
          <div className="flex flex-col gap-3 text-xs">
            <label className="flex flex-col gap-1.5">
              <span className="font-semibold text-[var(--fg-muted)]">Rejection Reason (Optional)</span>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Blurry photo, off-topic artwork, or invalid video..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs text-white outline-none focus:border-[var(--brand)]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="danger"
                loading={busyKey === `rej-${rejectTarget.id}`}
                onClick={handleConfirmReject}
              >
                Confirm Reject
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {confirmDialog}
    </div>
  );
}
