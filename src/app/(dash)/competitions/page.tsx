"use client";

import { useState, useMemo, useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import {
  Gavel, Lock, Unlock, Sliders, Scale, Trophy, Send, RefreshCw, Eye, EyeOff, UserPlus, UserMinus,
  Users, FileText, ExternalLink, CheckCircle2, Video, Search, Phone, Mail,
  Upload, Loader2, Plus, Trash2, Pencil, Image as ImageIcon,
  CreditCard, Banknote, CircleDollarSign, Clock, AlertCircle, Copy, Check, Filter, RotateCcw,
  ShieldCheck, ShieldAlert, BadgeCheck, Radio, Mic, SkipForward, Play, Square,
  Link2, Music, FileUp, Sparkles, UserCheck, XCircle, Layers, ArrowRight, Settings, CheckSquare,
  Share2, MessageCircle, Crown, Medal, MessageSquare, Award, X, Images, Film
} from "lucide-react";
import { CrudPage } from "@/components/Crud";
import { Button, Field, Input, Modal, Panel, StatusBadge, Loading, useResource, useConfirm, DataTable, Select, type Column } from "@/components/Kit";
import { KeyValues, StatCard } from "@/components/Dash";
import { useToast } from "@/components/Providers";
import VerifiedBadge from "@/components/VerifiedBadge";
import { competitionsApi, judgesApi, safe, toRows } from "@/lib/api";
import { CompetitionCard } from "./CompetitionCard";
import { SubmissionGalleryPanel, getPlayableCloudinaryVideoUrl } from "./SubmissionGalleryPanel";
import { UserAvatar } from "./UserAvatar";
import { RoundStandingCard, ResultStandingCard } from "./StandingCards";
import { formatDate, formatINR, formatNumber, fromDateTimeInput, rowId, cn } from "@/lib/utils";
import { useRealtimeSubscription } from "@/lib/realtime";

function ImageUploaderField({
  label,
  aspectRatioLabel,
  aspectClass,
  value,
  onChange,
  onUpload,
}: {
  label: string;
  aspectRatioLabel: string;
  aspectClass: string;
  value: string;
  onChange: (url: string) => void;
  onUpload: (file: File) => Promise<any>;
}) {
  const [uploading, setUploading] = useState(false);
  const { push } = useToast();

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await onUpload(file);
      const url = res?.url || res?.card_image_url || res?.banner_image_url || res?.banner_url || res?.image_url;
      if (url) {
        onChange(url);
        push("success", `${label} uploaded successfully.`);
      } else {
        push("error", "No URL returned from upload.");
      }
    } catch (err: any) {
      push("error", err?.message || "Upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-[var(--fg)]">
          {label} <span className="font-bold text-[var(--brand)]">({aspectRatioLabel})</span>
        </span>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-[11px] font-semibold text-[var(--danger)] hover:underline"
          >
            Clear image
          </button>
        )}
      </div>

      <div className="flex items-start gap-3">
        {value ? (
          <div className={cn("relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)] shrink-0 shadow-sm", aspectClass)}>
            <img src={value} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
          </div>
        ) : (
          <div className={cn("grid place-items-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] text-[11px] text-[var(--fg-subtle)] shrink-0", aspectClass)}>
            <ImageIcon className="size-5 opacity-40" />
          </div>
        )}

        <div className="flex flex-col gap-2 flex-1 min-w-0">
          <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--fg)] hover:bg-[var(--surface-2)] transition-colors shadow-sm">
            {uploading ? (
              <>
                <Loader2 className="size-3.5 animate-spin text-[var(--brand)]" /> Uploading to Cloud…
              </>
            ) : (
              <>
                <Upload className="size-3.5 text-[var(--brand)]" /> Choose &amp; Upload Image
              </>
            )}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={handleFile}
            />
          </label>

          <Input
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Or paste direct image URL (https://…)"
            className="text-xs"
          />
        </div>
      </div>
    </div>
  );
}

function JudgingCriteriaBuilder({
  value,
  onChange,
}: {
  value: any[];
  onChange: (criteria: any[]) => void;
}) {
  const criteria = Array.isArray(value) ? value : [];

  const addCriterion = () => {
    onChange([
      ...criteria,
      {
        name: `Criterion ${criteria.length + 1}`,
        description: "",
        max_score: 10,
        weight: 1.0,
        display_order: criteria.length + 1,
      },
    ]);
  };

  const removeCriterion = (idx: number) => {
    onChange(criteria.filter((_, i) => i !== idx));
  };

  const updateCriterion = (idx: number, patch: Partial<any>) => {
    onChange(
      criteria.map((c, i) => (i === idx ? { ...c, ...patch } : c))
    );
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-3.5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-[var(--fg)]">Dynamic Judging Criteria</p>
          <p className="text-[11px] text-[var(--fg-muted)]">
            Define categories, maximum scores &amp; weights for judges scoring worksheet.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={addCriterion} type="button">
          <Plus className="size-3.5" /> Add Criterion
        </Button>
      </div>

      {criteria.length === 0 ? (
        <div className="text-center py-4 rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--fg-subtle)]">
          <p className="italic">No criteria defined yet. Click &quot;Add Criterion&quot; to configure scoring dimensions.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {criteria.map((c, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 shadow-sm"
            >
              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  value={c.name || ""}
                  onChange={(e) => updateCriterion(idx, { name: e.target.value })}
                  placeholder="Criterion Name (e.g. Vocal Quality, Choreography, Style)"
                  className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--fg)] focus:border-[var(--brand)] focus:outline-none"
                />
              </div>
              <div className="w-24 shrink-0">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-[var(--fg-subtle)]">Max:</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={c.max_score ?? 10}
                    onChange={(e) =>
                      updateCriterion(idx, { max_score: parseFloat(e.target.value) || 10 })
                    }
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-xs text-center font-bold text-[var(--fg)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>
              </div>
              <div className="w-20 shrink-0">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] text-[var(--fg-subtle)]">Wt:</span>
                  <input
                    type="number"
                    step={0.1}
                    min={0.1}
                    max={5}
                    value={c.weight ?? 1.0}
                    onChange={(e) =>
                      updateCriterion(idx, { weight: parseFloat(e.target.value) || 1.0 })
                    }
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 py-1 text-xs text-center font-bold text-[var(--fg)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => removeCriterion(idx)}
                className="grid size-7 shrink-0 place-items-center rounded text-[var(--danger)] hover:bg-[var(--surface-3)] transition-colors"
                title="Remove Criterion"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface CompCategoryItem {
  name: string;
  min_age?: number | null;
  max_age?: number | null;
  age_limit?: string;
  price?: number | null;
  description?: string;
}

function CompetitionCategoriesBuilder({
  value,
  onChange,
}: {
  value: CompCategoryItem[] | undefined;
  onChange: (v: CompCategoryItem[]) => void;
}) {
  const categories: CompCategoryItem[] = Array.isArray(value) ? value : [];

  const updateItem = (idx: number, patch: Partial<CompCategoryItem>) => {
    const next = [...categories];
    const raw = { ...next[idx], ...patch } as any;
    const minVal = raw.min_age != null && raw.min_age !== "" && !isNaN(Number(raw.min_age)) ? Number(raw.min_age) : null;
    const maxVal = raw.max_age != null && raw.max_age !== "" && !isNaN(Number(raw.max_age)) ? Number(raw.max_age) : null;
    const priceVal = raw.price != null && raw.price !== "" && !isNaN(Number(raw.price)) ? Math.max(0, Number(raw.price)) : (raw.price === "" ? null : (raw.price ?? null));
    const updated: CompCategoryItem = {
      ...raw,
      min_age: minVal,
      max_age: maxVal,
      price: priceVal,
    };
    if (minVal != null && maxVal != null) {
      updated.age_limit = `${minVal}-${maxVal} years`;
    } else if (minVal != null) {
      updated.age_limit = `${minVal}+ years`;
    } else if (maxVal != null) {
      updated.age_limit = `Up to ${maxVal} years`;
    } else {
      updated.age_limit = "Open for all ages";
    }
    next[idx] = updated;
    onChange(next);
  };

  const removeItem = (idx: number) => {
    onChange(categories.filter((_, i) => i !== idx));
  };

  const addItem = (cat: CompCategoryItem = { name: "", min_age: null, max_age: null, age_limit: "Open for all ages", price: null, description: "" }) => {
    onChange([...categories, cat]);
  };

  const applyPreset = (preset: CompCategoryItem[]) => {
    onChange(preset);
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div>
          <div className="flex items-center gap-1.5 font-semibold text-xs text-[var(--fg)]">
            <Trophy className="size-4 text-[var(--brand)]" />
            Competition Categories &amp; Category-Wise Pricing
          </div>
          <p className="text-[11px] text-[var(--fg-muted)]">
            Configure divisions (e.g. Sub-Junior, Junior, Senior) with specific age limits and optional category-specific prices (₹). If price is blank, the default participation fee is used.
          </p>
        </div>

        {/* Quick Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono text-[var(--fg-muted)] uppercase">Presets:</span>
          <button
            type="button"
            onClick={() =>
              applyPreset([
                { name: "Sub-Junior", min_age: 3, max_age: 7, age_limit: "3-7 years", price: null, description: "Ages 3 to 7 years" },
                { name: "Junior", min_age: 8, max_age: 14, age_limit: "8-14 years", price: null, description: "Ages 8 to 14 years" },
                { name: "Senior", min_age: 15, max_age: 28, age_limit: "15-28 years", price: null, description: "Ages 15 to 28 years" },
              ])
            }
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-[var(--brand)] hover:text-[var(--brand)] transition-colors"
          >
            Sub-Jr / Jr / Sr
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset([
                { name: "Junior", min_age: 6, max_age: 14, age_limit: "6-14 years", price: null, description: "Junior division (6-14 years)" },
                { name: "Senior", min_age: 15, max_age: 30, age_limit: "15-30 years", price: null, description: "Senior division (15-30 years)" },
              ])
            }
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-[var(--brand)] hover:text-[var(--brand)] transition-colors"
          >
            Junior &amp; Senior
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset([
                { name: "Solo", min_age: null, max_age: null, age_limit: "Open for all ages", price: null, description: "Solo performers" },
                { name: "Duet", min_age: null, max_age: null, age_limit: "Open for all ages", price: null, description: "Duet performers" },
                { name: "Group", min_age: null, max_age: null, age_limit: "Open for all ages", price: null, description: "Group performers" },
              ])
            }
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-[var(--brand)] hover:text-[var(--brand)] transition-colors"
          >
            Solo/Duet/Group
          </button>
          <button
            type="button"
            onClick={() => addItem()}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand)] px-2.5 py-1 text-[11px] font-bold text-[var(--on-brand)] shadow-sm hover:opacity-90"
          >
            <Plus className="size-3" /> Add Category
          </button>
        </div>
      </div>

      {categories.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--fg-muted)] border border-dashed border-[var(--border)] rounded-xl">
          <p>No separate categories defined yet.</p>
          <p className="mt-1 text-[11px]">
            Click <strong>Sub-Jr / Jr / Sr</strong> above to automatically configure age-based categories, or add custom ones.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {categories.map((c, idx) => (
            <div
              key={idx}
              className="relative flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid size-6 place-items-center rounded-md bg-[var(--surface-2)] text-[10.5px] font-mono font-bold text-[var(--fg-muted)]">
                  #{idx + 1}
                </span>

                {/* Category Name */}
                <div className="flex-1 min-w-[140px]">
                  <input
                    type="text"
                    value={c.name}
                    onChange={(e) => updateItem(idx, { name: e.target.value })}
                    placeholder="Category Name (e.g. Sub-Junior, Junior, Solo)"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--fg)] outline-none focus:border-[var(--brand)]"
                  />
                </div>

                {/* Min Age */}
                <div className="w-20 sm:w-24">
                  <input
                    type="number"
                    value={c.min_age ?? ""}
                    onChange={(e) => updateItem(idx, { min_age: e.target.value === "" ? null : Number(e.target.value) })}
                    placeholder="Min Age"
                    title="Minimum Age for this category (leave blank if none)"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-mono text-[var(--fg)] outline-none focus:border-[var(--brand)]"
                  />
                </div>

                {/* Max Age */}
                <div className="w-20 sm:w-24">
                  <input
                    type="number"
                    value={c.max_age ?? ""}
                    onChange={(e) => updateItem(idx, { max_age: e.target.value === "" ? null : Number(e.target.value) })}
                    placeholder="Max Age"
                    title="Maximum Age for this category (leave blank if none)"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-mono text-[var(--fg)] outline-none focus:border-[var(--brand)]"
                  />
                </div>

                {/* Category-Specific Price */}
                <div className="relative w-28 sm:w-32">
                  <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-[var(--fg-muted)] text-xs font-bold">
                    ₹
                  </div>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={c.price ?? ""}
                    onChange={(e) => updateItem(idx, { price: e.target.value === "" ? null : Number(e.target.value) })}
                    placeholder="Fee (₹)"
                    title="Category-specific entry fee. Leave blank to inherit general fee, or 0 for Free."
                    className="w-full rounded-lg border border-amber-500/30 bg-[var(--surface-2)] pl-6 pr-2 py-1.5 text-xs font-mono font-bold text-amber-400 outline-none focus:border-amber-400"
                  />
                </div>

                {/* Live Badge Preview */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {c.min_age != null && c.max_age != null ? (
                    <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                      🎯 {c.min_age} to {c.max_age} yrs
                    </span>
                  ) : c.min_age != null ? (
                    <span className="rounded-md border border-blue-500/30 bg-blue-500/15 px-2 py-1 text-[11px] font-semibold text-blue-400 whitespace-nowrap">
                      🎯 {c.min_age}+ yrs
                    </span>
                  ) : c.max_age != null ? (
                    <span className="rounded-md border border-purple-500/30 bg-purple-500/15 px-2 py-1 text-[11px] font-semibold text-purple-400 whitespace-nowrap">
                      🎯 Up to {c.max_age} yrs
                    </span>
                  ) : (
                    <span className="rounded-md border border-sky-500/30 bg-sky-500/15 px-2 py-1 text-[11px] font-semibold text-sky-400 whitespace-nowrap">
                      🌟 Open Age
                    </span>
                  )}

                  {c.price != null ? (
                    c.price === 0 ? (
                      <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-400 whitespace-nowrap">
                        🎁 Free
                      </span>
                    ) : (
                      <span className="rounded-md border border-amber-500/30 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-400 whitespace-nowrap font-mono">
                        ₹{c.price}
                      </span>
                    )
                  ) : (
                    <span className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-1 text-[10px] text-[var(--fg-muted)] whitespace-nowrap" title="Uses default competition fee">
                      Default Fee
                    </span>
                  )}
                </div>

                {/* Delete button */}
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="grid size-8 place-items-center rounded-lg text-red-500 hover:bg-red-500/10 transition-colors ml-auto sm:ml-0"
                  title="Remove this category"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>

              {/* Description */}
              <div>
                <input
                  type="text"
                  value={c.description || ""}
                  onChange={(e) => updateItem(idx, { description: e.target.value })}
                  placeholder="Optional division description / rules (e.g. Group size: 3 to 50 members)"
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11.5px] text-[var(--fg-muted)] outline-none focus:border-[var(--brand)]"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const ALL_AUDIO_FORMATS = ["mp3", "wav", "m4a", "aac", "ogg", "opus", "flac", "amr", "wma", "aiff"];
const ALL_IMAGE_FORMATS = [
  "jpg", "jpeg", "png", "webp", "avif", "gif",
  "heic", "heif", "dng",
  "cr2", "cr3", "nef", "nrw", "arw", "srf", "sr2", "raf", "orf", "rw2", "pef",
  "svg", "ai", "eps", "pdf", "fig", "psd", "psb", "xcf", "kra", "afphoto", "afdesign",
  "tiff", "tif", "bmp", "ico", "icns", "tga", "targa", "exr", "hdr", "jxl", "wbmp",
];
const ALL_IMAGE_ACCEPT = ["image/*", ...ALL_IMAGE_FORMATS.map((ext) => `.${ext}`)].join(",");
const ADMIN_IMAGE_EXT_RE = new RegExp(`\\.(${ALL_IMAGE_FORMATS.join("|")})(\\?|$)`, "i");
const ALL_VIDEO_FORMATS = ["mp4", "mov", "avi", "mkv", "webm", "m4v", "mpeg", "mpg", "mpe", "mpv", "m2v", "mpeg4", "qt", "flv", "wmv", "ts", "mts", "m2ts", "vob", "3gp", "3gpp", "3g2", "ogv", "ogm", "rmvb", "rm", "asf", "divx", "f4v", "mxf"];

const isVideoUploadFieldCfg = (f: any): boolean => {
  if (!f) return false;
  const fType = String(f.type || "").toUpperCase();
  if (fType !== "VIDEO") return false;
  const fmts = Array.isArray(f.allowed_formats) ? f.allowed_formats.map((x: any) => String(x).toLowerCase()) : [];
  const fname = String(f.name || "").toLowerCase();
  return (
    fmts.some((ext: string) => ["mp4", "mov", "avi", "mkv", "webm", "m4v", "mpeg", "3gp"].includes(ext)) ||
    fname.includes("video_file") ||
    fname.includes("upload")
  );
};

const SUBMISSION_PRESETS = [
  {
    id: "art_image_only",
    label: "🎨 Art Competition (Artwork Image Only)",
    hint: "Strictly image/drawing upload only (no video upload) for public gallery viewing & voting",
    fields: [
      {
        name: "artwork_image",
        label: "Artwork / Image Upload",
        type: "IMAGE",
        required: true,
        allowed_formats: ALL_IMAGE_FORMATS,
        max_size_mb: 50.0,
        description: "Upload any drawing or artwork file (JPG, PNG, WEBP, AVIF, GIF, HEIC, HEIF, DNG, RAW, SVG, AI, EPS, PDF, FIG, PSD, PSB, XCF, KRA, AFPHOTO, AFDESIGN, TIFF, BMP, ICO, ICNS, TGA, EXR, HDR, JXL, WBMP — up to 50 MB)",
        display_order: 1,
      },
    ],
  },
  {
    id: "dance_video_upload",
    label: "💃 Dance Competition (Direct Video File)",
    hint: "For Dance/performance competitions: contestants upload a video file directly (.mp4, .mov, .avi, .mkv, .webm, .3gp)",
    fields: [
      {
        name: "video_file",
        label: "Dance Performance Video File",
        type: "VIDEO",
        required: true,
        allowed_formats: ALL_VIDEO_FORMATS,
        max_size_mb: 95.0,
        description: "Upload your dance performance video file (.mp4, .mov, .avi, .mkv, .webm, .3gp, up to 95 MB)",
        display_order: 1,
      },
    ],
  },
  {
    id: "video_or_link",
    label: "🎥 Dance Video File + YouTube Link",
    hint: "For Dance competitions: contestants can upload a direct video file or submit a YouTube link",
    fields: [
      {
        name: "video_file",
        label: "Direct Video File Upload",
        type: "VIDEO",
        required: false,
        allowed_formats: ALL_VIDEO_FORMATS,
        max_size_mb: 95.0,
        description: "Upload video file (.mp4, .mov, .avi, .mkv, .webm, .wmv, .flv, etc. up to 95 MB)",
        display_order: 1,
      },
      {
        name: "video_link",
        label: "YouTube Video Link (Alternative)",
        type: "URL",
        required: false,
        allowed_formats: ["youtube", "drive", "url"],
        description: "Or submit a YouTube performance link",
        display_order: 2,
      },
    ],
  },

  {
    id: "link_only",
    label: "🔗 Drive / YouTube Link Only",
    hint: "Contestants only submit a video/drive link (No file or audio upload)",
    fields: [
      {
        name: "Performance Link",
        label: "YouTube / Drive Video Link",
        type: "URL",
        required: true,
        allowed_formats: ["youtube", "drive", "url"],
        description: "Submit public YouTube video or Google Drive link",
        display_order: 1,
      },
    ],
  },
  {
    id: "audio_only",
    label: "🎵 Audio / Music Track",
    hint: "Contestants upload any music or audio recording (MP3, WAV, M4A, AAC, WhatsApp Audio, etc.)",
    fields: [
      {
        name: "Audition Audio Track",
        label: "Audio / Music Recording",
        type: "AUDIO",
        required: true,
        allowed_formats: ALL_AUDIO_FORMATS,
        max_size_mb: 25.0,
        description: "Upload any music or audio file (MP3, WAV, M4A, AAC, OGG, OPUS, WhatsApp Audio, etc.)",
        display_order: 1,
      },
    ],
  },
  {
    id: "link_and_audio",
    label: "🌟 Link + Audio Track",
    hint: "Both a video link (Drive/YouTube) and any music/audio file are accepted",
    fields: [
      {
        name: "Performance Link",
        label: "YouTube / Drive Video Link",
        type: "URL",
        required: true,
        allowed_formats: ["youtube", "drive", "url"],
        description: "Submit YouTube or Google Drive performance video link",
        display_order: 1,
      },
      {
        name: "Backing Audio Track",
        label: "Audio / Music Track (Optional)",
        type: "AUDIO",
        required: false,
        allowed_formats: ALL_AUDIO_FORMATS,
        max_size_mb: 25.0,
        description: "Upload any backing or vocal soundtrack (MP3, WAV, M4A, WhatsApp Audio, etc.)",
        display_order: 2,
      },
    ],
  },
  {
    id: "file_only",
    label: "📁 Document / Portfolio",
    hint: "Contestants upload portfolio, photos or documents (.pdf, images, .zip)",
    fields: [
      {
        name: "Portfolio Submission",
        label: "Portfolio Document / Photos",
        type: "DOCUMENT",
        required: true,
        allowed_formats: ["pdf", "docx", "png", "jpg", "zip"],
        max_size_mb: 25.0,
        description: "Upload PDF or image portfolio",
        display_order: 1,
      },
    ],
  },
  {
    id: "all_formats",
    label: "🎛️ Full (Link + Audio + Portfolio)",
    hint: "Configures all 3 formats for comprehensive multi-stage submissions",
    fields: [
      {
        name: "Performance Video Link",
        label: "YouTube / Drive Video Link",
        type: "URL",
        required: true,
        display_order: 1,
      },
      {
        name: "Audition Audio File",
        label: "Audio / Music Track",
        type: "AUDIO",
        required: false,
        display_order: 2,
      },
      {
        name: "Portfolio / Photos",
        label: "Photos or Portfolio Document",
        type: "DOCUMENT",
        required: false,
        display_order: 3,
      },
    ],
  },
];

function SubmissionFieldsBuilder({
  value,
  onChange,
}: {
  value?: any[];
  onChange: (val: any[]) => void;
}) {
  const fields = Array.isArray(value) && value.length > 0 ? value : [];

  const addField = () => {
    const nextOrder = fields.length + 1;
    onChange([
      ...fields,
      {
        name: `Submission Field ${nextOrder}`,
        label: `Submission Field ${nextOrder}`,
        type: "URL",
        required: true,
        display_order: nextOrder,
      },
    ]);
  };

  const removeField = (idx: number) => {
    onChange(fields.filter((_, i) => i !== idx));
  };

  const updateField = (idx: number, patch: Partial<any>) => {
    onChange(
      fields.map((f, i) => {
        if (i !== idx) return f;
        const updated = { ...f, ...patch };
        if (patch.label && (!f.name || f.name === f.label)) {
          updated.name = patch.label;
        }
        return updated;
      })
    );
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-[var(--fg)] flex items-center gap-1.5">
            <Sparkles className="size-3.5 text-amber-400" /> Submission Requirements &amp; Formats
          </p>
          <p className="text-[11px] text-[var(--fg-muted)]">
            Configure what participants must submit. If only a link is added, participants only see the link field (no MP3/video upload needed).
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={addField} type="button">
          <Plus className="size-3.5" /> Add Field
        </Button>
      </div>

      {/* Quick 1-click Preset Selector */}
      <div className="flex flex-col gap-1.5 pt-1">
        <p className="text-[10px] font-semibold text-[var(--fg-subtle)] uppercase tracking-wider">Quick Presets:</p>
        <div className="flex flex-wrap gap-1.5">
          {SUBMISSION_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.fields)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-muted)] hover:border-[var(--brand)] hover:text-[var(--brand)] hover:bg-[var(--surface-2)] transition-all"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {fields.length === 0 ? (
        <div className="text-center py-4 rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] text-xs text-[var(--fg-subtle)]">
          <p className="italic">No submission fields configured. Choose a preset above or click &quot;Add Field&quot;.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {fields.map((f, idx) => {
            const fType = String(f.type || "URL").toUpperCase();
            const isVidUpload = isVideoUploadFieldCfg(f);
            const uiType = isVidUpload ? "VIDEO_UPLOAD" : fType;
            return (
              <div
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 shadow-sm"
              >
                <div className="flex items-center gap-2 shrink-0">
                  <span className="grid size-5 place-items-center rounded bg-[var(--surface-2)] text-[10px] font-bold text-[var(--fg-subtle)]">
                    #{idx + 1}
                  </span>
                  {uiType === "URL" ? (
                    <Link2 className="size-3.5 text-sky-400" />
                  ) : uiType === "VIDEO_UPLOAD" ? (
                    <Film className="size-3.5 text-rose-400" />
                  ) : uiType === "VIDEO" ? (
                    <Video className="size-3.5 text-rose-400" />
                  ) : uiType === "IMAGE" ? (
                    <ImageIcon className="size-3.5 text-pink-400" />
                  ) : uiType === "AUDIO" ? (
                    <Music className="size-3.5 text-violet-400" />
                  ) : (
                    <FileUp className="size-3.5 text-amber-400" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={f.label || f.name || ""}
                    onChange={(e) => updateField(idx, { label: e.target.value, name: e.target.value })}
                    placeholder="Field Label (e.g. Artwork Image Upload or Performance Video)"
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--fg)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>

                <div className="w-full sm:w-52 shrink-0">
                  <select
                    value={uiType}
                    onChange={(e) => {
                      const nextUi = e.target.value;
                      if (nextUi === "VIDEO_UPLOAD") {
                        updateField(idx, {
                          type: "VIDEO",
                          allowed_formats: ALL_VIDEO_FORMATS,
                          max_size_mb: 95.0,
                          name: f.name && f.name.toLowerCase().includes("video") ? f.name : "video_file",
                        });
                      } else if (nextUi === "VIDEO") {
                        updateField(idx, {
                          type: "VIDEO",
                          allowed_formats: ["youtube"],
                          max_size_mb: null,
                        });
                      } else if (nextUi === "IMAGE") {
                        updateField(idx, {
                          type: "IMAGE",
                          allowed_formats: ALL_IMAGE_FORMATS,
                          max_size_mb: 25.0,
                        });
                      } else {
                        updateField(idx, { type: nextUi, allowed_formats: undefined });
                      }
                    }}
                    className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-xs font-medium text-[var(--fg)] focus:border-[var(--brand)] focus:outline-none"
                  >
                    <option value="IMAGE">🎨 Artwork Image Only (Art Competition)</option>
                    <option value="VIDEO_UPLOAD">💃 Direct Video File Upload (Dance Only)</option>
                    <option value="URL">🔗 Drive / YouTube Link</option>
                    <option value="VIDEO">🔴 YouTube Link Only</option>
                    <option value="AUDIO">🎵 Audio / Music Upload</option>
                    <option value="DOCUMENT">📁 Document / PDF Upload</option>
                  </select>
                </div>

                <div className="flex items-center justify-between sm:justify-start gap-2 shrink-0">
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--fg-muted)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={f.required !== false}
                      onChange={(e) => updateField(idx, { required: e.target.checked })}
                      className="size-3.5 accent-[var(--brand)] rounded"
                    />
                    Required
                  </label>

                  <button
                    type="button"
                    onClick={() => removeField(idx)}
                    className="grid size-7 place-items-center rounded text-[var(--danger)] hover:bg-[var(--surface-3)] transition-colors"
                    title="Remove Field"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function CompetitionsPage() {
  const { push } = useToast();
  const { confirm, dialog } = useConfirm();
  const [detail, setDetail] = useState<any | null>(null);
  const [modalTab, setModalTab] = useState<"participants" | "gallery" | "workflow" | "judges" | "stage" | "rounds" | "results">("participants");
  const [shareComp, setShareComp] = useState<any | null>(null);

  const run = async (label: string, fn: () => Promise<any>, reload: () => void, needsConfirm?: string) => {
    if (needsConfirm) {
      const ok = await confirm(label, needsConfirm);
      if (!ok) return;
    }
    try { await fn(); push("success", `${label} done.`); reload(); }
    catch (e: any) { push("error", e?.message || `${label} failed.`); }
  };

  return (
    <div className="flex flex-col gap-6">
      <CrudPage
        config={{
          title: "Competitions",
          singular: "Competition",
          subtitle: "Contests and talent shows with judging, voting and rankings",
          emptyBody: "Create a competition to open registrations and assign judges.",
          load: () => competitionsApi.list({ limit: 100 }),
          create: (b) => competitionsApi.create(b),
          update: (id, b) => competitionsApi.update(id, b),
          remove: (id) => competitionsApi.remove(id),
          searchKeys: ["title", "name"],
          pageSize: 8,
          columns: [
            { key: "title", header: "Competition", render: (r: any) => (
              <div className="min-w-0">
                <p className="truncate font-semibold">{r.title || r.name || "Untitled"}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  <span className="truncate text-[11.5px] text-[var(--fg-muted)]">{r.category || r.type || "General"}</span>
                  {Array.isArray(r.categories) && r.categories.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {r.categories.map((c: any, i: number) => (
                        <span key={i} className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400 border border-amber-500/20">
                          <span>{c.name} {c.age_limit ? `(${c.age_limit})` : (c.min_age != null || c.max_age != null ? `(${c.min_age ?? 0}-${c.max_age ?? "+"}y)` : "")}</span>
                          {c.price != null && (
                            <span className="font-mono font-bold text-amber-300">
                              • {c.price === 0 ? "Free" : `₹${c.price}`}
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) },
            { key: "status", header: "Status", render: (r: any) => <StatusBadge value={r.status || r.state} /> },
            { key: "is_published", header: "Published", render: (r: any) => <StatusBadge value={r.is_published ? "published" : "draft"} /> },
            { key: "start_date", header: "Starts", render: (r: any) => formatDate(r.start_date || r.starts_at, true) },
            { key: "registration_deadline", header: "Reg Deadline", render: (r: any) => (
              r.registration_deadline ? (
                <span className="text-xs text-[var(--fg)]">{formatDate(r.registration_deadline, true)}</span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                  Open / No deadline
                </span>
              )
            ) },
            { key: "formats", header: "Formats", render: (r: any) => {
              const fmts = r.submission_formats || [];
              const fields = r.dynamic_submission_fields || [];
              const hasImg = fmts.includes("IMAGE") || !!r.allow_image_upload || fields.some((f: any) => f.type === "IMAGE");
              const hasVidUp = fmts.includes("VIDEO_UPLOAD") || !!r.allow_video_upload || fields.some(isVideoUploadFieldCfg);
              const hasL = fmts.includes("VIDEO_LINK") || !!r.allow_video_link || fields.some((f: any) => f.type === "URL" || (f.type === "VIDEO" && !isVideoUploadFieldCfg(f)) || /link|url|drive|youtube/i.test(f.name));
              const hasA = fmts.includes("AUDIO") || !!r.allow_audio_upload || fields.some((f: any) => f.type === "AUDIO" || /audio|mp3/i.test(f.name));
              const hasF = (fmts.includes("FILE") || !!r.allow_file_upload || fields.some((f: any) => f.type === "DOCUMENT" || /file|document/i.test(f.name))) && !hasImg;
              return (
                <div className="flex flex-wrap items-center gap-1">
                  {hasImg && <span className="rounded bg-pink-500/15 px-1.5 py-0.5 text-[10.5px] font-medium text-pink-400">Art/Img</span>}
                  {hasVidUp && <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10.5px] font-medium text-rose-400">Video</span>}
                  {hasL && <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-sky-400">Link</span>}
                  {hasA && <span className="rounded bg-violet-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-violet-400">MP3</span>}
                  {hasF && <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-400">File</span>}
                </div>
              );
            } },
          ],
          renderCard: (row: any, { reload, edit, remove }) => (
            <CompetitionCard
              row={row}
              onOpen={(tab) => { setDetail(row); setModalTab(tab); }}
              onShare={() => setShareComp(row)}
              onTogglePublish={() =>
                run(
                  row.is_published ? "Unpublish" : "Publish",
                  () => (row.is_published ? competitionsApi.unpublish(rowId(row)) : competitionsApi.publish(rowId(row))),
                  reload
                )
              }
              onTogglePublicForVote={() => {
                const resultsPub = Boolean(row.score_visible_for_public || row.results_published || row.result_status === "PUBLISHED");
                const vStatus = String(row.effective_voting_status || row.voting_status || "CLOSED").toUpperCase();
                const isLive = Boolean(row.can_vote ?? (vStatus === "OPEN" && !resultsPub));
                if (isLive) {
                  run(
                    "Stop Public Voting",
                    () => competitionsApi.closeVoting(rowId(row)),
                    reload
                  );
                } else {
                  run(
                    "Public for Vote",
                    () =>
                      competitionsApi.publishSubmissions(rowId(row), {
                        open_voting: true,
                        publish_competition: true,
                      }),
                    reload
                  );
                }
              }}
              onEdit={edit}
              onDelete={remove}
            />
          ),
          fields: [
            { name: "title", label: "Title", required: true, placeholder: "e.g. Big Classic Dance Competition" },
            { name: "category", label: "Primary Genre / Domain", half: true, placeholder: "e.g. Dance, Singing, Acting" },
            { name: "max_participants", label: "Max participants", type: "number", half: true, placeholder: "e.g. 150" },
            {
              name: "categories",
              label: "Age Divisions & Categories",
              defaultValue: [],
              render: ({ value, onChange }) => (
                <CompetitionCategoriesBuilder value={value} onChange={onChange} />
              ),
            },
            {
              name: "card_image_url",
              label: "16:9 Desktop Image / Card",
              half: true,
              render: ({ value, onChange }) => (
                <ImageUploaderField
                  label="Desktop / Card Image"
                  aspectRatioLabel="16:9 Aspect Ratio"
                  aspectClass="w-32 aspect-video"
                  value={value}
                  onChange={onChange}
                  onUpload={(f) => competitionsApi.uploadCard(f)}
                />
              ),
            },
            {
              name: "banner_image_url",
              label: "9:16 Mobile Image / Banner",
              half: true,
              render: ({ value, onChange }) => (
                <ImageUploaderField
                  label="Mobile Banner Image"
                  aspectRatioLabel="9:16 Aspect Ratio"
                  aspectClass="w-16 aspect-[9/16]"
                  value={value}
                  onChange={onChange}
                  onUpload={(f) => competitionsApi.uploadBanner(f)}
                />
              ),
            },
            {
              name: "share_image_url",
              label: "Social Share / Open Graph Poster (1200x630)",
              half: true,
              render: ({ value, onChange }) => (
                <ImageUploaderField
                  label="Social Sharing / OG Poster"
                  aspectRatioLabel="1.91:1 Landscape Preview (1200x630)"
                  aspectClass="w-32 aspect-[1.91/1]"
                  value={value}
                  onChange={onChange}
                  onUpload={(f) => competitionsApi.uploadShareImage(f)}
                />
              ),
            },
            { name: "description", label: "Description", type: "textarea", placeholder: "Details about this competition…" },
            { name: "start_date", label: "Competition starts (IST)", type: "datetime", half: true, required: true },
            { name: "end_date", label: "Competition ends (IST)", type: "datetime", half: true, required: true },
            { name: "registration_start_date", label: "Registration starts (IST)", type: "datetime", half: true, hint: "Defaults to now if empty" },
            { name: "registration_deadline", label: "Registration deadline (IST)", type: "datetime", half: true, hint: "Optional — leave empty for open-ended registration (no deadline)" },
            { name: "submission_deadline", label: "Submission deadline (IST)", type: "datetime", half: true, hint: "Defaults to competition end if empty" },
            { name: "participation_fee", label: "Entry fee (₹)", type: "number", half: true, defaultValue: 0 },
            { name: "min_age", label: "Min age", type: "number", half: true, placeholder: "Optional" },
            { name: "max_age", label: "Max age", type: "number", half: true, placeholder: "Optional" },
            { name: "audience_voting_enabled", label: "Audience voting enabled", type: "toggle", half: true, defaultValue: true },
            { name: "judge_scoring_enabled", label: "Judge scoring enabled", type: "toggle", half: true, defaultValue: true },
            {
              name: "audience_vote_weight",
              label: "Audience Vote Weight (%)",
              type: "number",
              half: true,
              defaultValue: 50,
              placeholder: "e.g. 50 (50% audience, 50% judges)",
              hint: "Weight of audience votes in final score (0-100%). Remaining % is assigned to judges.",
            },
            { name: "total_rounds", label: "Total competition rounds", type: "number", half: true, defaultValue: 3, placeholder: "e.g. 1, 2, or 3 rounds" },
            {
              name: "voting_duration_days",
              label: "Voting window (days after publish)",
              type: "number",
              half: true,
              placeholder: "e.g. 3 (optional)",
              hint: "Number of days public voting stays open once admin publishes submissions.",
            },
            { name: "score_visible_for_public", label: "Score visible for public", type: "toggle", half: true, defaultValue: false, hint: "When OFF, public scores are private; contestants only see their own score." },
            { name: "is_published", label: "Published", type: "toggle", half: true, defaultValue: false },
            {
              name: "dynamic_submission_fields",
              label: "Submission Requirements & Formats",
              defaultValue: [
                {
                  name: "Performance Link",
                  label: "YouTube / Drive Video Link",
                  type: "URL",
                  required: true,
                  display_order: 1,
                },
              ],
              render: ({ value, onChange }) => (
                <SubmissionFieldsBuilder value={value} onChange={onChange} />
              ),
            },
            {
              name: "judging_criteria",
              label: "Dynamic Judging Criteria",
              defaultValue: [
                { name: "Skill & Technique", max_score: 10, weight: 1.0, display_order: 1 },
                { name: "Creativity & Style", max_score: 10, weight: 1.0, display_order: 2 },
                { name: "Overall Impression", max_score: 10, weight: 1.0, display_order: 3 },
              ],
              render: ({ value, onChange }) => (
                <JudgingCriteriaBuilder value={value} onChange={onChange} />
              ),
            },
          ],
          toForm: (r: any) => ({
            title: r.title || r.name || "",
            description: r.description || "",
            category: r.category || "",
            categories: Array.isArray(r.categories)
              ? r.categories.map((c: any) => ({
                  name: c.name || "",
                  min_age: c.min_age ?? null,
                  max_age: c.max_age ?? null,
                  age_limit: c.age_limit || "",
                  price: c.price !== null && c.price !== undefined && c.price !== "" ? Number(c.price) : null,
                  description: c.description || "",
                }))
              : [],
            card_image_url: r.card_image_url || r.image_url || "",
            banner_image_url: r.banner_image_url || r.banner_url || "",
            share_image_url: r.share_image_url || "",
            max_participants: r.max_participants ?? "",
            start_date: r.start_date || r.starts_at || r.start_time || r.start || "",
            end_date: r.end_date || r.ends_at || r.end_time || r.end || "",
            registration_start_date: r.registration_start_date || r.registration_start || r.reg_start_date || r.registration_opens_at || "",
            registration_deadline: r.registration_deadline || r.registration_end || r.registration_end_date || r.reg_deadline || r.registration_closes_at || "",
            submission_deadline: r.submission_deadline || r.submission_end || r.submission_closes_at || "",
            participation_fee: r.participation_fee ?? 0,
            min_age: r.min_age ?? "",
            max_age: r.max_age ?? "",
            audience_voting_enabled: r.audience_voting_enabled ?? r.voting_enabled ?? true,
            judge_scoring_enabled: r.judge_scoring_enabled ?? true,
            audience_vote_weight: r.audience_vote_weight != null
              ? (r.audience_vote_weight <= 1.0 ? Math.round(r.audience_vote_weight * 100) : Math.round(r.audience_vote_weight))
              : 50,
            total_rounds: r.total_rounds ?? (Array.isArray(r.rounds) ? r.rounds.length : 3),
            voting_duration_days: r.voting_duration_days ?? r.voting_time ?? "",
            score_visible_for_public: !!(r.score_visible_for_public || r.results_published),
            dynamic_submission_fields: Array.isArray(r.dynamic_submission_fields) && r.dynamic_submission_fields.length
              ? r.dynamic_submission_fields
              : r.allow_image_upload
              ? [{ name: "artwork_image", label: "Artwork / Image Upload", type: "IMAGE", required: true, allowed_formats: ALL_IMAGE_FORMATS, max_size_mb: 25.0, display_order: 1 }]
              : r.allow_video_upload
              ? [{ name: "video_file", label: "Video File Upload", type: "VIDEO", required: true, allowed_formats: ALL_VIDEO_FORMATS, max_size_mb: 95.0, display_order: 1 }]
              : (r.allow_audio_upload && !r.allow_video_link)
              ? [{ name: "Audition Audio Track", label: "MP3 Audio Recording", type: "AUDIO", required: true, display_order: 1 }]
              : [{ name: "Performance Link", label: "YouTube / Drive Video Link", type: "URL", required: true, display_order: 1 }],
            judging_criteria: Array.isArray(r.judging_criteria) && r.judging_criteria.length
              ? r.judging_criteria
              : [
                  { name: "Skill & Technique", max_score: 10, weight: 1.0, display_order: 1 },
                  { name: "Creativity & Style", max_score: 10, weight: 1.0, display_order: 2 },
                  { name: "Overall Impression", max_score: 10, weight: 1.0, display_order: 3 },
                ],
            is_published: !!r.is_published,
          }),
          toBody: (v: any, editing: any) => {
            const toIso = (val?: string | null) => fromDateTimeInput(val);

            const voteEnabled = v.audience_voting_enabled !== undefined ? !!v.audience_voting_enabled : true;
            let judgeEnabled = v.judge_scoring_enabled !== undefined ? !!v.judge_scoring_enabled : true;
            if (!voteEnabled && !judgeEnabled) {
              judgeEnabled = true;
            }

            const cleanCriteria = Array.isArray(v.judging_criteria) && v.judging_criteria.length
              ? v.judging_criteria.map((c: any, idx: number) => ({
                  name: String(c.name || `Criterion ${idx + 1}`).trim(),
                  description: c.description ? String(c.description).trim() : null,
                  max_score: Number(c.max_score) || 10,
                  weight: Number(c.weight) || 1.0,
                  display_order: idx + 1,
                }))
              : judgeEnabled
              ? [
                  { name: "Skill & Technique", max_score: 10, weight: 1.0, display_order: 1 },
                  { name: "Creativity & Style", max_score: 10, weight: 1.0, display_order: 2 },
                  { name: "Overall Impression", max_score: 10, weight: 1.0, display_order: 3 },
                ]
              : [];

            const rawSubmissionFields = Array.isArray(v.dynamic_submission_fields) && v.dynamic_submission_fields.length > 0
              ? v.dynamic_submission_fields
              : [
                  { name: "Performance Link", label: "YouTube / Drive Video Link", type: "URL", required: true, display_order: 1 },
                ];

            const cleanSubmissionFields = rawSubmissionFields.map((f: any, idx: number) => {
              const safeName = String(f.name || f.label || `Field ${idx + 1}`).trim().replace(/,/g, " ");
              const fieldType = String(f.type || "URL").toUpperCase();
              const isVidUpload = isVideoUploadFieldCfg(f);
              return {
                name: safeName,
                label: String(f.label || safeName).trim().replace(/,/g, " "),
                type: fieldType,
                description: f.description ? String(f.description).trim() : null,
                required: f.required !== false,
                allowed_formats:
                  fieldType === "AUDIO"
                    ? ALL_AUDIO_FORMATS
                    : isVidUpload
                    ? ALL_VIDEO_FORMATS
                    : fieldType === "VIDEO"
                    ? ["youtube"]
                    : fieldType === "IMAGE"
                    ? ALL_IMAGE_FORMATS
                    : fieldType === "URL"
                    ? ["youtube", "drive", "url"]
                    : ["pdf", "docx", "png", "jpg", "jpeg", "webp", "zip"],
                max_size_mb: fieldType === "AUDIO" ? 25.0 : isVidUpload ? 95.0 : fieldType === "DOCUMENT" || fieldType === "IMAGE" ? 25.0 : null,
                display_order: idx + 1,
              };
            });

            const hasImage = cleanSubmissionFields.some((f: any) => f.type === "IMAGE");
            const hasVideoUpload = cleanSubmissionFields.some(isVideoUploadFieldCfg);
            const hasLink = cleanSubmissionFields.some((f: any) => (f.type === "URL" || (f.type === "VIDEO" && !isVideoUploadFieldCfg(f)) || (/link|url|drive|youtube/i.test(f.name) && !isVideoUploadFieldCfg(f))));
            const hasAudio = cleanSubmissionFields.some((f: any) => f.type === "AUDIO" || /audio|mp3|sound|song|singing/i.test(f.name));
            const hasDocFile = cleanSubmissionFields.some((f: any) => f.type === "DOCUMENT" || f.type === "FILE" || (/file|document/i.test(f.name) && !isVideoUploadFieldCfg(f)));
            const hasFile = hasDocFile || hasImage;

            const allowedFormats: string[] = [];
            if (hasImage && !hasDocFile) allowedFormats.push("IMAGE");
            else if (hasFile) allowedFormats.push("FILE");
            if (hasVideoUpload) allowedFormats.push("VIDEO_UPLOAD");
            if (hasLink) allowedFormats.push("VIDEO_LINK");
            if (hasAudio) allowedFormats.push("AUDIO");
            if (allowedFormats.length === 0) allowedFormats.push("VIDEO_LINK");

            const submissionFormatConfig = {
              allow_file_upload: hasFile,
              allow_image_upload: hasImage,
              allow_video_link: hasLink,
              allow_video_upload: hasVideoUpload,
              allow_audio_upload: hasAudio,
              allowed_submission_types: allowedFormats,
              enabled_fields: cleanSubmissionFields.map((f: any) => f.name),
              description: `Allowed submission formats: ${allowedFormats.join(", ")}`,
            };

            const cleanCategories = Array.isArray(v.categories) && v.categories.length > 0
              ? v.categories.filter((c: any) => c && String(c.name || "").trim()).map((c: any) => {
                  const min = c.min_age !== null && c.min_age !== undefined && c.min_age !== "" ? Number(c.min_age) : null;
                  const max = c.max_age !== null && c.max_age !== undefined && c.max_age !== "" ? Number(c.max_age) : null;
                  const price = c.price !== null && c.price !== undefined && c.price !== "" && !isNaN(Number(c.price)) ? Math.max(0, Number(c.price)) : null;
                  let ageLimit = "Open for all ages";
                  if (min != null && max != null) {
                    ageLimit = `${min}-${max} years`;
                  } else if (min != null) {
                    ageLimit = `${min}+ years`;
                  } else if (max != null) {
                    ageLimit = `Up to ${max} years`;
                  }
                  return {
                    name: String(c.name).trim(),
                    min_age: min,
                    max_age: max,
                    age_limit: ageLimit,
                    price: price,
                    description: c.description ? String(c.description).trim() : null,
                  };
                })
              : [];

            const rawAudienceWeight = v.audience_vote_weight !== "" && v.audience_vote_weight != null ? Number(v.audience_vote_weight) : 50;
            const normAudiencePct = Math.max(0, Math.min(100, isNaN(rawAudienceWeight) ? 50 : rawAudienceWeight));
            const audienceWeight = !judgeEnabled ? 1.0 : !voteEnabled ? 0.0 : Number((normAudiencePct / 100).toFixed(2));
            const judgeWeight = !voteEnabled ? 1.0 : !judgeEnabled ? 0.0 : Number((1.0 - audienceWeight).toFixed(2));

            if (editing) {
              // Dates: send each edited value as UTC ISO. Required dates (start/end)
              // are only included when present so an empty field can never wipe them
              // or trigger a backend validation error. registration_deadline stays
              // explicitly clearable (null = open-ended registration).
              const startIso = toIso(v.start_date);
              const endIso = toIso(v.end_date);
              const regStartIso = toIso(v.registration_start_date);
              const subIso = toIso(v.submission_deadline);
              return {
                ...(startIso ? { start_date: startIso } : {}),
                ...(endIso ? { end_date: endIso } : {}),
                ...(regStartIso ? { registration_start_date: regStartIso } : {}),
                registration_deadline: toIso(v.registration_deadline) || null,
                ...(subIso ? { submission_deadline: subIso } : {}),
                title: v.title ? String(v.title).trim() : undefined,
                description: v.description !== undefined ? String(v.description || "").trim() : undefined,
                category: v.category ? String(v.category).trim() : (cleanCategories[0]?.name || undefined),
                categories: cleanCategories,
                card_image_url: v.card_image_url ? String(v.card_image_url).trim() : null,
                image_url: v.card_image_url ? String(v.card_image_url).trim() : null,
                banner_image_url: v.banner_image_url ? String(v.banner_image_url).trim() : null,
                banner_url: v.banner_image_url ? String(v.banner_image_url).trim() : null,
                share_image_url: v.share_image_url ? String(v.share_image_url).trim() : null,
                max_participants: v.max_participants === "" || v.max_participants == null ? null : Number(v.max_participants),
                participation_fee: v.participation_fee === "" || v.participation_fee == null ? 0 : Number(v.participation_fee),
                min_age: v.min_age === "" || v.min_age == null ? null : Number(v.min_age),
                max_age: v.max_age === "" || v.max_age == null ? null : Number(v.max_age),
                is_published: !!v.is_published,
                audience_voting_enabled: voteEnabled,
                judge_scoring_enabled: judgeEnabled,
                audience_vote_weight: audienceWeight,
                judge_score_weight: judgeWeight,
                total_rounds: v.total_rounds ? Number(v.total_rounds) : undefined,
                voting_duration_days: v.voting_duration_days !== "" && v.voting_duration_days != null ? Number(v.voting_duration_days) : null,
                voting_time: v.voting_duration_days !== "" && v.voting_duration_days != null ? Number(v.voting_duration_days) : null,
                score_visible_for_public: v.score_visible_for_public !== undefined ? !!v.score_visible_for_public : undefined,
                judging_criteria: cleanCriteria,
                allow_file_upload: hasFile,
                allow_image_upload: hasImage,
                allow_video_link: hasLink,
                allow_video_upload: hasVideoUpload,
                allow_audio_upload: hasAudio,
                submission_formats: allowedFormats,
                submission_format_config: submissionFormatConfig,
                dynamic_submission_fields: cleanSubmissionFields,
              };
            }

            const sDate = toIso(v.start_date) || new Date().toISOString();
            const eDate = toIso(v.end_date) || new Date(Date.now() + 7 * 86400000).toISOString();
            const regStart = toIso(v.registration_start_date) || new Date().toISOString();
            const regEnd = toIso(v.registration_deadline) || null;
            const subEnd = toIso(v.submission_deadline) || eDate;

            return {
              title: String(v.title || "").trim(),
              description: String(v.description || v.title || "").trim(),
              category: String(v.category || cleanCategories[0]?.name || "General").trim() || "General",
              categories: cleanCategories,
              type: "General",
              card_image_url: v.card_image_url ? String(v.card_image_url).trim() : null,
              image_url: v.card_image_url ? String(v.card_image_url).trim() : null,
              banner_image_url: v.banner_image_url ? String(v.banner_image_url).trim() : null,
              banner_url: v.banner_image_url ? String(v.banner_image_url).trim() : null,
              share_image_url: v.share_image_url ? String(v.share_image_url).trim() : null,
              max_participants: v.max_participants === "" || v.max_participants == null ? null : Number(v.max_participants),
              participation_fee: v.participation_fee === "" || v.participation_fee == null ? 0 : Number(v.participation_fee),
              currency: "INR",
              min_age: v.min_age === "" || v.min_age == null ? null : Number(v.min_age),
              max_age: v.max_age === "" || v.max_age == null ? null : Number(v.max_age),
              start_date: sDate,
              end_date: eDate,
              registration_start_date: regStart,
              registration_deadline: regEnd,
              submission_deadline: subEnd,
              is_published: !!v.is_published,
              audience_voting_enabled: voteEnabled,
              judge_scoring_enabled: judgeEnabled,
              total_rounds: v.total_rounds ? Number(v.total_rounds) : 3,
              voting_duration_days: v.voting_duration_days !== "" && v.voting_duration_days != null ? Number(v.voting_duration_days) : null,
              voting_time: v.voting_duration_days !== "" && v.voting_duration_days != null ? Number(v.voting_duration_days) : null,
              score_visible_for_public: !!v.score_visible_for_public,
              audience_vote_weight: audienceWeight,
              judge_score_weight: judgeWeight,
              judging_criteria: cleanCriteria,
              allow_file_upload: hasFile,
              allow_image_upload: hasImage,
              allow_video_link: hasLink,
              allow_video_upload: hasVideoUpload,
              allow_audio_upload: hasAudio,
              submission_formats: allowedFormats,
              submission_format_config: submissionFormatConfig,
              dynamic_submission_fields: cleanSubmissionFields,
            };
          },
        }}
      />

      <CompetitionControls
        comp={detail}
        initialTab={modalTab}
        onClose={() => setDetail(null)}
        onAction={run}
      />
      <ShareCompetitionAdminModal
        comp={shareComp}
        onClose={() => setShareComp(null)}
      />
      {dialog}
    </div>
  );
}

function CompetitionControls({
  comp, onClose, onAction, initialTab = "participants",
}: {
  comp: any | null;
  onClose: () => void;
  onAction: (label: string, fn: () => Promise<any>, reload: () => void, confirmText?: string) => void;
  initialTab?: "participants" | "gallery" | "workflow" | "judges" | "stage" | "rounds" | "results";
}) {
  const id = comp ? rowId(comp) : "";
  const [activeTab, setActiveTab] = useState<"participants" | "gallery" | "workflow" | "judges" | "stage" | "rounds" | "results">(initialTab);
  const compFmts: string[] = Array.isArray(comp?.submission_formats) ? comp.submission_formats : [];
  const compFields: any[] = Array.isArray(comp?.dynamic_submission_fields) ? comp.dynamic_submission_fields : [];
  const supportsVisualGallery = Boolean(
    comp?.allow_image_upload ||
      comp?.allow_video_upload ||
      comp?.submissions_published ||
      comp?.gallery_published ||
      comp?.public_voting_gallery_enabled ||
      compFmts.includes("IMAGE") ||
      compFmts.includes("VIDEO_UPLOAD") ||
      compFields.some((f: any) => String(f?.type || "").toUpperCase() === "IMAGE")
  );
  const judgeScoringEnabled = comp?.judge_scoring_enabled !== false;

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const { data, loading, reload } = useResource(
    async () => {
      if (!id) return null;
      let judges: any[] = [];
      let judgesError: string | null = null;
      const [overview, progress, judgesRes] = await Promise.all([
        safe(competitionsApi.overview(id), null),
        safe(competitionsApi.judgingProgress(id), null),
        judgesApi.list({ limit: 500 }).then(
          (res) => ({ ok: true as const, rows: toRows(res) }),
          (err: any) => ({ ok: false as const, error: err?.message || "Failed to load judges list." })
        ),
      ]);
      if (judgesRes.ok) {
        judges = judgesRes.rows;
      } else {
        judgesError = judgesRes.error;
      }
      return { overview, progress, judges, judgesError };
    },
    [id]
  );

  // Real-time synchronization for competition overview, progress, and judge assignments
  useRealtimeSubscription(
    id
      ? [`competition:${id}`, "admin:competitions", "admin:judges", "global"]
      : ["admin:competitions", "admin:judges", "global"],
    (evt) => {
      const evtData = evt.data || {};
      const targetCid = String(evtData.competition_id || evt.channel?.replace("competition:", "") || "");
      if (id && targetCid && !evt.channel?.startsWith("admin:") && targetCid !== String(id)) {
        return;
      }
      reload();
    },
    8000
  );

  const [pin, setPin] = useState("");
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [isScoresPublic, setIsScoresPublic] = useState<boolean>(
    Boolean(comp?.score_visible_for_public || comp?.results_published || comp?.result_status === "PUBLISHED")
  );
  const [scoreToggleBusy, setScoreToggleBusy] = useState(false);
  const [judgingBusy, setJudgingBusy] = useState(false);
  const [votingBusy, setVotingBusy] = useState(false);
  const { push } = useToast();

  const curAudiencePct = useMemo(() => {
    const raw = comp?.audience_vote_weight ?? data?.overview?.audience_vote_weight;
    if (raw == null) return 50;
    return raw <= 1.0 ? Math.round(raw * 100) : Math.round(raw);
  }, [comp?.audience_vote_weight, data?.overview?.audience_vote_weight]);

  const [weightInput, setWeightInput] = useState<number>(curAudiencePct);
  const [weightBusy, setWeightBusy] = useState(false);

  useEffect(() => {
    setWeightInput(curAudiencePct);
  }, [curAudiencePct]);

  // Real-time Judging & Voting state detection
  const rawJudgingStatus = (
    data?.progress?.judging_status ||
    data?.overview?.lifecycle?.judging_status ||
    data?.overview?.judging_status ||
    comp?.judging_status
  );
  const isJudgingOpen = rawJudgingStatus ? String(rawJudgingStatus).toUpperCase() === "OPEN" : Boolean(comp?.judge_scoring_enabled ?? true);

  const rawVotingStatus = (
    data?.progress?.voting_status ||
    data?.overview?.lifecycle?.voting_status ||
    data?.overview?.voting_status ||
    comp?.voting_status
  );
  const isVotingOpen = rawVotingStatus ? String(rawVotingStatus).toUpperCase() === "OPEN" : Boolean(comp?.audience_voting_enabled ?? true);

  const handleToggleJudging = async () => {
    setJudgingBusy(true);
    try {
      if (isJudgingOpen) {
        const ok = await confirm(
          "Close Judging Panel",
          "Are you sure you want to CLOSE the judging panel? Judges will no longer be able to enter scores or grade contestants for this competition."
        );
        if (!ok) {
          setJudgingBusy(false);
          return;
        }
        await competitionsApi.closeJudging(id);
        await competitionsApi.closeSession(id);
        push("success", "Judging panel is now CLOSED.");
      } else {
        await competitionsApi.openJudging(id);
        await competitionsApi.openSession(id, pin.trim() || undefined);
        setPin("");
        push("success", "Judging panel is now OPEN and active!");
      }
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to update judging status.");
    } finally {
      setJudgingBusy(false);
    }
  };

  const handleToggleVoting = async () => {
    setVotingBusy(true);
    try {
      if (isVotingOpen) {
        const ok = await confirm(
          "Close Audience Voting",
          "Are you sure you want to CLOSE audience voting? Visitors on the website and app will no longer be able to cast votes for performers."
        );
        if (!ok) {
          setVotingBusy(false);
          return;
        }
        await competitionsApi.closeVoting(id);
        push("success", "Audience voting is now CLOSED.");
      } else {
        await competitionsApi.openVoting(id);
        push("success", "Audience voting is now OPEN and live!");
      }
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to update voting status.");
    } finally {
      setVotingBusy(false);
    }
  };

  const handleSaveWeights = async () => {
    setWeightBusy(true);
    try {
      const pct = Math.max(0, Math.min(100, Number(weightInput) || 0));
      const w_a = Number((pct / 100).toFixed(2));
      const w_j = Number((1.0 - w_a).toFixed(2));
      await competitionsApi.update(id, {
        audience_vote_weight: w_a,
        judge_score_weight: w_j,
      });
      await competitionsApi.recalculate(id);
      push("success", `Vote weights updated: ${pct}% Audience / ${100 - pct}% Judges. Rankings recalculated!`);
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to update vote weights.");
    } finally {
      setWeightBusy(false);
    }
  };

  useEffect(() => {
    if (comp) {
      setIsScoresPublic(Boolean(comp.score_visible_for_public || comp.results_published || comp.result_status === "PUBLISHED"));
    }
  }, [comp]);

  const handleTogglePublicScores = async () => {
    setScoreToggleBusy(true);
    const nextVal = !isScoresPublic;
    try {
      await competitionsApi.togglePublicScores(id, nextVal);
      setIsScoresPublic(nextVal);
      push("success", `Score visibility for public is now ${nextVal ? "ON (Public Leaderboard Unlocked)" : "OFF (Scores Private to Contestants)"}`);
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to update score visibility.");
    } finally {
      setScoreToggleBusy(false);
    }
  };

  const actions = [
    { label: "Lock individual scores", Icon: Lock, fn: () => competitionsApi.lockJudging(id), confirm: "Judges will no longer be able to change scores." },
    { label: "Recalculate rankings", Icon: RefreshCw, fn: () => competitionsApi.recalculate(id) },
    { label: "Start finalization", Icon: Trophy, fn: () => competitionsApi.startFinalization(id) },
    { label: "Approve results", Icon: Trophy, fn: () => competitionsApi.approveResults(id), confirm: "Approved results become eligible for publishing." },
    { label: "Publish results", Icon: Send, fn: () => competitionsApi.publishResults(id), confirm: "Results go live on the public leaderboard." },
    {
      label: "Clear leaderboard, votes & scores",
      Icon: RotateCcw,
      fn: () => competitionsApi.resetData(id, false),
      confirm: "This removes all submissions, judge scores, audience votes, and leaderboard rankings for this competition while keeping participant registrations.",
    },
    {
      label: "Reset all registrations & leaderboard",
      Icon: Trash2,
      fn: () => competitionsApi.resetData(id, true),
      confirm: "DANGER: This permanently clears ALL participant registrations, submissions, judge scores, audience votes, certificates, and leaderboard entries for this competition back to 0.",
    },
  ];

  return (
    <Modal
      open={!!comp}
      onClose={onClose}
      title={comp?.title || comp?.name || "Competition"}
      subtitle={
        activeTab === "stage"
          ? "Live stage sequence, performer on stage, and real-time lineup"
          : activeTab === "rounds"
          ? "Multi-round knockout lifecycle: Prelims, Semi-Finals, and Grand Finale"
          : activeTab === "results"
          ? "Official certified results, category-wise winners podium, and live judges score breakdown"
          : activeTab === "gallery"
          ? "Review uploaded artworks/videos, publish them to public voting gallery, and pick vote-based winners"
          : activeTab === "participants"
          ? "Registered participants, verified payments, and submitted media"
          : activeTab === "judges"
          ? "Assign and manage judges who can score this competition"
          : "Judging session, voting and ranking controls"
      }
      size="3xl"
      wide
    >
      <div className="mb-5 flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
        <button
          onClick={() => setActiveTab("stage")}
          aria-pressed={activeTab === "stage"}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
            activeTab === "stage"
              ? "bg-rose-600 text-white shadow-md shadow-rose-600/30 font-bold"
              : "border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
          }`}
        >
          <Radio className="size-3.5 text-rose-400 animate-pulse" /> Live Stage Performance
        </button>
        <button
          onClick={() => setActiveTab("rounds")}
          aria-pressed={activeTab === "rounds"}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
            activeTab === "rounds"
              ? "bg-amber-600 text-white shadow-md shadow-amber-600/30 font-bold"
              : "border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
          }`}
        >
          <Layers className="size-3.5 text-amber-400" /> Stages &amp; Knockout Rounds
        </button>
        <button
          onClick={() => setActiveTab("results")}
          aria-pressed={activeTab === "results"}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
            activeTab === "results"
              ? "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/30"
              : "border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
          }`}
        >
          <Trophy className="size-3.5 text-amber-400" /> Official Results &amp; Scores
        </button>
        <button
          onClick={() => setActiveTab("participants")}
          aria-pressed={activeTab === "participants"}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
            activeTab === "participants"
              ? "bg-[var(--brand)] text-[var(--on-brand)]"
              : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-white"
          }`}
        >
          <Users className="size-3.5" /> Participants & Submissions
        </button>
        {supportsVisualGallery && (
          <button
            onClick={() => setActiveTab("gallery")}
            aria-pressed={activeTab === "gallery"}
            className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeTab === "gallery"
                ? "bg-pink-600 text-white shadow-md shadow-pink-600/30 font-bold"
                : "border border-pink-500/30 bg-pink-500/10 text-pink-300 hover:bg-pink-500/20"
            }`}
          >
            <Images className="size-3.5 text-pink-400" /> Submissions Gallery
          </button>
        )}
        {judgeScoringEnabled && (
          <>
            <button
              onClick={() => setActiveTab("workflow")}
              aria-pressed={activeTab === "workflow"}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                activeTab === "workflow"
                  ? "bg-[var(--brand)] text-[var(--on-brand)]"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-white"
              }`}
            >
              <Gavel className="size-3.5" /> Judging & Session Controls
            </button>
            <button
              onClick={() => setActiveTab("judges")}
              aria-pressed={activeTab === "judges"}
              className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                activeTab === "judges"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30 font-bold"
                  : "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
              }`}
            >
              <UserCheck className="size-3.5 text-emerald-400" /> Assign Judges
              {Array.isArray(data?.progress?.judge_details) && data.progress.judge_details.length > 0 && (
                <span className="ml-0.5 rounded-full bg-black/30 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                  {data.progress.judge_details.length}
                </span>
              )}
            </button>
          </>
        )}
      </div>

      {activeTab === "stage" ? (
        <CompetitionStagePanel compId={id} compTitle={comp?.title || comp?.name} />
      ) : activeTab === "rounds" ? (
        <CompetitionRoundsPanel compId={id} compTitle={comp?.title || comp?.name} />
      ) : activeTab === "results" ? (
        <CompetitionResultsAdminPanel compId={id} comp={comp} onAction={onAction} />
      ) : activeTab === "gallery" ? (
        <SubmissionGalleryPanel compId={id} comp={comp} onCompetitionUpdated={reload} />
      ) : activeTab === "participants" ? (
        <CompetitionParticipantsPanel compId={id} compTitle={comp?.title || comp?.name} comp={comp} />
      ) : loading ? (
        <Loading rows={4} />
      ) : activeTab === "judges" ? (
        <JudgesPanel
          compId={id}
          judges={data?.judges || []}
          judgesError={data?.judgesError}
          progress={data?.progress}
          reload={reload}
        />
      ) : (
        <div className="flex flex-col gap-6">
          <KeyValues
            items={[
              { k: "Status", v: <StatusBadge value={comp?.status || comp?.state} /> },
              { k: "Published", v: <StatusBadge value={comp?.is_published ? "published" : "draft"} /> },
              { k: "Category", v: comp?.category || "—" },
              { k: "Starts", v: formatDate(comp?.start_date || comp?.starts_at, true) },
              { k: "Participants", v: data?.overview?.participant_count ?? data?.overview?.total_participants ?? "—" },
              { k: "Judging progress", v: data?.progress?.completion_percentage != null ? `${data.progress.completion_percentage}%` : "—" },
            ]}
          />

          {/* ── Public Score Visibility Switch (Client Requirement) ── */}
          <div className="rounded-2xl border border-[var(--border)] bg-gradient-to-r from-[var(--surface-2)] via-[var(--surface)] to-[var(--surface-2)] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                isScoresPublic ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400"
              }`}>
                {isScoresPublic ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-[var(--fg)]">Score visible for public</h4>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider ${
                    isScoresPublic
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                  }`}>
                    {isScoresPublic ? "ON • Public" : "OFF • Private"}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                  {isScoresPublic
                    ? "Full scores and podium rankings are visible to everyone on the public leaderboard."
                    : "Scores are hidden from the public leaderboard. Contestants can only view their own score in their account."}
                </p>
              </div>
            </div>

            <Button
              variant={isScoresPublic ? "secondary" : "primary"}
              size="sm"
              loading={scoreToggleBusy}
              onClick={handleTogglePublicScores}
              className="shrink-0 text-xs font-bold"
            >
              {isScoresPublic ? (
                <>
                  <EyeOff className="size-3.5 mr-1.5" /> Turn OFF (Private)
                </>
              ) : (
                <>
                  <Eye className="size-3.5 mr-1.5" /> Turn ON (Public)
                </>
              )}
            </Button>
          </div>

          {/* ── 1. Dedicated Judging Panel Control ── */}
          <div className="rounded-2xl border border-[var(--border)] bg-gradient-to-r from-[var(--surface-2)] via-[var(--surface)] to-[var(--surface-2)] p-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                  isJudgingOpen ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"
                }`}>
                  <Gavel className="size-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-[var(--fg)]">Judging Panel Status</h4>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider ${
                      isJudgingOpen
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                    }`}>
                      <span className={`size-1.5 rounded-full ${isJudgingOpen ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
                      {isJudgingOpen ? "OPEN & SCORING ACTIVE" : "CLOSED • SCORING FROZEN"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                    {isJudgingOpen
                      ? "Judges can log into their private portal, inspect entries, and submit scores."
                      : "Judging is closed. Scores are frozen and judges cannot alter scores or evaluations."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!isJudgingOpen && (
                  <Input
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Session PIN (optional)"
                    className="w-36 text-xs"
                  />
                )}
                <Button
                  variant={isJudgingOpen ? "danger" : "primary"}
                  size="sm"
                  loading={judgingBusy}
                  onClick={handleToggleJudging}
                  className="font-bold text-xs"
                >
                  {isJudgingOpen ? (
                    <>
                      <Lock className="size-3.5 mr-1.5" /> Close Judging Panel
                    </>
                  ) : (
                    <>
                      <Unlock className="size-3.5 mr-1.5" /> Open Judging Panel
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          {/* ── 2. Dedicated Audience Voting Control ── */}
          <div className="rounded-2xl border border-[var(--border)] bg-gradient-to-r from-[var(--surface-2)] via-[var(--surface)] to-[var(--surface-2)] p-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                  isVotingOpen ? "bg-emerald-500/15 text-emerald-400" : "bg-zinc-500/15 text-zinc-400"
                }`}>
                  {isVotingOpen ? <Unlock className="size-5" /> : <Lock className="size-5" />}
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-[var(--fg)]">Audience Voting Status</h4>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider ${
                      isVotingOpen
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                        : "bg-zinc-500/15 text-zinc-400 border border-zinc-500/30"
                    }`}>
                      <span className={`size-1.5 rounded-full ${isVotingOpen ? "bg-emerald-400 animate-pulse" : "bg-zinc-400"}`} />
                      {isVotingOpen ? "VOTING OPEN" : "VOTING CLOSED"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                    {isVotingOpen
                      ? "Public voting is active. Audience members can vote for performers on the website & mobile app."
                      : "Public voting is closed. Vote totals are locked and cannot receive new votes."}
                  </p>
                </div>
              </div>

              <Button
                variant={isVotingOpen ? "danger" : "primary"}
                size="sm"
                loading={votingBusy}
                onClick={handleToggleVoting}
                className="shrink-0 font-bold text-xs"
              >
                {isVotingOpen ? (
                  <>
                    <Lock className="size-3.5 mr-1.5" /> Close Audience Voting
                  </>
                ) : (
                  <>
                    <Unlock className="size-3.5 mr-1.5" /> Open Audience Voting
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* ── 3. Vote Weight & Scoring Ratio Configuration ── */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[var(--border)] gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-amber-500/15 text-amber-400">
                  <Scale className="size-4" />
                </span>
                <div>
                  <h4 className="text-sm font-bold text-[var(--fg)]">Vote Weight &amp; Scoring Ratio</h4>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Configure the percentage ratio between audience votes and judges marks in final standings.
                  </p>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-lg">
                {weightInput}% Audience / {100 - Number(weightInput || 0)}% Judges
              </span>
            </div>

            <div className="mt-4 flex flex-col sm:flex-row items-end gap-3">
              <div className="w-full sm:w-48">
                <Field label="Audience Vote Weight (%)" hint="0% to 100%">
                  {(p) => (
                    <Input
                      {...p}
                      type="number"
                      min={0}
                      max={100}
                      value={weightInput}
                      onChange={(e) => setWeightInput(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                      placeholder="e.g. 50"
                    />
                  )}
                </Field>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mb-1 flex-1">
                <button
                  type="button"
                  onClick={() => setWeightInput(50)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] hover:border-amber-400 transition-colors"
                >
                  50% / 50%
                </button>
                <button
                  type="button"
                  onClick={() => setWeightInput(30)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] hover:border-amber-400 transition-colors"
                >
                  30% Vote / 70% Judge
                </button>
                <button
                  type="button"
                  onClick={() => setWeightInput(0)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] hover:border-amber-400 transition-colors"
                >
                  100% Judge Only
                </button>
                <button
                  type="button"
                  onClick={() => setWeightInput(100)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] hover:border-amber-400 transition-colors"
                >
                  100% Audience Only
                </button>
              </div>

              <Button
                variant="primary"
                size="sm"
                loading={weightBusy}
                onClick={handleSaveWeights}
                className="mb-1 shrink-0 font-bold text-xs"
              >
                <Sliders className="size-3.5 mr-1.5" /> Save Weights &amp; Recalculate
              </Button>
            </div>
          </div>

          <Panel title="Advanced Lifecycle &amp; Results Controls" className="shadow-none" bodyClassName="p-4">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {actions.map((a) => (
                <Button
                  key={a.label}
                  variant="secondary"
                  size="sm"
                  className="justify-start"
                  onClick={() => onAction(a.label, a.fn, reload, a.confirm)}
                >
                  <a.Icon className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">{a.label}</span>
                </Button>
              ))}
            </div>
          </Panel>

          <JudgesPanel
            compId={id}
            judges={data?.judges || []}
            judgesError={data?.judgesError}
            progress={data?.progress}
            reload={reload}
          />
        </div>
      )}
      {confirmDialog}
    </Modal>
  );
}

function JudgesPanel({
  compId, judges, judgesError, progress, reload,
}: {
  compId: string;
  judges: any[];
  judgesError?: string | null;
  progress: any;
  reload: () => void;
}) {
  const { push } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [directEmail, setDirectEmail] = useState("");

  const details: any[] = progress?.judge_details || progress?.judges || [];
  const assignedMap = new Map<string, any>();
  for (const d of details) {
    if (d?.judge_email) {
      assignedMap.set(String(d.judge_email).trim().toLowerCase(), d);
    }
  }

  const isAssigned = (j: any) => {
    const em = String(j.email || "").trim().toLowerCase();
    if (assignedMap.has(em)) return true;
    if (Array.isArray(j.assigned_competitions)) {
      return j.assigned_competitions.some((c: any) => String(c).trim().toLowerCase() === String(compId).trim().toLowerCase());
    }
    return false;
  };

  const getStat = (j: any) => {
    const em = String(j.email || "").trim().toLowerCase();
    return assignedMap.get(em);
  };

  const filtered = [...(Array.isArray(judges) ? judges : [])].filter((j) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      String(j.full_name || j.name || "").toLowerCase().includes(q) ||
      String(j.email || "").toLowerCase().includes(q) ||
      String(j.designation || j.expertise || "").toLowerCase().includes(q)
    );
  });

  const rows = filtered.sort(
    (a, b) => Number(isAssigned(b)) - Number(isAssigned(a))
  );

  const totalAssigned = Math.max(
    assignedMap.size,
    (Array.isArray(judges) ? judges : []).filter(isAssigned).length
  );

  const toggle = async (email: string, currentlyAssigned: boolean) => {
    const cleanEmail = email.trim().toLowerCase();
    setBusy(cleanEmail);
    try {
      const body = { judge_email: cleanEmail, competition_id: compId };
      if (currentlyAssigned) {
        await judgesApi.unassign(body);
        push("info", `Removed ${cleanEmail} from this competition.`);
      } else {
        await judgesApi.assign(body);
        push("success", `Assigned ${cleanEmail} to this competition & official appointment email sent!`);
      }
      reload();
    } catch (e: any) {
      push("error", e?.message || "Could not update the assignment.");
    } finally {
      setBusy(null);
    }
  };

  const handleDirectAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = directEmail.trim().toLowerCase();
    if (!clean || !clean.includes("@")) {
      push("error", "Please enter a valid judge email address.");
      return;
    }
    setBusy(clean);
    try {
      await judgesApi.assign({ judge_email: clean, competition_id: compId });
      push("success", `Judge ${clean} assigned to competition & official appointment email sent!`);
      setDirectEmail("");
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to assign judge.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel
      title={`Judges on this competition (${totalAssigned} assigned)`}
      subtitle="Assigned judges see this competition and its live stage contestants in their scoring portal."
      className="shadow-none"
      bodyClassName="p-0"
      action={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={reload} title="Refresh judges list">
            <RefreshCw className="size-3.5" aria-hidden /> Refresh
          </Button>
          <Link
            href="/judges"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-[11.5px] font-semibold text-[var(--fg)] hover:border-[var(--brand)] transition-colors"
          >
            Manage Judges
          </Link>
        </div>
      }
    >
      <div className="border-b border-[var(--border)] p-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search judges by name or email…"
            className="h-8.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-3 text-xs outline-none focus:border-[var(--brand)] transition-colors"
          />
        </div>
        <form onSubmit={handleDirectAssign} className="flex gap-1.5 shrink-0">
          <input
            type="email"
            value={directEmail}
            onChange={(e) => setDirectEmail(e.target.value)}
            placeholder="judge@example.com"
            className="h-8.5 w-48 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 text-xs outline-none focus:border-[var(--brand)]"
          />
          <Button size="sm" type="submit" loading={busy === directEmail.trim().toLowerCase()} disabled={!directEmail.trim()}>
            <Plus className="size-3" /> Assign
          </Button>
        </form>
      </div>
      {judgesError ? (
        <div className="flex flex-col items-center gap-2.5 px-4 py-6 text-center">
          <p className="text-[13px] font-medium text-rose-400">
            Could not load judges: {judgesError}
          </p>
          <Button size="sm" variant="secondary" onClick={reload}>
            <RefreshCw className="size-3.5" aria-hidden /> Retry
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2.5 px-4 py-6 text-center">
          <p className="text-[13px] text-[var(--fg-muted)]">
            {search ? "No judges match your search." : "No judges found — create a judge from the Judges page first."}
          </p>
          {!search && (
            <Link
              href="/judges"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--on-brand)] hover:opacity-90"
            >
              <UserPlus className="size-3.5" /> Go to Judges Page
            </Link>
          )}
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border)] max-h-80 overflow-y-auto">
          {rows.map((j) => {
            const assignedStatus = isAssigned(j);
            const stat = getStat(j);
            const cleanEm = String(j.email || "").trim().toLowerCase();
            return (
              <li key={cleanEm || rowId(j)} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13.5px] font-semibold text-white">
                      {j.full_name || j.name || "Unnamed"}
                    </p>
                    {assignedStatus && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10.5px] font-bold text-emerald-400">
                        <CheckCircle2 className="size-3 text-emerald-400" /> Active Judge
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11.5px] text-[var(--fg-muted)]">
                    {cleanEm}
                    {assignedStatus && stat ? ` · ${stat.scored ?? 0} scored · ${stat.pending ?? 0} pending` : ""}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={assignedStatus ? "ghost" : "secondary"}
                  loading={busy === cleanEm}
                  disabled={!!busy && busy !== cleanEm}
                  onClick={() => toggle(cleanEm, assignedStatus)}
                  className={assignedStatus ? "text-rose-400 hover:text-rose-300 hover:bg-rose-500/10" : "bg-emerald-600/80 hover:bg-emerald-500 text-white"}
                >
                  {assignedStatus ? <UserMinus className="size-3.5" aria-hidden /> : <UserPlus className="size-3.5" aria-hidden />}
                  {assignedStatus ? "Remove" : "Assign Judge"}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function getYouTubeEmbedUrlAdmin(url?: string | null): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu\.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? `https://www.youtube.com/embed/${match[2]}` : null;
}

function isAudioMediaUrl(url: string, label = ""): boolean {
  const lu = url.toLowerCase();
  if (lu.includes("youtube.com") || lu.includes("youtu.be")) return false;
  return (
    /\.(mp3|wav|wave|aac|ogg|oga|m4a|flac|opus|amr|awb|wma|aiff|aif|caf|weba|3gp|mka)(\?|$)/i.test(lu) ||
    lu.includes("/audio/") ||
    /(audio|song|track|music|sound|vocal|bgm)/i.test(label)
  );
}

interface StageMediaItem {
  label: string;
  url: string;
  isAudio: boolean;
  isYouTube: boolean;
  isVideo: boolean;
  isImage: boolean;
}

function extractStageMediaList(item: any): StageMediaItem[] {
  if (!item) return [];
  const out: StageMediaItem[] = [];
  const seen = new Set<string>();

  const pushEntry = (label: string, rawUrl: any, forcedAudio?: boolean, forcedYt?: boolean, forcedVideo?: boolean) => {
    if (typeof rawUrl !== "string") return;
    const url = rawUrl.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) return;
    if (seen.has(url)) return;
    seen.add(url);
    const cleanLabel = String(label || "Media Track").trim() || "Media Track";
    const isYouTube = forcedYt ?? Boolean(getYouTubeEmbedUrlAdmin(url));
    const lu = url.toLowerCase();
    const isImage = !isYouTube && (
      ADMIN_IMAGE_EXT_RE.test(lu) ||
      (lu.includes("res.cloudinary.com/") && lu.includes("/image/upload/") && !/\.(mp3|wav|m4a|ogg|opus|mp4|mov|avi|mkv|webm|zip)(\?|$)/i.test(lu))
    );
    const isDirectVideo = !isYouTube && !isImage && (
      forcedVideo === true ||
      /\.(mp4|mov|avi|mkv|webm|m4v|mpeg|mpg|mpe|mpv|m2v|flv|wmv|ts|mts|m2ts|vob|ogv|3gp|3gpp|3g2)(\?|$)/i.test(lu) ||
      (lu.includes("res.cloudinary.com/") && lu.includes("/video/upload/") && !/\.(mp3|wav|wave|aac|ogg|oga|m4a|flac|opus)(\?|$)/i.test(lu))
    );
    const isAudio = forcedAudio ?? (!isYouTube && !isImage && !isDirectVideo && isAudioMediaUrl(url, cleanLabel));
    out.push({ label: cleanLabel, url, isAudio, isYouTube, isVideo: isDirectVideo, isImage });
  };

  if (Array.isArray(item.media_files)) {
    item.media_files.forEach((mf: any) =>
      pushEntry(mf?.label || "Audition Track", mf?.url, mf?.is_audio, mf?.is_youtube, mf?.is_video)
    );
  }

  const fileMaps = [item.files, item.submission?.files];
  for (const files of fileMaps) {
    if (files && typeof files === "object" && !Array.isArray(files)) {
      Object.entries(files).forEach(([k, v]) => pushEntry(k, v));
    }
  }

  pushEntry("Audition Audio Track", item.audio_url ?? item.submission?.audio_url);
  pushEntry("Video Submission", item.video_url ?? item.submission?.video_url);
  pushEntry("Artwork / Photo", item.artwork_url ?? item.primary_image_url ?? item.submission?.artwork_url);
  pushEntry("Submission Media", item.submission_url ?? item.submission?.submission_url);

  return out;
}

function isParticipantInLineup(p: any, attendanceStarted: boolean): boolean {
  const isFree = p?.payment_method === "FREE" || Number(p?.fee) === 0 || p?.payment_status === "NOT_REQUIRED";
  const isPaid = p?.payment_status === "PAID" || p?.cash_status === "COLLECTED" || p?.cash_status === "PAID";
  const isConfirmed = p?.status === "CONFIRMED" || isPaid || isFree;
  if (!isConfirmed) return false;
  if (!attendanceStarted) return true;
  return Boolean(
    p?.is_present ||
      p?.attendance_status === "PRESENT" ||
      p?.is_on_stage ||
      p?.stage_status === "ON_STAGE" ||
      p?.stage_status === "COMPLETED"
  );
}

function InlineMediaPlayer({ item, compact = false }: { item: any; compact?: boolean }) {
  const [expandedYt, setExpandedYt] = useState<string | null>(null);
  const mediaList = extractStageMediaList(item);

  if (mediaList.length === 0) {
    return compact ? (
      <span className="text-[11px] text-[var(--fg-subtle)] whitespace-nowrap">Live / No track</span>
    ) : null;
  }

  return (
    <div className={cn("flex flex-col gap-1.5", compact ? "min-w-[195px] max-w-[235px]" : "w-full")}>
      {mediaList.map((m) => {
        if (m.isAudio) {
          return (
            <div
              key={m.url}
              className={cn(
                "rounded-lg border border-emerald-500/30 bg-emerald-500/10",
                compact
                  ? "p-1.5 flex flex-col gap-1"
                  : "px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              )}
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-emerald-300 truncate">
                  <Music className="size-3 shrink-0 text-emerald-400" />
                  <span className="truncate">{m.label}</span>
                </span>
                <span className="text-[10px] text-emerald-400/60 font-mono">Audio Player</span>
              </div>
              <audio
                controls
                playsInline
                preload={compact ? "none" : "metadata"}
                src={m.url}
                className={cn("h-7 max-w-full", compact ? "w-full" : "w-full sm:w-72")}
              />
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] font-mono text-emerald-300/80 hover:text-emerald-200 underline w-fit"
              >
                Open / Download Audio
              </a>
            </div>
          );
        }

        if (m.isImage) {
          return (
            <div key={m.url} className="flex flex-col gap-1.5">
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "group relative block overflow-hidden rounded-lg border border-pink-500/35 bg-black/40",
                  compact ? "h-24 w-36" : "max-w-xs aspect-[4/3]"
                )}
                title={`View ${m.label}`}
              >
                <img
                  src={m.url}
                  alt={m.label}
                  referrerPolicy="no-referrer"
                  className="size-full object-cover transition-transform group-hover:scale-105"
                />
                <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1.5 py-0.5 text-[9.5px] font-bold text-pink-200">
                  Artwork
                </span>
              </a>
            </div>
          );
        }

        if (m.isVideo) {
          const playableUrl = getPlayableCloudinaryVideoUrl(m.url);
          return (
            <div key={m.url} className="flex flex-col gap-1">
              {compact ? (
                <button
                  type="button"
                  onClick={() => setExpandedYt(expandedYt === m.url ? null : m.url)}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 transition-colors w-fit"
                >
                  <Film className="size-3 text-rose-400" />
                  <span>{expandedYt === m.url ? "Hide Video" : `Play ${m.label}`}</span>
                </button>
              ) : null}
              {(!compact || expandedYt === m.url) && (
                <div className="aspect-video w-full max-w-sm overflow-hidden rounded-lg border border-[var(--border)] bg-black">
                  <video controls playsInline preload="metadata" src={playableUrl} className="size-full object-contain" />
                </div>
              )}
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] font-mono text-rose-300/80 hover:text-rose-200 underline w-fit"
              >
                Open / Download Video
              </a>
            </div>
          );
        }

        const embedUrl = m.isYouTube ? getYouTubeEmbedUrlAdmin(m.url) : null;
        return (
          <div key={m.url} className="flex flex-col gap-1">
            <div className="flex items-center gap-1.5">
              {embedUrl ? (
                <button
                  type="button"
                  onClick={() => setExpandedYt(expandedYt === m.url ? null : m.url)}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25 transition-colors"
                >
                  <Video className="size-3 text-rose-400" />
                  <span>{expandedYt === m.url ? "Hide Video" : `Watch ${m.label}`}</span>
                </button>
              ) : (
                <a
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-3)] px-2 py-1 text-[10.5px] font-mono text-[var(--fg-muted)] hover:text-white"
                >
                  <ExternalLink className="size-3 shrink-0" />
                  <span className="truncate">{m.label}</span>
                </a>
              )}
            </div>
            {embedUrl && expandedYt === m.url && (
              <div className="aspect-video w-full max-w-sm overflow-hidden rounded-lg border border-[var(--border)] bg-black">
                <iframe src={embedUrl} className="h-full w-full" allowFullScreen title={m.label} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const ADMIN_AUDIO_EXT_RE = /\.(mp3|wav|wave|m4a|m4b|m4r|aac|ogg|oga|opus|flac|wma|amr|awb|webm|weba|mka|3gp|3gpp|3g2|caf|aiff|aif|mpga|mp2|mid|midi|mp4|mpeg|mpg|mpe|mpv|m2v|mov|avi|mkv|wmv|flv|m4v|ts|mts|m2ts|vob|ogv)$/i;

function ParticipantMusicDropzone({
  compId,
  participant,
  compact = false,
  onUploaded,
}: {
  compId: string;
  participant: any;
  compact?: boolean;
  onUploaded: (res: any) => void;
}) {
  const { push } = useToast();
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const regId = participant?._id || participant?.registration_id;
  const hasExistingAudio = extractStageMediaList(participant).some((m) => m.isAudio);
  const pName = participant?.user_name || participant?.user_email || "Participant";

  const handleUploadFile = async (file: File | null | undefined) => {
    if (!file || !compId || !regId) return;
    const baseMime = (file.type || "").split(";")[0].trim().toLowerCase();
    const isLikelyAudio =
      baseMime.startsWith("audio/") ||
      baseMime.startsWith("video/") ||
      baseMime === "application/ogg" ||
      ADMIN_AUDIO_EXT_RE.test(file.name);
    if (!isLikelyAudio) {
      push("error", "Please drop an audio or video file (MP3, WAV, M4A, OGG, OPUS, MPEG, MP4, MOV, etc.). It will auto-convert to MP3.");
      return;
    }
    setUploading(true);
    try {
      const res = await competitionsApi.uploadParticipantMusic(compId, String(regId), file);
      push(
        "success",
        hasExistingAudio
          ? `Replaced music for ${pName} cleanly.`
          : `Uploaded music for ${pName} cleanly.`
      );
      onUploaded(res);
    } catch (err: any) {
      push("error", err?.message || "Failed to upload participant music.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!uploading) setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        if (uploading) return;
        const dropped = e.dataTransfer?.files?.[0];
        handleUploadFile(dropped);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!uploading) inputRef.current?.click();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !uploading) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      title="Drag & drop any music or WhatsApp audio file here, or click to select"
      className={cn(
        "cursor-pointer select-none rounded-lg border border-dashed transition-all text-center",
        compact ? "px-2 py-1.5" : "px-3.5 py-3",
        dragging
          ? "border-emerald-400 bg-emerald-500/20 text-emerald-100 scale-[1.01] shadow-sm shadow-emerald-500/20"
          : hasExistingAudio
          ? "border-amber-500/35 bg-amber-500/5 text-amber-200/90 hover:border-amber-400 hover:bg-amber-500/15"
          : "border-sky-500/40 bg-sky-500/10 text-sky-200 hover:border-sky-400 hover:bg-sky-500/20",
        uploading && "pointer-events-none opacity-75"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        disabled={uploading}
        onChange={(e) => handleUploadFile(e.target.files?.[0])}
      />
      <div className="flex items-center justify-center gap-1.5">
        {uploading ? (
          <>
            <Loader2 className="size-3 animate-spin text-emerald-300 shrink-0" />
            <span className="text-[10.5px] font-bold truncate">Uploading &amp; Converting…</span>
          </>
        ) : (
          <>
            <Upload className="size-3 shrink-0" />
            <span className="text-[10.5px] font-bold truncate">
              {dragging
                ? "Drop Music File Here"
                : hasExistingAudio
                ? compact
                  ? "Drop / Replace Music"
                  : "Drag & Drop New Music or Click to Replace"
                : compact
                ? "Drop / Upload Music"
                : "Drag & Drop Participant Music or Click to Upload"}
            </span>
          </>
        )}
      </div>
      {!compact && (
        <p className="mt-1 text-[10px] text-[var(--fg-muted)]">
          Supports MP3, WAV, M4A, WhatsApp audio &amp; video files (MPEG, MP4, MOV — auto-converts to MP3 for Stage/Judges)
        </p>
      )}
    </div>
  );
}

function ParticipantPhotoDropzone({
  compId,
  participant,
  compact = false,
  onUploaded,
}: {
  compId: string;
  participant: any;
  compact?: boolean;
  onUploaded: (res: any) => void;
}) {
  const { push } = useToast();
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const regId = participant?._id || participant?.registration_id;
  const hasExistingPhoto = extractStageMediaList(participant).some((m) => m.isImage);
  const pName = participant?.user_name || participant?.user_email || "Participant";

  const handleUploadFile = async (file: File | null | undefined) => {
    if (!file || !compId || !regId) return;
    const baseMime = (file.type || "").split(";")[0].trim().toLowerCase();
    const isLikelyPhoto =
      baseMime.startsWith("image/") ||
      ADMIN_IMAGE_EXT_RE.test(file.name) ||
      baseMime === "application/pdf" ||
      baseMime === "application/postscript" ||
      baseMime === "application/illustrator" ||
      baseMime === "application/photoshop" ||
      baseMime === "application/x-photoshop" ||
      baseMime === "application/octet-stream" ||
      baseMime === "binary/octet-stream" ||
      baseMime === "";
    if (!isLikelyPhoto) {
      push(
        "error",
        "Unsupported file. Please drop any photo/art file (JPG, PNG, WEBP, HEIC, HEIF, DNG, RAW, SVG, AI, EPS, PDF, FIG, PSD, PSB, XCF, KRA, AFPHOTO, AFDESIGN, TIFF, BMP, ICO, ICNS, TGA, EXR, HDR, JXL, WBMP)."
      );
      return;
    }
    setUploading(true);
    try {
      const res = await competitionsApi.uploadParticipantPhoto(compId, String(regId), file);
      push(
        "success",
        hasExistingPhoto
          ? `Replaced artwork/photo for ${pName} cleanly.`
          : `Uploaded artwork/photo for ${pName} cleanly.`
      );
      onUploaded(res);
    } catch (err: any) {
      push("error", err?.message || "Failed to upload participant artwork/photo.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!uploading) setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        if (uploading) return;
        const dropped = e.dataTransfer?.files?.[0];
        handleUploadFile(dropped);
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!uploading) inputRef.current?.click();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !uploading) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      title="Drag & drop any photo, WhatsApp download, iPhone/Samsung HEIC, camera RAW, or design/art file here, or click to select"
      className={cn(
        "cursor-pointer select-none rounded-lg border border-dashed transition-all text-center",
        compact ? "px-2 py-1.5" : "px-3.5 py-3",
        dragging
          ? "border-pink-400 bg-pink-500/20 text-pink-100 scale-[1.01] shadow-sm shadow-pink-500/20"
          : hasExistingPhoto
          ? "border-amber-500/35 bg-amber-500/5 text-amber-200/90 hover:border-amber-400 hover:bg-amber-500/15"
          : "border-pink-500/40 bg-pink-500/10 text-pink-200 hover:border-pink-400 hover:bg-pink-500/20",
        uploading && "pointer-events-none opacity-75"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={ALL_IMAGE_ACCEPT}
        className="hidden"
        disabled={uploading}
        onChange={(e) => handleUploadFile(e.target.files?.[0])}
      />
      <div className="flex items-center justify-center gap-1.5">
        {uploading ? (
          <>
            <Loader2 className="size-3 animate-spin text-pink-300 shrink-0" />
            <span className="text-[10.5px] font-bold truncate">Uploading Artwork…</span>
          </>
        ) : (
          <>
            <Upload className="size-3 shrink-0" />
            <span className="text-[10.5px] font-bold truncate">
              {dragging
                ? "Drop Photo / Art File Here"
                : hasExistingPhoto
                ? compact
                  ? "Drop / Replace Photo"
                  : "Drag & Drop New Photo / Art or Click to Replace"
                : compact
                ? "Drop / Upload Photo"
                : "Drag & Drop Participant Photo / Art or Click to Upload"}
            </span>
          </>
        )}
      </div>
      {!compact && (
        <p className="mt-1 text-[10px] text-[var(--fg-muted)]">
          Supports all phone, WhatsApp, RAW &amp; art files (JPG, PNG, WEBP, AVIF, GIF, HEIC, HEIF, DNG, CR2/CR3/NEF/ARW, SVG, AI, EPS, PDF, FIG, PSD, PSB, XCF, KRA, AFPHOTO, AFDESIGN, TIFF, BMP, ICO, ICNS, TGA, EXR, HDR, JXL, WBMP)
        </p>
      )}
    </div>
  );
}

function CompetitionStagePanel({ compId, compTitle }: { compId: string; compTitle?: string }) {
  const { push } = useToast();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<"ALL" | "PRESENT" | "WAITING" | "COMPLETED">("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const { data, loading, reload } = useResource(
    () => (!compId ? Promise.resolve(null) : competitionsApi.stageDashboard(compId)),
    [compId]
  );

  // Real-time synchronization for live stage performers
  useRealtimeSubscription(
    compId ? [`competition:${compId}`, "admin:competitions", "global"] : ["admin:competitions", "global"],
    (evt) => {
      const data = evt.data || {};
      const targetCid = String(data.competition_id || evt.channel?.replace("competition:", "") || "");
      if (compId && targetCid && targetCid !== String(compId)) {
        return;
      }
      reload();
    },
    6000
  );

  const currentPerformer = data?.current_performer;
  const stageStatus = data?.stage_status || (currentPerformer ? "LIVE" : "IDLE");
  const rawParticipants = Array.isArray(data?.participants) ? data.participants : [];
  
  // Under Live Stage Performance, the lineup MUST ONLY contain contestants who are confirmed PRESENT at venue (or on stage, or completed)!
  // Unchecked/absent contestants belong strictly in "Participants & Submissions" and NEVER appear in the stage queue!
  const participants = useMemo(() => {
    return rawParticipants.filter((p: any) =>
      Boolean(p.is_present || p.attendance_status === "PRESENT" || p.is_current_performer || p.stage_status === "ON_STAGE" || p.stage_status === "COMPLETED")
    );
  }, [rawParticipants]);

  const completedCount = useMemo(() => {
    return participants.filter((p: any) => p.stage_status === "COMPLETED").length;
  }, [participants]);

  const inQueueCount = useMemo(() => {
    return participants.filter((p: any) => p.stage_status !== "COMPLETED" && p.stage_status !== "ON_STAGE" && !p.is_current_performer).length;
  }, [participants]);

  const totalCount = participants.length;
  const remainingCount = inQueueCount;

  const displayedParticipants = useMemo(() => {
    switch (filterTab) {
      case "PRESENT":
        return participants.filter((p: any) => p.stage_status !== "COMPLETED" && p.stage_status !== "ON_STAGE" && !p.is_current_performer);
      case "COMPLETED":
        return participants.filter((p: any) => p.stage_status === "COMPLETED");
      case "ALL":
      default:
        return participants;
    }
  }, [filterTab, participants]);

  const stageSuggestions = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return [];
    return displayedParticipants
      .filter((p: any) => {
        const name = (p.user_name || p.full_name || "").toLowerCase();
        const ref = (p.registration_reference || "").toLowerCase();
        const email = (p.user_email || "").toLowerCase();
        const cat = ((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "").toLowerCase();
        return name.includes(s) || ref.includes(s) || email.includes(s) || cat.includes(s);
      })
      .slice(0, 6);
  }, [displayedParticipants, search]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(data?.categories)) {
      data.categories.forEach((c: any) => {
        const name = typeof c === "string" ? c : c?.name;
        if (name && typeof name === "string" && name.trim()) set.add(name.trim());
      });
    }
    participants.forEach((p: any) => {
      const cat = ((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "").trim();
      if (cat) set.add(cat);
    });
    return Array.from(set);
  }, [data?.categories, participants]);

  const filteredLineup = useMemo(() => {
    let list = displayedParticipants;
    if (selectedCategory !== "ALL") {
      const target = selectedCategory.trim().toLowerCase();
      list = list.filter((p: any) => {
        const cat = ((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "General").trim().toLowerCase();
        return cat === target;
      });
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((p: any) => {
        const name = (p.user_name || p.full_name || "").toLowerCase();
        const email = (p.user_email || "").toLowerCase();
        const ref = (p.registration_reference || "").toLowerCase();
        const cat = ((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "").toLowerCase();
        return name.includes(q) || email.includes(q) || ref.includes(q) || cat.includes(q);
      });
    }
    return list;
  }, [displayedParticipants, selectedCategory, search]);

  const handleSetPerformer = async (identifier: string, name: string) => {
    setActionLoading(`set-${identifier}`);
    try {
      await competitionsApi.setStagePerformer(compId, identifier);
      push("success", `${name} is now LIVE ON STAGE! Judge panel and public page updated.`);
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to set stage performer.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleNextPerformer = async () => {
    setActionLoading("next");
    try {
      if (selectedCategory !== "ALL") {
        const nextInCategory = filteredLineup.find(
          (p: any) => p.stage_status !== "COMPLETED" && p.stage_status !== "ON_STAGE" && !p.is_current_performer
        );
        if (nextInCategory) {
          const rId = nextInCategory.registration_id || nextInCategory.user_email;
          await competitionsApi.setStagePerformer(compId, rId);
          push("success", `${nextInCategory.user_name || "Next participant"} called to stage!`);
          reload();
          return;
        }
      }
      const res = await competitionsApi.nextStagePerformer(compId);
      const nextName = res?.current_performer?.user_name || "Next participant";
      push("success", `${nextName} called to stage!`);
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to transition to next performer.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleEndPerformance = async () => {
    setActionLoading("end");
    try {
      await competitionsApi.endStagePerformance(compId);
      push("success", "Performance marked completed. Stage is now idle.");
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to end stage performance.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleClearStage = async () => {
    setActionLoading("clear");
    try {
      await competitionsApi.clearStage(compId);
      push("success", "Stage cleared.");
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to clear stage.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetStageSection = async () => {
    const ok = await confirm(
      "Reset Live Stage, Attendance & Scores?",
      "This clears the current performer, venue attendance lineup, stage history, judge scores, and round rankings back to 0 while keeping registered participants.",
      true
    );
    if (!ok) return;
    setActionLoading("reset-stage");
    try {
      await competitionsApi.resetData(compId, false);
      push("success", "Live stage, attendance, rounds, and scores reset.");
      reload();
    } catch (e: any) {
      push("error", e?.message || "Failed to reset live stage.");
    } finally {
      setActionLoading(null);
    }
  };

  if (loading && !data) {
    return <Loading rows={5} />;
  }

  const lineupColumns: Column<any>[] = [
  {
    key: "stage_order",
    header: "#",
    width: "56px",
    render: (r: any) => (
      <span className="font-mono font-bold text-xs text-[var(--brand)]">
        #{r.stage_order || 1}
      </span>
    ),
  },
  {
    key: "participant",
    header: "Competitor & Profile",
    width: "215px",
    render: (r: any) => {
      const isVerified = Boolean(r.is_verified || r.verified_badge || r.verified_tick);
      const isPresent = Boolean(r.is_present || r.attendance_status === "PRESENT");
      return (
        <div className="flex items-center gap-2.5 min-w-[175px]">
          <UserAvatar user={r} className="size-8" rounded="rounded-lg" verified={isVerified} />
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="font-semibold text-xs text-white truncate">
                {r.user_name || "Competitor"}
              </span>
              {isVerified && <VerifiedBadge size="xs" />}
              {!isPresent && (
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                  Waiting Check-In
                </span>
              )}
            </div>
            <span className="block font-mono text-[10.5px] text-[var(--fg-subtle)] truncate">
              {r.user_email}
            </span>
          </div>
        </div>
      );
    },
  },
  {
    key: "category",
    header: "Category",
    width: "115px",
    render: (r: any) => (
      <span className="inline-flex items-center rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[10.5px] font-bold text-violet-300 whitespace-nowrap">
        {((typeof r.category === "string" ? r.category : r.category?.name || r.division) || "General")}
      </span>
    ),
  },
  {
    key: "registration_reference",
    header: "Reg Ref",
    width: "120px",
    render: (r: any) => (
      <span className="font-mono text-[11px] text-emerald-400 font-bold whitespace-nowrap">
        {r.registration_reference || "—"}
      </span>
    ),
  },
  {
    key: "media",
    header: "Audio / Track",
    width: "225px",
    render: (r: any) => <InlineMediaPlayer item={r} compact />,
  },
  {
    key: "stage_status",
    header: "Stage Status",
    width: "135px",
    render: (r: any) => {
      if (r.is_current_performer || r.stage_status === "ON_STAGE") {
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-500/20 px-2.5 py-1 text-[11px] font-extrabold text-rose-300 shadow-sm animate-pulse whitespace-nowrap">
            <Radio className="size-3 text-rose-400 animate-ping" />
            ON STAGE NOW
          </span>
        );
      }
      if (r.stage_status === "COMPLETED") {
        return (
          <div className="flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
              <CheckCircle2 className="size-3 text-emerald-400" /> Completed
            </span>
            {r.is_scored && (
              <span className="text-[10px] text-[var(--fg-subtle)] font-mono">
                Avg: {r.average_score} ({r.judge_score_count} judge{r.judge_score_count === 1 ? "" : "s"})
              </span>
            )}
          </div>
        );
      }
      const isPresent = Boolean(r.is_present || r.attendance_status === "PRESENT");
      if (isPresent) {
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-300 whitespace-nowrap">
            <CheckCircle2 className="size-2.5" /> Present
          </span>
        );
      }
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[10.5px] font-medium text-amber-300/80 whitespace-nowrap">
          <Clock className="size-2.5" /> Waiting Check-In
        </span>
      );
    },
  },
  {
    key: "actions",
    header: "Stage Action",
    width: "160px",
    render: (r: any) => {
      const isOnStage = Boolean(r.is_current_performer || r.stage_status === "ON_STAGE");
      const rId = r.registration_id || r.user_email;

      if (isOnStage) {
        return (
          <Button
            size="sm"
            variant="secondary"
            onClick={handleEndPerformance}
            loading={actionLoading === "end"}
            className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10 text-[11px] font-bold"
          >
            <Square className="size-3 mr-1" /> End Now
          </Button>
        );
      }

      return (
        <Button
          size="sm"
          variant="primary"
          disabled={actionLoading === `set-${rId}`}
          onClick={() => handleSetPerformer(rId, r.user_name || "Competitor")}
          className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] whitespace-nowrap"
        >
          {actionLoading === `set-${rId}` ? (
            <Loader2 className="size-3 animate-spin mr-1" />
          ) : (
            <Mic className="size-3 mr-1" />
          )}
          Send to Stage
        </Button>
      );
    },
  },
  ];

  const lineupCell = (key: string, r: any) => {
    const col = lineupColumns.find((c) => c.key === key);
    return col?.render ? col.render(r) : null;
  };

  return (
    <div className="flex flex-col gap-3">
      {/* ── Top Live Stage Status & Action Bar ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-gradient-to-r from-[var(--surface-2)] via-[var(--surface)] to-[var(--surface-2)] p-3 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className={cn(
            "relative grid size-9 shrink-0 place-items-center rounded-xl border shadow-inner",
            currentPerformer
              ? "border-rose-500/50 bg-rose-500/20 text-rose-400"
              : "border-[var(--border)] bg-[var(--surface-3)] text-[var(--fg-muted)]"
          )}>
            <Radio className={cn("size-5", currentPerformer && "animate-pulse")} />
            {currentPerformer && (
              <span className="absolute -top-1 -right-1 size-3 rounded-full bg-rose-500 animate-ping" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={cn(
                "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                currentPerformer
                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                  : "bg-[var(--surface-3)] text-[var(--fg-muted)] border border-[var(--border)]"
              )}>
                {currentPerformer ? "STAGE LIVE" : "STAGE IDLE"}
              </span>
              <span className="text-xs text-[var(--fg-subtle)] font-mono">
                {compTitle || "Competition Stage"}
              </span>
            </div>
            <p className="mt-1 text-sm font-bold text-white">
              {currentPerformer
                ? `Active Performer: ${currentPerformer.user_name || currentPerformer.user_email}`
                : "No contestant currently on stage"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="primary"
            onClick={handleNextPerformer}
            disabled={!!actionLoading || remainingCount === 0}
            className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/30"
          >
            {actionLoading === "next" ? (
              <Loader2 className="size-3.5 animate-spin mr-1.5" />
            ) : (
              <SkipForward className="size-3.5 mr-1.5" />
            )}
            Call Next Performer
          </Button>

          {currentPerformer && (
            <Button
              size="sm"
              variant="secondary"
              onClick={handleEndPerformance}
              disabled={!!actionLoading}
              className="border-amber-500/40 text-amber-300 hover:bg-amber-500/10 text-xs font-semibold"
            >
              {actionLoading === "end" ? (
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
              ) : (
                <Square className="size-3.5 mr-1.5" />
              )}
              End Performance
            </Button>
          )}

          <Button
            size="sm"
            variant="danger"
            onClick={handleResetStageSection}
            loading={actionLoading === "reset-stage"}
            disabled={!!actionLoading}
            className="text-xs font-bold"
            title="Reset live stage lineup, attendance, rounds & scores"
          >
            <RotateCcw className="size-3.5 mr-1" /> Reset Stage
          </Button>

          <Button
            size="sm"
            variant="ghost"
            onClick={() => reload()}
            title="Refresh Live Stage"
            disabled={!!actionLoading}
          >
            <RefreshCw className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* ── Metrics Cards ── */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-sky-500/25 bg-gradient-to-br from-sky-500/10 via-[var(--surface-2)] to-[var(--surface)] p-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">Total Contestants</span>
            <Users className="size-3 text-sky-400" />
          </div>
          <div className="mt-1 text-xl font-black text-white tabular-nums">{formatNumber(totalCount)}</div>
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-rose-500/25 bg-gradient-to-br from-rose-500/10 via-[var(--surface-2)] to-[var(--surface)] p-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300">Stage Status</span>
            <Radio className="size-3 text-rose-400 animate-pulse" />
          </div>
          <div className="mt-1 text-lg font-black text-rose-400 tracking-wide uppercase">{stageStatus}</div>
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-[var(--surface-2)] to-[var(--surface)] p-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">Completed</span>
            <CheckCircle2 className="size-3 text-emerald-400" />
          </div>
          <div className="mt-1 text-xl font-black text-white tabular-nums">{formatNumber(completedCount)}</div>
        </div>

        <div className="relative flex flex-col justify-between overflow-hidden rounded-xl border border-amber-500/25 bg-gradient-to-br from-amber-500/10 via-[var(--surface-2)] to-[var(--surface)] p-2.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Remaining Queue</span>
            <Clock className="size-3 text-amber-400" />
          </div>
          <div className="mt-1 text-xl font-black text-white tabular-nums">{formatNumber(remainingCount)}</div>
        </div>
      </div>

      {/* ── Active Performer Hero Card (Compact + Front & Center Audio Player) ── */}
      {currentPerformer ? (
        <div className="relative overflow-hidden rounded-xl border-2 border-rose-500/40 bg-gradient-to-br from-rose-500/15 via-[var(--surface-2)] to-[var(--surface)] p-3 shadow-lg">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <UserAvatar user={currentPerformer} className="size-11" rounded="rounded-xl" />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-rose-500 text-white font-extrabold text-[9px] px-2 py-0.5 uppercase tracking-wider animate-pulse flex items-center gap-1">
                    <span className="size-1.5 rounded-full bg-white" /> NOW ON STAGE
                  </span>
                  {(currentPerformer.category || currentPerformer.division) && (
                    <span className="rounded-full border border-violet-500/40 bg-violet-500/20 px-2 py-0.5 text-[9.5px] font-bold text-violet-200">
                      {typeof currentPerformer.category === "string" ? currentPerformer.category : currentPerformer.category?.name || currentPerformer.division || "General"}
                    </span>
                  )}
                  {currentPerformer.registration_reference && (
                    <span className="text-[10px] font-mono text-[var(--brand)] font-bold">
                      {currentPerformer.registration_reference}
                    </span>
                  )}
                </div>

                <h3 className="mt-0.5 text-sm font-bold text-white flex items-center gap-1.5 truncate">
                  <span className="truncate">{currentPerformer.user_name || "Performer"}</span>
                  {(currentPerformer.is_verified || currentPerformer.verified_badge) && (
                    <VerifiedBadge size="sm" />
                  )}
                </h3>

                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] font-mono text-[var(--fg-subtle)]">
                  {currentPerformer.user_email && <span className="truncate">{currentPerformer.user_email}</span>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleEndPerformance}
                loading={actionLoading === "end"}
                className="border-rose-500/40 text-rose-300 hover:bg-rose-500/10 font-bold text-[11px]"
              >
                <Square className="size-3 mr-1" /> End
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleNextPerformer}
                loading={actionLoading === "next"}
                className="bg-rose-600 hover:bg-rose-500 text-white font-bold text-[11px]"
              >
                <SkipForward className="size-3 mr-1" /> Next →
              </Button>
            </div>
          </div>

          {extractStageMediaList(currentPerformer).length > 0 && (
            <div className="mt-2.5 pt-2.5 border-t border-rose-500/20">
              <InlineMediaPlayer item={currentPerformer} />
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)]/40 p-3.5 text-center">
          <div className="flex items-center justify-center gap-2">
            <Mic className="size-4 text-[var(--fg-muted)] opacity-70" />
            <p className="text-xs font-semibold text-white">Stage is Currently Idle</p>
          </div>
          <p className="text-[10.5px] text-[var(--fg-muted)] mt-0.5 max-w-md mx-auto">
            Click <strong>"Call Next Performer"</strong> above or click <strong>"Send to Stage"</strong> below. Submitted tracks can be played directly from the lineup rows below.
          </p>
        </div>
      )}

      {/* ── Serial Performance Lineup Section ── */}
      <div className="flex flex-col gap-3">
        {/* Category Division Filter Bar (Image 2 style: placed prominently at top) */}
        {availableCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/80 p-2.5 shadow-sm backdrop-blur-sm">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] mr-1 shrink-0 flex items-center gap-1">
              <Layers className="size-3 text-violet-400" /> CATEGORY DIVISION:
            </span>
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={cn(
                "cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all flex items-center gap-1.5",
                selectedCategory === "ALL"
                  ? "bg-violet-600 text-white shadow-sm font-black ring-1 ring-violet-400"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-white"
              )}
            >
              All Categories ({displayedParticipants.length})
            </button>
            {availableCategories.map((cat) => {
              const count = displayedParticipants.filter((p: any) => {
                const pCat = ((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "General").trim().toLowerCase();
                return pCat === cat.trim().toLowerCase();
              }).length;
              const isCatActive = selectedCategory.trim().toLowerCase() === cat.trim().toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all flex items-center gap-1.5",
                    isCatActive
                      ? "bg-violet-600 text-white shadow-sm font-black ring-1 ring-violet-400"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-white"
                  )}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h3 className="text-xs font-bold text-white flex items-center gap-2">
              <Users className="size-3.5 text-[var(--brand)]" />
              Serial Performance Lineup ({filteredLineup.length} of {displayedParticipants.length})
            </h3>
            <p className="text-[10px] text-[var(--fg-muted)] mt-0.5">
              Play contestant audio tracks directly here or send next performer on stage.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShowSuggestions(true);
                }}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                placeholder="Search contestant, ref..."
                className="h-8.5 w-44 sm:w-60 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-7 text-xs outline-none focus:border-[var(--brand)] transition-colors text-white placeholder:text-[var(--fg-subtle)]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setShowSuggestions(false);
                  }}
                  className="cursor-pointer absolute right-2 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)] hover:text-white"
                  title="Clear search"
                >
                  <X className="size-3" />
                </button>
              )}

              {/* Suggestions Dropdown */}
              {showSuggestions && stageSuggestions.length > 0 && (
                <div
                  className="absolute left-0 top-full z-50 mt-1.5 w-72 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-2xl backdrop-blur-xl"
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] flex items-center justify-between border-b border-[var(--border)]/40 pb-1.5">
                    <span>Matching Contestants</span>
                    <span className="text-[var(--brand)]">{stageSuggestions.length} found</span>
                  </div>
                  <div className="flex flex-col gap-1 mt-1 max-h-56 overflow-y-auto">
                    {stageSuggestions.map((p: any) => (
                      <div
                        key={p.registration_id || p.user_email}
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setSearch(p.user_name || p.registration_reference || p.user_email);
                          setShowSuggestions(false);
                        }}
                        className="cursor-pointer flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-[var(--surface-2)] transition-colors group"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-xs text-white truncate group-hover:text-[var(--brand)]">
                            {p.user_name || "Contestant"}
                          </p>
                          <p className="font-mono text-[10px] text-[var(--fg-muted)] truncate">
                            {p.registration_reference} • {p.user_email}
                          </p>
                        </div>
                        <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[9.5px] font-bold text-violet-300 shrink-0">
                          {((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "General")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-0.5 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setFilterTab("ALL")}
                className={cn(
                  "cursor-pointer rounded-md px-2 py-0.5 transition-colors",
                  filterTab === "ALL"
                    ? "bg-[var(--brand)] text-[var(--on-brand)] font-bold shadow-sm"
                    : "text-[var(--fg-muted)] hover:text-white"
                )}
              >
                All Present ({participants.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("PRESENT")}
                className={cn(
                  "cursor-pointer rounded-md px-2 py-0.5 transition-colors",
                  filterTab === "PRESENT"
                    ? "bg-amber-500/20 text-amber-300 font-bold"
                    : "text-[var(--fg-muted)] hover:text-white"
                )}
              >
                In Queue ({inQueueCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab("COMPLETED")}
                className={cn(
                  "cursor-pointer rounded-md px-2 py-0.5 transition-colors",
                  filterTab === "COMPLETED"
                    ? "bg-emerald-500/20 text-emerald-300 font-bold"
                    : "text-[var(--fg-muted)] hover:text-white"
                )}
              >
                Done ({completedCount})
              </button>
            </div>

            <Button size="sm" variant="secondary" onClick={() => reload()} className="h-8.5 px-2.5 text-xs">
              <RefreshCw className="size-3 mr-1" /> Refresh
            </Button>

            <span className="text-[10px] text-[var(--fg-subtle)] font-mono">
              {completedCount} of {displayedParticipants.length} done
            </span>
          </div>
        </div>

        <DataTable
          rows={filteredLineup}
          columns={lineupColumns}
          renderCard={(r: any) => {
            const isOnStage = Boolean(r.is_current_performer || r.stage_status === "ON_STAGE");
            const isCompleted = r.stage_status === "COMPLETED";
            const isVerified = Boolean(r.is_verified || r.verified_badge || r.verified_tick);
            const isPresent = Boolean(r.is_present || r.attendance_status === "PRESENT");
            const catName = (typeof r.category === "string" ? r.category : r.category?.name || r.division) || "General";
            const rId = r.registration_id || r.user_email;

            return (
              <article className={cn(
                "rounded-2xl border p-3.5 shadow-sm transition-all flex flex-col gap-3",
                isOnStage
                  ? "border-rose-500/50 bg-rose-500/10 shadow-rose-950/30 ring-1 ring-rose-500/30"
                  : isCompleted
                  ? "border-[var(--border)] bg-[var(--surface-2)]/40 hover:bg-[var(--surface-2)]"
                  : "border-[var(--border)] bg-[var(--surface-2)]/60 hover:border-[var(--brand)]/40"
              )}>
                {/* ── Top Header: Order, Avatar, Name & Category Badge (Image 2 style) ── */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-3)] font-mono text-xs font-black text-[var(--brand)] border border-[var(--border)]">
                      #{r.stage_order || 1}
                    </span>
                    <UserAvatar user={r} className="size-9 shrink-0" rounded="rounded-xl" verified={isVerified} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs text-white truncate">
                          {r.user_name || "Competitor"}
                        </span>
                        {isVerified && <VerifiedBadge size="xs" />}
                      </div>
                      <span className="block font-mono text-[10.5px] text-[var(--fg-subtle)] truncate">
                        {r.user_email}
                      </span>
                    </div>
                  </div>

                  {/* Category Pill (Image 2 style) */}
                  <span className="inline-flex items-center rounded-full border border-violet-500/35 bg-violet-500/15 px-2.5 py-0.5 text-[10.5px] font-black text-violet-300 whitespace-nowrap shrink-0">
                    {catName}
                  </span>
                </div>

                {/* ── Status Bar: Reg Ref & Stage Status ── */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)]/60 bg-[var(--surface)]/60 px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] uppercase font-bold text-[var(--fg-subtle)]">Reg:</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      {r.registration_reference || "—"}
                    </span>
                  </div>

                  {isOnStage ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-500/20 px-2.5 py-0.5 text-[10.5px] font-black text-rose-300 animate-pulse">
                      <Radio className="size-2.5 text-rose-400 animate-ping" />
                      ON STAGE
                    </span>
                  ) : isCompleted ? (
                    <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                      <CheckCircle2 className="size-3 text-emerald-400" />
                      <span>Done</span>
                      {r.is_scored && (
                        <span className="text-[10px] text-[var(--fg-subtle)] font-mono ml-1">
                          ({r.average_score} pts)
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--fg-muted)]">
                      <Clock className="size-2.5" /> In Queue
                    </span>
                  )}
                </div>

                {/* ── Audio Player ── */}
                <div className="w-full">
                  <InlineMediaPlayer item={r} compact />
                </div>

                {/* ── Action Button (Send to Stage / End Performance) ── */}
                <div className="pt-1 flex items-center justify-end">
                  {isOnStage ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleEndPerformance}
                      loading={actionLoading === "end"}
                      className="w-full border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25 text-xs font-bold py-2 rounded-xl"
                    >
                      <Square className="size-3 mr-1 text-rose-400" /> End Performance
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={actionLoading === `set-${rId}`}
                      onClick={() => handleSetPerformer(rId, r.user_name || "Competitor")}
                      className="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs py-2 rounded-xl"
                    >
                      {actionLoading === `set-${rId}` ? (
                        <Loader2 className="size-3 animate-spin mr-1" />
                      ) : (
                        <Mic className="size-3 mr-1" />
                      )}
                      Send to Stage
                    </Button>
                  )}
                </div>
              </article>
            );
          }}
        />
      </div>
      {confirmDialog}
    </div>
  );
}

function CompetitionParticipantsPanel({ compId, compTitle, comp }: { compId: string; compTitle?: string; comp?: any }) {
  const compFormats: string[] = Array.isArray(comp?.submission_formats)
    ? comp.submission_formats.map((f: any) => String(f || "").toUpperCase())
    : [];
  const compFields: any[] = Array.isArray(comp?.dynamic_submission_fields)
    ? comp.dynamic_submission_fields
    : [];
  const isImageComp =
    Boolean(comp?.allow_image_upload) ||
    compFormats.includes("IMAGE") ||
    compFields.some((f) => String(f?.type || "").toUpperCase() === "IMAGE");
  const isAudioComp =
    Boolean(comp?.allow_audio_upload) ||
    compFormats.includes("AUDIO") ||
    compFields.some((f) => String(f?.type || "").toUpperCase() === "AUDIO") ||
    (!isImageComp && compFormats.length === 0);

  const [filterMode, setFilterMode] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [selectedParticipant, setSelectedParticipant] = useState<any | null>(null);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState<"leaderboard" | "all" | "music" | "photos" | null>(null);
  const { confirm, dialog: confirmDialog } = useConfirm();
  const { push } = useToast();

  const { data, loading, error, reload } = useResource(
    () => (!compId ? Promise.resolve(null) : competitionsApi.participants(compId, { limit: 500 })),
    [compId]
  );

  // Real-time synchronization for participants and registrations
  useRealtimeSubscription(
    compId ? [`competition:${compId}`, "admin:competitions", "global"] : ["admin:competitions", "global"],
    (evt) => {
      const data = evt.data || {};
      const targetCid = String(data.competition_id || evt.channel?.replace("competition:", "") || "");
      if (compId && targetCid && targetCid !== String(compId)) {
        return;
      }
      reload();
    },
    8000
  );

  const rawParticipants = useMemo(() => {
    if (Array.isArray(data?.participants)) return data.participants;
    if (Array.isArray(data)) return data;
    return toRows(data);
  }, [data]);

  const searchSuggestions = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return [];
    return rawParticipants
      .filter((p: any) => {
        const name = (p.user_name || "").toLowerCase();
        const ref = (p.registration_reference || "").toLowerCase();
        const email = (p.user_email || "").toLowerCase();
        const phone = (p.user_phone || "").toLowerCase();
        return name.includes(s) || ref.includes(s) || email.includes(s) || phone.includes(s);
      })
      .slice(0, 7);
  }, [rawParticipants, search]);
  const totalRegistered = data?.total_registered ?? rawParticipants.length;
  const confirmedCount = data?.confirmed_count ?? rawParticipants.filter((p: any) => p.status === "CONFIRMED").length;
  const submissionsCount = data?.submissions_count ?? rawParticipants.filter((p: any) => !!p.submission).length;
  const presentCount = data?.present_count ?? rawParticipants.filter((p: any) => p.is_present || p.attendance_status === "PRESENT").length;
  const absentCount = data?.absent_count ?? Math.max(0, totalRegistered - presentCount);

  // Online metrics:
  const onlineTotal = data?.online_total ?? rawParticipants.filter((p: any) => p.payment_method === "ONLINE" || (!p.cash_payment && p.payment_method !== "CASH" && p.payment_method !== "FREE")).length;
  const onlinePaid = data?.online_paid ?? rawParticipants.filter((p: any) => (p.payment_method === "ONLINE" || (!p.cash_payment && p.payment_method !== "CASH")) && p.payment_status === "PAID").length;
  const onlinePending = data?.online_pending ?? rawParticipants.filter((p: any) => (p.payment_method === "ONLINE" || (!p.cash_payment && p.payment_method !== "CASH")) && p.payment_status !== "PAID" && Number(p.fee) > 0).length;
  const onlineFees = data?.online_fees_collected ?? rawParticipants.filter((p: any) => (p.payment_method === "ONLINE" || (!p.cash_payment && p.payment_method !== "CASH")) && p.payment_status === "PAID").reduce((sum: number, p: any) => sum + (Number(p.fee) || 0), 0);

  // Cash metrics:
  const cashTotal = data?.cash_total ?? rawParticipants.filter((p: any) => Boolean(p.cash_payment || p.payment_method === "CASH")).length;
  const cashCollected = data?.cash_collected ?? rawParticipants.filter((p: any) => Boolean(p.cash_payment || p.payment_method === "CASH") && (p.payment_status === "PAID" || p.cash_status === "COLLECTED" || p.cash_status === "PAID")).length;
  const cashPending = data?.cash_pending ?? rawParticipants.filter((p: any) => Boolean(p.cash_payment || p.payment_method === "CASH") && p.payment_status !== "PAID" && p.cash_status !== "COLLECTED" && p.cash_status !== "PAID").length;
  const cashFeesCollected = data?.cash_fees_collected ?? rawParticipants.filter((p: any) => Boolean(p.cash_payment || p.payment_method === "CASH") && (p.payment_status === "PAID" || p.cash_status === "COLLECTED" || p.cash_status === "PAID")).reduce((sum: number, p: any) => sum + (Number(p.fee) || 0), 0);
  const cashFeesPending = data?.cash_fees_pending ?? rawParticipants.filter((p: any) => Boolean(p.cash_payment || p.payment_method === "CASH") && p.payment_status !== "PAID" && p.cash_status !== "COLLECTED" && p.cash_status !== "PAID").reduce((sum: number, p: any) => sum + (Number(p.fee) || 0), 0);

  const totalFees = data?.total_fees_collected ?? (onlineFees + cashFeesCollected);

  const handleCopy = (text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedRef(text);
    push("info", `Copied "${text}" to clipboard`);
    setTimeout(() => setCopiedRef(null), 2200);
  };

  const handleConfirmCash = async (regId: string, name: string, fee: number) => {
    setActionLoading(regId);
    try {
      await competitionsApi.confirmCashPayment(compId, regId);
      push("success", `Cash payment of ${formatINR(fee)} confirmed for ${name || "participant"}!`);
      reload();
    } catch (err: any) {
      push("error", err?.message || "Failed to confirm cash payment.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleConfirmPayment = async (regId: string, name?: string, fee?: number) => {
    setActionLoading(regId);
    try {
      await competitionsApi.confirmParticipantPayment(compId, regId);
      push("success", `Payment confirmed for ${name || "participant"}! Admitted to official lineup.`);
      reload();
    } catch (err: any) {
      push("error", err?.message || "Failed to confirm participant payment.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRevertCash = async (regId: string, name: string) => {
    const ok = await confirm(
      "Revert cash payment?",
      `Revert cash payment status for ${name || "this participant"} back to pending?`,
      true
    );
    if (!ok) return;
    setActionLoading(regId);
    try {
      await competitionsApi.revertCashPayment(compId, regId);
      push("info", `Cash payment reverted to pending for ${name || "participant"}.`);
      reload();
    } catch (err: any) {
      push("error", err?.message || "Failed to revert cash payment.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveParticipant = async (regId: string, name?: string, email?: string) => {
    const ok = await confirm(
      `Remove ${name || email || "participant"}?`,
      "This permanently deletes this registration along with their submissions, judge scores, audience votes, and leaderboard entry.",
      true
    );
    if (!ok) return;
    setActionLoading(`remove-${regId}`);
    try {
      await competitionsApi.removeParticipant(compId, regId);
      push("success", `${name || email || "Participant"} removed cleanly.`);
      if (selectedParticipant && (selectedParticipant._id === regId || selectedParticipant.registration_id === regId)) {
        setSelectedParticipant(null);
      }
      reload();
    } catch (err: any) {
      push("error", err?.message || "Failed to remove participant.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetCompetitionData = async (clearRegistrations: boolean) => {
    const ok = await confirm(
      clearRegistrations
        ? `Reset ALL registrations & leaderboard for ${compTitle || "this competition"}?`
        : `Clear leaderboard, votes & scores for ${compTitle || "this competition"}?`,
      clearRegistrations
        ? "This permanently clears ALL participant registrations, submissions, judge scores, audience votes, certificates, and leaderboard entries for this competition back to 0. Competition settings, categories, prizes, and judges stay intact."
        : "This resets all live stage lineups, venue attendance, knockout round progression, judge scores, audience votes, and official leaderboard results back to 0 while keeping registered participants and uploaded media.",
      true
    );
    if (!ok) return;
    setResetBusy(clearRegistrations ? "all" : "leaderboard");
    try {
      const res = await competitionsApi.resetData(compId, clearRegistrations);
      push("success", res?.message || "Competition data cleaned successfully.");
      setSelectedParticipant(null);
      reload();
    } catch (err: any) {
      push("error", err?.message || "Failed to reset competition data.");
    } finally {
      setResetBusy(null);
    }
  };

  const handleDeleteAllMusic = async () => {
    const ok = await confirm(
      "Delete All Uploaded Music",
      "Delete all uploaded music/audio tracks for every participant in this competition? All participant profiles, registrations, attendance, payments, votes, scores, and non-audio links will remain intact."
    );
    if (!ok) return;
    setResetBusy("music");
    try {
      const res = await competitionsApi.deleteAllMusic(compId);
      push("success", res?.message || "All competition music deleted successfully.");
      setSelectedParticipant(null);
      reload();
    } catch (err: any) {
      push("error", err?.message || "Failed to delete competition music.");
    } finally {
      setResetBusy(null);
    }
  };

  const handleDeleteAllPhotos = async () => {
    const ok = await confirm(
      "Delete All Uploaded Photos & Artworks",
      "Permanently delete ALL uploaded photo/artwork files for every participant in this competition from both Cloudinary and the database? All participant profiles, registrations, attendance, payments, votes, and scores will remain intact."
    );
    if (!ok) return;
    setResetBusy("photos");
    try {
      const res = await competitionsApi.deleteAllPhotos(compId);
      push("success", res?.message || "All competition photos/artworks deleted successfully.");
      setSelectedParticipant(null);
      reload();
    } catch (err: any) {
      push("error", err?.message || "Failed to delete competition photos.");
    } finally {
      setResetBusy(null);
    }
  };

  const handleVerifyAadhaar = async (p: any) => {
    const regId = p._id || p.registration_id;
    const name = p.user_name || p.user_email || "Participant";
    setVerifyingId(regId);
    try {
      await competitionsApi.verifyParticipantGovtId(compId, regId, {
        notes: `Manually verified after physical Aadhaar card check for competition ${compTitle || compId}`,
        govt_id_type: p.govt_id_type || "AADHAAR",
        govt_id_number: p.govt_id_number || undefined,
      });
      push("success", `✓ ${name} verified with permanent Blue Badge! Lifetime verification active.`);
      reload();
      if (selectedParticipant && (selectedParticipant._id === regId || selectedParticipant.registration_id === regId)) {
        setSelectedParticipant((prev: any) =>
          prev
            ? {
                ...prev,
                is_verified: true,
                is_id_verified: true,
                is_govt_id_verified: true,
                verified_badge: true,
                verified_tick: true,
                verification_status: "VERIFIED",
              }
            : null
        );
      }
    } catch (err: any) {
      push("error", err?.message || "Failed to verify participant government ID.");
    } finally {
      setVerifyingId(null);
    }
  };

  // Selected Category filter for registrations
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    rawParticipants.forEach((p: any) => {
      const cat = ((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "").trim();
      if (cat) {
        set.add(cat);
      }
    });
    return Array.from(set);
  }, [rawParticipants]);

  // Map each confirmed present participant to their chronological on-the-spot venue entry order
  const entryOrderMap = useMemo(() => {
    const presentOnly = rawParticipants
      .filter((p: any) => Boolean(p.is_present || p.attendance_status === "PRESENT") && p.attended_at)
      .sort((a: any, b: any) => new Date(a.attended_at).getTime() - new Date(b.attended_at).getTime());
    const map = new Map<string, number>();
    presentOnly.forEach((p: any, idx: number) => {
      const id = String(p._id || p.registration_id || "");
      if (id) map.set(id, idx + 1);
    });
    return map;
  }, [rawParticipants]);

  const filtered = useMemo(() => {
    return rawParticipants.filter((p: any) => {
      const isCash = Boolean(p.cash_payment || p.payment_method === "CASH");
      const isFree = p.payment_method === "FREE" || Number(p.fee) === 0 || p.payment_status === "NOT_REQUIRED";
      const isPaid = p.payment_status === "PAID" || p.cash_status === "COLLECTED" || p.cash_status === "PAID";

      let matchFilter = true;
      if (filterMode === "LINEUP_CONFIRMED") {
        matchFilter = isParticipantInLineup(p, presentCount > 0);
      } else if (filterMode === "LINEUP_PENDING") {
        matchFilter = !isPaid && !isFree && p.status !== "CONFIRMED";
      } else if (filterMode === "PRESENT") {
        matchFilter = Boolean(p.is_present || p.attendance_status === "PRESENT");
      } else if (filterMode === "ABSENT") {
        matchFilter = !Boolean(p.is_present || p.attendance_status === "PRESENT");
      } else if (filterMode === "ONLINE_PAID") {
        matchFilter = !isCash && !isFree && p.payment_status === "PAID";
      } else if (filterMode === "ONLINE_PENDING") {
        matchFilter = !isCash && !isFree && p.payment_status !== "PAID";
      } else if (filterMode === "CASH_ALL") {
        matchFilter = isCash;
      } else if (filterMode === "CASH_PENDING") {
        matchFilter = isCash && !isPaid;
      } else if (filterMode === "CASH_COLLECTED") {
        matchFilter = isCash && isPaid;
      } else if (filterMode === "FREE") {
        matchFilter = isFree;
      } else if (filterMode === "CONFIRMED") {
        matchFilter = p.status === "CONFIRMED";
      } else if (filterMode === "PENDING") {
        matchFilter = p.status === "PENDING";
      }

      if (selectedCategory !== "ALL") {
        const cat = ((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "General").trim().toLowerCase();
        if (cat !== selectedCategory.trim().toLowerCase()) return false;
      }

      const s = search.toLowerCase().trim();
      const matchSearch =
        !s ||
        (p.registration_reference || "").toLowerCase().includes(s) ||
        (p.user_email || "").toLowerCase().includes(s) ||
        (p.user_name || "").toLowerCase().includes(s) ||
        (p.user_phone || "").toLowerCase().includes(s) ||
        (isCash ? "cash venue offline spot" : "online upi card razorpay").includes(s);

      return matchFilter && matchSearch;
    });
  }, [rawParticipants, filterMode, search, selectedCategory]);

  // Live lineup order: present participants rise to the top in the exact order
  // they checked in at the venue (earliest attended_at = position #1), so the
  // admin list IS the running stage lineup. Not-yet-present rows stay below,
  // stable by name. This drives both the on-screen order and the #N badge.
  const sortedParticipants = useMemo(() => {
    const idOf = (p: any) => String(p._id || p.registration_id || "");
    const isPresentP = (p: any) => Boolean(p.is_present || p.attendance_status === "PRESENT");
    return [...filtered].sort((a: any, b: any) => {
      const ap = isPresentP(a);
      const bp = isPresentP(b);
      if (ap !== bp) return ap ? -1 : 1; // present first
      if (ap && bp) {
        const ao = entryOrderMap.get(idOf(a)) ?? Number.MAX_SAFE_INTEGER;
        const bo = entryOrderMap.get(idOf(b)) ?? Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo; // earlier venue check-in first
      }
      if (!ap && !bp) {
        const at = a.registered_at ? new Date(a.registered_at).getTime() : a.created_at ? new Date(a.created_at).getTime() : Number.MAX_SAFE_INTEGER;
        const bt = b.registered_at ? new Date(b.registered_at).getTime() : b.created_at ? new Date(b.created_at).getTime() : Number.MAX_SAFE_INTEGER;
        if (at !== bt) return at - bt; // earlier registration sequence first
      }
      return String(a.user_name || "").localeCompare(String(b.user_name || ""));
    });
  }, [filtered, entryOrderMap]);

  const participantColumns: Column<any>[] = [
  {
    key: "user",
    header: "Participant",
    width: "250px",
    render: (r: any) => {
      const isVerified = Boolean(
        r.is_verified || r.verified_badge || r.verified_tick || r.is_id_verified || r.is_govt_id_verified
      );
      return (
        <div className="flex items-center gap-2.5 min-w-[210px] max-w-[260px]">
          <UserAvatar user={r} className="size-9" rounded="rounded-xl" verified={isVerified} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="font-semibold text-white truncate text-xs">{r.user_name || "Participant"}</p>
              {isVerified && <VerifiedBadge size="xs" />}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleCopy(r.user_email);
              }}
              className="cursor-pointer block text-left font-mono text-[11px] text-[var(--fg-muted)] hover:text-white truncate"
              title={`Click to copy: ${r.user_email}`}
            >
              {r.user_email}
            </button>
            <div className="flex items-center gap-2 mt-0.5">
              {r.user_phone && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopy(r.user_phone);
                  }}
                  className="cursor-pointer inline-flex items-center gap-1 font-mono text-[10px] text-[var(--fg-subtle)] hover:text-white"
                  title={`Click to copy: ${r.user_phone}`}
                >
                  <Phone className="size-2.5" /> {r.user_phone}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedParticipant(r)}
                className="cursor-pointer text-[10.5px] font-semibold text-sky-400 hover:text-sky-300 hover:underline flex items-center gap-1 ml-auto"
              >
                <Eye className="size-3" /> View Profile & ID
              </button>
            </div>
          </div>
        </div>
      );
    },
  },
  {
    key: "submission",
    header: isImageComp && !isAudioComp ? "Artwork / Photo Submission" : isImageComp && isAudioComp ? "Photo / Audio Media" : "Audio / Submitted Media",
    width: "250px",
    render: (r: any) => {
      const sub = r.submission;
      const mediaList = extractStageMediaList(r);
      return (
        <div className="flex flex-col gap-1.5 min-w-[205px] max-w-[245px]">
          {sub && (
            <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-green-400 whitespace-nowrap">
              <CheckCircle2 className="size-3" /> {sub.status || "Submitted"}
            </span>
          )}
          {mediaList.length > 0 && <InlineMediaPlayer item={r} compact />}
          {isImageComp && (
            <ParticipantPhotoDropzone
              compId={compId}
              participant={r}
              compact
              onUploaded={(res) => {
                const rId = r._id || r.registration_id;
                if (selectedParticipant && (selectedParticipant._id === rId || selectedParticipant.registration_id === rId)) {
                  setSelectedParticipant((prev: any) =>
                    prev
                      ? {
                          ...prev,
                          image_url: res?.image_url,
                          artwork_url: res?.artwork_url,
                          primary_image_url: res?.primary_image_url,
                          submission_url: res?.submission_url,
                          submission: {
                            ...(prev.submission || {}),
                            submission_id: res?.submission_id,
                            image_url: res?.image_url,
                            artwork_url: res?.artwork_url,
                            primary_image_url: res?.primary_image_url,
                            submission_url: res?.submission_url,
                            files: res?.files,
                            status: prev.submission?.status || "SUBMITTED",
                          },
                        }
                      : null
                  );
                }
                reload();
              }}
            />
          )}
          {isAudioComp && (
            <ParticipantMusicDropzone
              compId={compId}
              participant={r}
              compact
              onUploaded={(res) => {
                const rId = r._id || r.registration_id;
                if (selectedParticipant && (selectedParticipant._id === rId || selectedParticipant.registration_id === rId)) {
                  setSelectedParticipant((prev: any) =>
                    prev
                      ? {
                          ...prev,
                          audio_url: res?.audio_url,
                          submission_url: res?.submission_url,
                          submission: {
                            ...(prev.submission || {}),
                            submission_id: res?.submission_id,
                            audio_url: res?.audio_url,
                            submission_url: res?.submission_url,
                            files: res?.files,
                            status: prev.submission?.status || "SUBMITTED",
                          },
                        }
                      : null
                  );
                }
                reload();
              }}
            />
          )}
        </div>
      );
    },
  },
  {
    key: "attendance",
    header: "On-The-Spot Attendance",
    width: "195px",
    render: (r: any) => {
      const isPresent = Boolean(r.is_present || r.attendance_status === "PRESENT");
      const rId = r._id || r.registration_id;
      const isBusy = actionLoading === `att-${rId}`;
      return (
        <div className="flex flex-col gap-1 min-w-[165px]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                setActionLoading(`att-${rId}`);
                try {
                  const nextState = !isPresent;
                  await competitionsApi.markAttendance(compId, rId, nextState);
                  push(
                    nextState ? "success" : "info",
                    nextState
                      ? `✓ Marked ${r.user_name || "participant"} as PRESENT on venue.`
                      : `Marked ${r.user_name || "participant"} as ABSENT.`
                  );
                  reload();
                } catch (e: any) {
                  push("error", e?.message || "Failed to update attendance.");
                } finally {
                  setActionLoading(null);
                }
              }}
              className={cn(
                "cursor-pointer inline-flex items-center gap-1.5 rounded-lg font-bold text-[10.5px] px-2.5 py-1 transition-all shadow-sm whitespace-nowrap disabled:opacity-50",
                isPresent
                  ? "bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40 shadow-emerald-950/20"
                  : "bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 hover:border-zinc-500"
              )}
              title={isPresent ? "Click to toggle Absent" : "Click to mark Present"}
            >
              {isBusy ? (
                <Loader2 className="size-3 animate-spin" />
              ) : isPresent ? (
                <CheckCircle2 className="size-3 text-emerald-200" />
              ) : (
                <XCircle className="size-3 text-zinc-400" />
              )}
              {isPresent ? "✓ Present (Checked In)" : "Mark Present"}
            </button>
          </div>
          {isPresent && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {entryOrderMap.has(String(rId)) && (
                <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.2 font-mono text-[9.5px] font-black text-emerald-300">
                  Venue Entry #{entryOrderMap.get(String(rId))}
                </span>
              )}
              {r.attended_at && (
                <span className="text-[10px] font-mono text-emerald-400/90 flex items-center gap-1">
                  <Clock className="size-2.5 text-emerald-400" /> {formatDate(r.attended_at, true)}
                </span>
              )}
            </div>
          )}
          {!isPresent && (
            <span className="text-[10px] text-zinc-500 font-medium">
              Not checked in at venue
            </span>
          )}
        </div>
      );
    },
  },
  {
    key: "status",
    header: "Lineup Status",
    width: "155px",
    render: (r: any) => {
      const isFree = r.payment_method === "FREE" || Number(r.fee) === 0 || r.payment_status === "NOT_REQUIRED";
      const isPaid = r.payment_status === "PAID" || r.cash_status === "COLLECTED" || r.cash_status === "PAID";
      const isConfirmed = r.status === "CONFIRMED" || isPaid || isFree;
      const attendanceStarted = presentCount > 0;
      const inLineup = isParticipantInLineup(r, attendanceStarted);

      if (inLineup) {
        return (
          <div className="flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10.5px] font-extrabold text-emerald-400 w-fit whitespace-nowrap">
              <CheckCircle2 className="size-3" /> In Lineup
            </span>
            <span className="text-[10px] text-slate-400 font-medium">
              {attendanceStarted ? "Venue Checked In" : "Payment Confirmed"}
            </span>
          </div>
        );
      }

      if (isConfirmed && (isPaid || isFree) && attendanceStarted) {
        return (
          <div className="flex flex-col gap-0.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-zinc-600/60 bg-zinc-800/80 px-2.5 py-0.5 text-[10.5px] font-bold text-zinc-300 w-fit whitespace-nowrap">
              <Clock className="size-3 text-zinc-400" /> Awaiting Check-in
            </span>
            <span className="text-[10px] text-zinc-500 font-medium">Absent • Excluded from stage</span>
          </div>
        );
      }

      return (
        <div className="flex flex-col gap-0.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-300 w-fit whitespace-nowrap">
            <Clock className="size-3 animate-pulse" /> Pending
          </span>
          <span className="text-[10px] text-amber-300/80 font-medium">Awaiting Confirmation</span>
        </div>
      );
    },
  },
  {
    key: "stage",
    header: "Live Stage",
    width: "145px",
    render: (r: any) => {
      const isOnStage = Boolean(r.is_on_stage);
      const isCompleted = r.stage_status === "COMPLETED" || (!isOnStage && r.stage_status === "ON_STAGE");
      const rId = r._id || r.registration_id;

      if (isOnStage) {
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-500/20 px-2.5 py-1 text-[10.5px] font-extrabold text-rose-300 animate-pulse whitespace-nowrap">
            <Radio className="size-3 text-rose-400" /> On Stage Now
          </span>
        );
      }

      if (isCompleted) {
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
            <CheckCircle2 className="size-3" /> Done Performing
          </span>
        );
      }

      return (
        <button
          type="button"
          disabled={actionLoading === `stage-${rId}`}
          onClick={async () => {
            setActionLoading(`stage-${rId}`);
            try {
              await competitionsApi.setStagePerformer(compId, rId);
              push("success", `${r.user_name || "Competitor"} is now LIVE ON STAGE!`);
              reload();
            } catch (e: any) {
              push("error", e?.message || "Failed to put competitor on stage.");
            } finally {
              setActionLoading(null);
            }
          }}
          className="cursor-pointer inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 font-bold text-[10.5px] px-2.5 py-1 transition-all shadow-sm whitespace-nowrap disabled:opacity-50"
          title="Send this participant straight to the live performance stage"
        >
          {actionLoading === `stage-${rId}` ? (
            <Loader2 className="size-3 animate-spin text-rose-400" />
          ) : (
            <Mic className="size-3 text-rose-400" />
          )}
          Send to Stage
        </button>
      );
    },
  },
  {
    key: "category",
    header: "Category",
    width: "110px",
    render: (r: any) => (
      <span className="inline-flex items-center rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-[10.5px] font-bold text-violet-300 whitespace-nowrap">
        {r.category || "General"}
      </span>
    ),
  },
  {
    key: "registration_reference",
    header: "Reg Reference",
    width: "160px",
    render: (r: any) => (
      <div className="min-w-[145px]">
        <div className="flex items-center gap-1.5">
          <span className="font-mono font-bold text-[var(--brand)] text-[11.5px] tracking-wider whitespace-nowrap">
            {r.registration_reference}
          </span>
          <button
            type="button"
            onClick={() => handleCopy(r.registration_reference)}
            title="Copy reference code"
            className="cursor-pointer text-[var(--fg-subtle)] hover:text-white transition-colors p-0.5 rounded"
          >
            {copiedRef === r.registration_reference ? (
              <Check className="size-3 text-emerald-400" />
            ) : (
              <Copy className="size-3" />
            )}
          </button>
        </div>
        <span className="block text-[10.5px] text-[var(--fg-subtle)] whitespace-nowrap mt-0.5">
          {formatDate(r.registered_at, true)}
        </span>
      </div>
    ),
  },
  {
    key: "verification",
    header: "Aadhaar / Blue Badge",
    width: "185px",
    render: (r: any) => {
      const isVerified = Boolean(
        r.is_verified || r.verified_badge || r.verified_tick || r.is_id_verified || r.is_govt_id_verified
      );
      const rId = r._id || r.registration_id;

      if (isVerified) {
        return (
          <div className="flex flex-col gap-1 min-w-[165px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[10.5px] font-bold text-sky-300 shadow-sm w-fit">
              <VerifiedBadge size="xs" /> Verified (Lifetime)
            </span>
            <span className="text-[10px] text-[var(--fg-subtle)]">
              Aadhaar checked • No re-check needed
            </span>
          </div>
        );
      }

      return (
        <div className="flex flex-col gap-1.5 min-w-[165px]">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-amber-300">
            <ShieldAlert className="size-3 text-amber-400 shrink-0" /> Aadhaar Not Checked
          </span>
          <button
            type="button"
            disabled={verifyingId === rId}
            onClick={() => handleVerifyAadhaar(r)}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 font-bold text-[10.5px] px-2.5 py-1 transition-all shadow-sm whitespace-nowrap disabled:opacity-50 w-fit"
          >
            {verifyingId === rId ? (
              <Loader2 className="size-3 animate-spin text-sky-400" />
            ) : (
              <ShieldCheck className="size-3 text-sky-400" />
            )}
            Verify Aadhaar
          </button>
        </div>
      );
    },
  },
  {
    key: "fee",
    header: "Fee / Payment Method",
    width: "245px",
    render: (r: any) => {
      const isCash = Boolean(r.cash_payment || r.payment_method === "CASH");
      const isFree = r.payment_method === "FREE" || Number(r.fee) === 0 || r.payment_status === "NOT_REQUIRED";
      const isPaid = r.payment_status === "PAID" || r.cash_status === "COLLECTED" || r.cash_status === "PAID";

      if (isFree) {
        return (
          <div className="min-w-[150px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/40 bg-purple-500/15 px-2.5 py-0.5 text-[10.5px] font-bold text-purple-300 whitespace-nowrap">
              <Trophy className="size-3 text-purple-400" /> Free Entry
            </span>
            <span className="block mt-1 text-[10.5px] text-[var(--fg-subtle)] font-medium">
              No Fee Required
            </span>
          </div>
        );
      }

      if (isCash) {
        return (
          <div className="flex flex-col gap-1.5 min-w-[225px]">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-white text-[13px] tabular-nums whitespace-nowrap">{formatINR(r.fee)}</span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-300 shadow-sm whitespace-nowrap">
                <Banknote className="size-3 text-amber-400" /> Cash on Venue
              </span>
            </div>

            {isPaid ? (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                  <CheckCircle2 className="size-3.5 shrink-0" /> Cash Received
                </span>
                <button
                  type="button"
                  title="Revert cash payment back to pending"
                  disabled={actionLoading === r._id}
                  onClick={() => handleRevertCash(r._id, r.user_name)}
                  className="cursor-pointer text-[10px] text-[var(--fg-subtle)] hover:text-amber-400 underline whitespace-nowrap"
                >
                  Revert
                </button>
                {r.cash_collected_at && (
                  <span className="text-[10px] font-mono text-[var(--fg-subtle)] whitespace-nowrap">
                    • {formatDate(r.cash_collected_at, true)}
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-amber-300 whitespace-nowrap">
                  <Clock className="size-3 shrink-0 text-amber-400 animate-pulse" /> Pending
                </span>
                <button
                  type="button"
                  disabled={actionLoading === r._id}
                  onClick={() => handleConfirmCash(r._id, r.user_name, r.fee)}
                  className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10.5px] px-2.5 py-1 transition-all shadow-sm whitespace-nowrap disabled:opacity-50"
                >
                  {actionLoading === r._id ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Check className="size-3" />
                  )}
                  Mark Cash Collected
                </button>
              </div>
            )}
          </div>
        );
      }

      // Online payment
      return (
        <div className="flex flex-col gap-1.5 min-w-[190px]">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-white text-[13px] tabular-nums whitespace-nowrap">{formatINR(r.fee)}</span>
            <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[10.5px] font-bold text-sky-300 shadow-sm whitespace-nowrap">
              <CreditCard className="size-3 text-sky-400" /> Online Payment
            </span>
          </div>

          {r.payment_status === "PAID" ? (
            <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
              <CheckCircle2 className="size-3.5 shrink-0" />
              <span>Paid Online</span>
            </div>
          ) : r.payment_status === "FAILED" ? (
            <div className="flex items-center gap-1 text-[11px] font-semibold text-rose-400 whitespace-nowrap">
              <AlertCircle className="size-3.5 shrink-0" />
              <span>Payment Failed</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 whitespace-nowrap">
                <Clock className="size-3.5 shrink-0 animate-pulse" />
                <span>Online Pending</span>
              </span>
              <button
                type="button"
                disabled={actionLoading === r._id}
                onClick={() => handleConfirmPayment(r._id, r.user_name, r.fee)}
                className="cursor-pointer inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10.5px] px-2.5 py-1 transition-all shadow-sm whitespace-nowrap disabled:opacity-50"
                title="Confirm participant payment and admit to official performance lineup"
              >
                {actionLoading === r._id ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Check className="size-3" />
                )}
                Confirm &amp; Admit
              </button>
            </div>
          )}
        </div>
      );
    },
  },
  ];

  const cell = (key: string, r: any) => {
    const col = participantColumns.find((c) => c.key === key);
    return col?.render ? col.render(r) : null;
  };

  const Labeled = ({ label, children }: { label: string; children: ReactNode }) => (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--fg-subtle)]">{label}</span>
      {children}
    </div>
  );

  return (
    <div className="flex flex-col gap-5 text-xs">
      {/* ── KPI Metric Strip (Clean, Compact, No Word Breaks) ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {/* Total Registered */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-[var(--surface-2)] to-[var(--surface)] p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 whitespace-nowrap">Total Registered</span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">
              <Users className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-white tabular-nums tracking-tight whitespace-nowrap">{formatNumber(totalRegistered)}</span>
            <span className="text-[11px] font-medium text-[var(--fg-muted)]">participants</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10.5px] text-emerald-300/80">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            <span>{confirmedCount} confirmed</span>
          </div>
        </div>

        {/* On-The-Spot Attendance */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-teal-500/35 bg-gradient-to-br from-teal-500/15 via-[var(--surface-2)] to-[var(--surface)] p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300 whitespace-nowrap">Event Attendance</span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-teal-500/20 text-teal-300 shrink-0">
              <UserCheck className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-teal-300 tabular-nums tracking-tight whitespace-nowrap">{presentCount}</span>
            <span className="text-[11px] font-medium text-teal-400 whitespace-nowrap">Present</span>
            <span className="text-[10px] text-[var(--fg-muted)] whitespace-nowrap">({absentCount} absent)</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[10.5px]">
            <span className={absentCount > 0 ? "text-amber-300 font-semibold" : "text-emerald-400 font-medium"}>
              {absentCount > 0 ? `${absentCount} Absent` : "All Present"}
            </span>
            <span className="text-teal-400 font-bold tabular-nums">
              {totalRegistered > 0 ? Math.round((presentCount / totalRegistered) * 100) : 0}% Turnout
            </span>
          </div>
        </div>

        {/* Online Payments */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-sky-500/25 bg-gradient-to-br from-sky-500/10 via-[var(--surface-2)] to-[var(--surface)] p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400 whitespace-nowrap">Online Payments</span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 shrink-0">
              <CreditCard className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-white tabular-nums tracking-tight whitespace-nowrap">{onlinePaid}</span>
            <span className="text-[11px] font-medium text-sky-300 whitespace-nowrap">Paid</span>
            {onlinePending > 0 && (
              <span className="text-[10px] text-amber-400 font-semibold whitespace-nowrap">({onlinePending} pending)</span>
            )}
          </div>
          <div className="mt-1 text-[10.5px] text-[var(--fg-muted)] truncate">
            {formatINR(onlineFees)} collected
          </div>
        </div>

        {/* Cash at Venue */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-[var(--surface-2)] to-[var(--surface)] p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 whitespace-nowrap">Cash on Venue</span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400 shrink-0">
              <Banknote className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-white tabular-nums tracking-tight whitespace-nowrap">{cashTotal}</span>
            <span className="text-[11px] font-medium text-amber-300 whitespace-nowrap">Selected</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10.5px]">
            {cashPending > 0 ? (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-300 whitespace-nowrap">
                <span className="size-1.5 rounded-full bg-amber-400 animate-pulse" />
                {cashPending} Pending ({formatINR(cashFeesPending)})
              </span>
            ) : (
              <span className="text-emerald-400 font-medium whitespace-nowrap">All cash collected</span>
            )}
          </div>
        </div>

        {/* Submissions */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-purple-500/25 bg-gradient-to-br from-purple-500/10 via-[var(--surface-2)] to-[var(--surface)] p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400 whitespace-nowrap">Submissions</span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-purple-500/15 text-purple-400 shrink-0">
              <Video className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-white tabular-nums tracking-tight whitespace-nowrap">{submissionsCount}</span>
            <span className="text-[11px] font-medium text-[var(--fg-muted)]">entries</span>
          </div>
          <div className="mt-1 text-[10.5px] text-[var(--fg-muted)] truncate">
            Media links uploaded
          </div>
        </div>

        {/* Revenue Collected */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/10 via-[var(--surface-2)] to-[var(--surface)] p-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 whitespace-nowrap">Revenue Collected</span>
            <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 shrink-0">
              <CircleDollarSign className="size-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-black text-white tabular-nums tracking-tight whitespace-nowrap">{formatINR(totalFees)}</span>
          </div>
          <div className="mt-1 text-[10.5px] text-[var(--fg-muted)] truncate">
            {cashFeesPending > 0 ? (
              <span className="text-amber-300 font-medium">+{formatINR(cashFeesPending)} cash pending</span>
            ) : (
              <span>All fees collected</span>
            )}
          </div>
        </div>
      </div>

      {/* ── Cleanup & Reset Controls Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="text-[11.5px] font-bold text-rose-200">
            {isImageComp && !isAudioComp
              ? "Clean Test Entries, Photos & Reset Leaderboard"
              : "Clean Test Entries, Music & Reset Leaderboard"}
          </p>
          <p className="text-[10.5px] text-[var(--fg-muted)]">
            {isImageComp && !isAudioComp
              ? "Delete all uploaded photo/artwork files from Cloudinary & DB while keeping users intact, clear only votes/scores, or reset all registrations & leaderboard back to 0."
              : "Delete all uploaded music tracks while keeping users intact, clear only votes/scores, or reset all registrations & leaderboard back to 0."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isImageComp && (
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={resetBusy === "photos"}
              disabled={resetBusy !== null}
              onClick={handleDeleteAllPhotos}
              className="text-[11px]"
            >
              <Trash2 className="size-3.5" /> Delete All Photos
            </Button>
          )}
          {isAudioComp && (
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={resetBusy === "music"}
              disabled={resetBusy !== null}
              onClick={handleDeleteAllMusic}
              className="text-[11px]"
            >
              <Music className="size-3.5" /> Delete All Music
            </Button>
          )}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={resetBusy === "leaderboard"}
            disabled={resetBusy !== null}
            onClick={() => handleResetCompetitionData(false)}
            className="text-[11px]"
          >
            <RotateCcw className="size-3.5" /> Clear Leaderboard &amp; Votes
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            loading={resetBusy === "all"}
            disabled={resetBusy !== null}
            onClick={() => handleResetCompetitionData(true)}
            className="text-[11px]"
          >
            <Trash2 className="size-3.5" /> Reset All Data ({totalRegistered})
          </Button>
        </div>
      </div>

      {/* ── Filter Pills & Search Bar Toolbar ── */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-2.5 backdrop-blur-sm">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Quick Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterMode("ALL")}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                filterMode === "ALL"
                  ? "bg-[var(--brand)] text-[var(--on-brand)] shadow-sm"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-white"
              )}
            >
              <Users className="size-3.5" /> All ({totalRegistered})
            </button>

            <button
              type="button"
              onClick={() => setFilterMode("LINEUP_CONFIRMED")}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                filterMode === "LINEUP_CONFIRMED"
                  ? "bg-emerald-500/25 text-emerald-200 border border-emerald-500/50 shadow-sm font-bold"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-emerald-300"
              )}
            >
              <CheckCircle2 className="size-3.5 text-emerald-400" /> In Lineup ({rawParticipants.filter((p: any) => isParticipantInLineup(p, presentCount > 0)).length})
            </button>

            <button
              type="button"
              onClick={() => setFilterMode("LINEUP_PENDING")}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                filterMode === "LINEUP_PENDING"
                  ? "bg-amber-500/25 text-amber-200 border border-amber-500/50 shadow-sm font-bold"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-amber-300"
              )}
            >
              <Clock className="size-3.5 text-amber-400" /> Awaiting Payment ({rawParticipants.filter((p: any) => p.status !== "CONFIRMED" && p.payment_status !== "PAID" && p.cash_status !== "COLLECTED" && p.payment_method !== "FREE" && Number(p.fee) > 0).length})
            </button>

            <button
              type="button"
              onClick={() => setFilterMode("PRESENT")}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                filterMode === "PRESENT"
                  ? "bg-teal-500/25 text-teal-200 border border-teal-500/50 shadow-sm"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-teal-300"
              )}
            >
              <UserCheck className="size-3.5 text-teal-400" /> Present ({presentCount})
            </button>

            {absentCount > 0 && (
              <button
                type="button"
                onClick={() => setFilterMode("ABSENT")}
                className={cn(
                  "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                  filterMode === "ABSENT"
                    ? "bg-rose-500/25 text-rose-200 border border-rose-500/50 shadow-sm"
                    : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-rose-300"
                )}
              >
                <XCircle className="size-3.5 text-rose-400" /> Absent ({absentCount})
              </button>
            )}

            <button
              type="button"
              onClick={() => setFilterMode("ONLINE_PAID")}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                filterMode === "ONLINE_PAID"
                  ? "bg-sky-500/25 text-sky-200 border border-sky-500/50 shadow-sm"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-sky-300"
              )}
            >
              <CreditCard className="size-3.5 text-sky-400" /> Online Paid ({onlinePaid})
            </button>

            {onlinePending > 0 && (
              <button
                type="button"
                onClick={() => setFilterMode("ONLINE_PENDING")}
                className={cn(
                  "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                  filterMode === "ONLINE_PENDING"
                    ? "bg-amber-500/25 text-amber-200 border border-amber-500/50 shadow-sm"
                    : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-amber-300"
                )}
              >
                <Clock className="size-3.5 text-amber-400" /> Online Pending ({onlinePending})
              </button>
            )}

            <button
              type="button"
              onClick={() => setFilterMode("CASH_ALL")}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                filterMode === "CASH_ALL"
                  ? "bg-amber-500/25 text-amber-200 border border-amber-500/50 shadow-sm"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-amber-300"
              )}
            >
              <Banknote className="size-3.5 text-amber-400" /> Cash on Venue ({cashTotal})
            </button>

            {cashPending > 0 && (
              <button
                type="button"
                onClick={() => setFilterMode("CASH_PENDING")}
                className={cn(
                  "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                  filterMode === "CASH_PENDING"
                    ? "bg-amber-500 text-black font-bold shadow-md"
                    : "border border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                )}
              >
                <span className="size-2 rounded-full bg-amber-400 animate-pulse" />
                Cash Pending ({cashPending})
              </button>
            )}

            {cashCollected > 0 && (
              <button
                type="button"
                onClick={() => setFilterMode("CASH_COLLECTED")}
                className={cn(
                  "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition-all flex items-center gap-1.5",
                  filterMode === "CASH_COLLECTED"
                    ? "bg-emerald-500/25 text-emerald-200 border border-emerald-500/50 shadow-sm"
                    : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-emerald-300"
                )}
              >
                <CheckCircle2 className="size-3.5 text-emerald-400" /> Cash Received ({cashCollected})
              </button>
            )}
          </div>

          {/* Search & Refresh */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
              <input
                type="text"
                value={search}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 220)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setShowSuggestions(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setShowSuggestions(false);
                  }
                }}
                placeholder="Search participant, ref, cash…"
                className="h-8.5 w-60 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-8 text-xs outline-none focus:border-[var(--brand)] transition-colors text-white"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setShowSuggestions(false);
                  }}
                  className="cursor-pointer absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)] hover:text-white"
                  title="Clear search"
                >
                  <X className="size-3" />
                </button>
              )}

              {/* Autocomplete / Suggestions Dropdown */}
              {showSuggestions && searchSuggestions.length > 0 && (
                <div
                  className="absolute left-0 top-full z-50 mt-1.5 w-80 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-2xl backdrop-blur-xl"
                  onMouseDown={(e) => e.preventDefault()}
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] flex items-center justify-between border-b border-[var(--border)]/40 pb-1.5">
                    <span>Matching Contestants</span>
                    <span className="text-[var(--accent)]">{searchSuggestions.length} found</span>
                  </div>
                  <div className="flex flex-col gap-1 mt-1 max-h-60 overflow-y-auto">
                    {searchSuggestions.map((p: any) => {
                      const isPresent = Boolean(p.is_present || p.attendance_status === "PRESENT");
                      const isPaid = p.payment_status === "PAID" || p.cash_status === "COLLECTED" || p.cash_status === "PAID";
                      return (
                        <div
                          key={p._id || p.registration_id || p.registration_reference}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setSearch(p.user_name || p.registration_reference || p.user_email);
                            setShowSuggestions(false);
                          }}
                          className="cursor-pointer flex items-center justify-between gap-2 rounded-xl p-2 hover:bg-[var(--surface-2)] transition-colors group"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-xs text-white truncate group-hover:text-amber-300">
                                {p.user_name || "Contestant"}
                              </span>
                              {p.registration_reference && (
                                <span className="font-mono text-[10px] text-[var(--fg-subtle)] truncate">
                                  #{p.registration_reference}
                                </span>
                              )}
                            </div>
                            <span className="block font-mono text-[10.5px] text-[var(--fg-muted)] truncate">
                              {p.user_email}
                            </span>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className={cn(
                              "rounded-md px-1.5 py-0.5 text-[9.5px] font-black uppercase",
                              isPresent ? "bg-emerald-500/20 text-emerald-300" : "bg-neutral-800 text-neutral-400"
                            )}>
                              {isPresent ? "Present" : "Absent"}
                            </span>
                            <span className={cn(
                              "text-[9.5px] font-mono",
                              isPaid ? "text-emerald-400 font-bold" : "text-amber-400"
                            )}>
                              {isPaid ? "Paid" : "Pending"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <Button size="sm" variant="secondary" onClick={reload} className="h-8.5 px-3">
              <RefreshCw className="size-3 mr-1" /> Refresh
            </Button>
          </div>
        </div>

        {/* Category Division Filter Bar (Junior, Sub-Junior, Senior) */}
        {availableCategories.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-2 mt-1">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] mr-1 shrink-0">Category Division:</span>
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={cn(
                "cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all",
                selectedCategory === "ALL"
                  ? "bg-violet-600 text-white shadow-sm font-black"
                  : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-white"
              )}
            >
              All Categories ({rawParticipants.length})
            </button>
            {availableCategories.map((cat) => {
              const count = rawParticipants.filter((p: any) => {
                const pCat = ((typeof p.category === "string" ? p.category : p.category?.name || p.division) || "General").trim().toLowerCase();
                return pCat === cat.trim().toLowerCase();
              }).length;
              const isCatActive = selectedCategory.trim().toLowerCase() === cat.trim().toLowerCase();
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all",
                    isCatActive
                      ? "bg-violet-600 text-white shadow-sm font-black"
                      : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-violet-300"
                  )}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        )}

        {/* Informative helper banner for cash collection */}
        {cashPending > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
            <div className="flex items-center gap-2">
              <Banknote className="size-4 shrink-0 text-amber-400" />
              <span>
                <strong className="font-semibold text-amber-300">{cashPending} participant{cashPending > 1 ? "s" : ""}</strong> selected <strong>Cash on Venue</strong> ({formatINR(cashFeesPending)} pending collection). Click "Mark Cash Collected" in the table when cash is received.
              </span>
            </div>
            {filterMode !== "CASH_PENDING" && (
              <button
                type="button"
                onClick={() => setFilterMode("CASH_PENDING")}
                className="cursor-pointer text-[10.5px] font-bold text-amber-300 hover:text-amber-100 underline whitespace-nowrap"
              >
                Filter cash pending ({cashPending}) →
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Participants Table with Rich Payment Badges & Actions ── */}
      <DataTable
        rows={sortedParticipants}
        loading={loading}
        error={error}
        onRetry={reload}
        empty={{
          title: "No participants match your filter",
          body: search || filterMode !== "ALL"
            ? "Try resetting your search query or payment filters above."
            : "Users who register for this competition will display here with their payment mode and submitted media."
        }}
        columns={participantColumns}
        renderCard={(r: any) => (
          <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-3.5 shadow-sm transition-colors hover:border-[var(--brand)]/40 hover:bg-[var(--surface-2)]">
            {/* ── Identity, category and reference ── */}
            <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
              <div className="min-w-[230px] flex-1">{cell("user", r)}</div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {cell("category", r)}
                {cell("registration_reference", r)}
              </div>
            </div>

            {/* ── Venue and stage state ── */}
            <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-3 border-t border-[var(--border)] pt-3">
              <Labeled label="Aadhaar / Blue Badge">{cell("verification", r)}</Labeled>
              <Labeled label="On-the-spot attendance">{cell("attendance", r)}</Labeled>
              <Labeled label="Lineup status">{cell("status", r)}</Labeled>
              <Labeled label="Live stage">{cell("stage", r)}</Labeled>
            </div>

            {/* ── Submitted media and money ── */}
            <div className="mt-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-t border-[var(--border)] pt-3">
              <Labeled label="Audio / submitted media">{cell("submission", r)}</Labeled>
              <Labeled label="Fee / payment method">{cell("fee", r)}</Labeled>
              <Labeled label="Cleanup">
                <button
                  type="button"
                  disabled={actionLoading === `remove-${r._id || r.registration_id}`}
                  onClick={() => handleRemoveParticipant(r._id || r.registration_id, r.user_name, r.user_email)}
                  className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 font-bold text-[10.5px] px-2.5 py-1 transition-all whitespace-nowrap disabled:opacity-50"
                  title="Permanently delete this registration, votes, and scores"
                >
                  {actionLoading === `remove-${r._id || r.registration_id}` ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Trash2 className="size-3" />
                  )}
                  Remove
                </button>
              </Labeled>
            </div>
          </article>
        )}
      />

      {/* ── Competitor Profile & Aadhaar Verification Modal ── */}
      {selectedParticipant && (
        <Modal
          open={!!selectedParticipant}
          onClose={() => setSelectedParticipant(null)}
          title={selectedParticipant.user_name || "Competitor Profile"}
          subtitle={`Registration Reference: ${selectedParticipant.registration_reference} • ${compTitle || "Competition"}`}
          wide
        >
          <div className="flex flex-col gap-5 text-xs">
            {/* Identity Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
              <div className="flex items-center gap-3.5">
                <div className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500/30 to-violet-600/30 border border-violet-500/40 text-lg font-black text-violet-200 shadow-inner">
                  {((selectedParticipant.user_name || selectedParticipant.user_email || "P").trim()[0] || "P").toUpperCase()}
                  {(selectedParticipant.is_verified || selectedParticipant.verified_badge) && (
                    <span className="absolute -bottom-1 -right-1">
                      <VerifiedBadge size="sm" />
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-1.5">
                    {selectedParticipant.user_name || "Participant"}
                    {(selectedParticipant.is_verified || selectedParticipant.verified_badge) && (
                      <VerifiedBadge size="sm" />
                    )}
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)] font-mono">{selectedParticipant.user_email}</p>
                  {selectedParticipant.user_phone && (
                    <p className="text-xs text-[var(--fg-subtle)] font-mono mt-0.5 flex items-center gap-1">
                      <Phone className="size-3" /> {selectedParticipant.user_phone}
                    </p>
                  )}
                </div>
              </div>

              {/* Action / Verified Tag */}
              <div>
                {(selectedParticipant.is_verified || selectedParticipant.verified_badge) ? (
                  <div className="flex items-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-300">
                    <VerifiedBadge size="sm" />
                    <span>Official Blue Badge Active</span>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    onClick={() => handleVerifyAadhaar(selectedParticipant)}
                    loading={verifyingId === (selectedParticipant._id || selectedParticipant.registration_id)}
                    className="bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs"
                  >
                    <ShieldCheck className="size-3.5 mr-1.5" /> Verify Aadhaar & Issue Blue Badge
                  </Button>
                )}
              </div>
            </div>

            {/* Verification Status Banner */}
            {(selectedParticipant.is_verified || selectedParticipant.verified_badge) ? (
              <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 flex items-start gap-3">
                <VerifiedBadge size="md" className="mt-0.5" />
                <div className="text-xs text-sky-200 leading-relaxed">
                  <p className="font-bold text-sky-300">Lifetime Verified Competitor</p>
                  <p className="text-[11.5px] text-sky-200/80 mt-0.5">
                    This user has been physically verified by admin with their Aadhaar / Government ID. 
                    The official Blue Badge is permanently active across their profile, competition registrations, and live stages. 
                    <strong>No further manual verification is ever required.</strong>
                  </p>
                  {selectedParticipant.verified_at && (
                    <p className="text-[10.5px] text-sky-300/60 font-mono mt-1">
                      Verified at: {formatDate(selectedParticipant.verified_at, true)}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-3">
                <ShieldAlert className="size-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-200 leading-relaxed">
                  <p className="font-bold text-amber-300">Physical Aadhaar Check Required</p>
                  <p className="text-[11.5px] text-amber-200/80 mt-0.5">
                    Please inspect the competitor's original Aadhaar or valid Government ID at the venue or registration desk.
                    Once confirmed, click "Verify Aadhaar & Issue Blue Badge". The blue checkmark badge will immediately reflect next to their name.
                  </p>
                </div>
              </div>
            )}

            {/* Super Admin Artwork / Music Upload / Replacement Dropzone */}
            {isImageComp && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--fg-muted)] flex items-center gap-1.5">
                    <ImageIcon className="size-3.5 text-pink-400" /> Participant Artwork / Photo (Admin Upload / Replace)
                  </h4>
                </div>
                <InlineMediaPlayer item={selectedParticipant} />
                <ParticipantPhotoDropzone
                  compId={compId}
                  participant={selectedParticipant}
                  onUploaded={(res) => {
                    setSelectedParticipant((prev: any) =>
                      prev
                        ? {
                            ...prev,
                            image_url: res?.image_url,
                            artwork_url: res?.artwork_url,
                            primary_image_url: res?.primary_image_url,
                            submission_url: res?.submission_url,
                            submission: {
                              ...(prev.submission || {}),
                              submission_id: res?.submission_id,
                              image_url: res?.image_url,
                              artwork_url: res?.artwork_url,
                              primary_image_url: res?.primary_image_url,
                              submission_url: res?.submission_url,
                              files: res?.files,
                              status: prev.submission?.status || "SUBMITTED",
                            },
                          }
                        : null
                    );
                    reload();
                  }}
                />
              </div>
            )}

            {isAudioComp && (
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--fg-muted)] flex items-center gap-1.5">
                    <Music className="size-3.5 text-emerald-400" /> Participant Music Track (Admin Upload / Replace)
                  </h4>
                </div>
                <InlineMediaPlayer item={selectedParticipant} />
                <ParticipantMusicDropzone
                  compId={compId}
                  participant={selectedParticipant}
                  onUploaded={(res) => {
                    setSelectedParticipant((prev: any) =>
                      prev
                        ? {
                            ...prev,
                            audio_url: res?.audio_url,
                            submission_url: res?.submission_url,
                            submission: {
                              ...(prev.submission || {}),
                              submission_id: res?.submission_id,
                              audio_url: res?.audio_url,
                              submission_url: res?.submission_url,
                              files: res?.files,
                              status: prev.submission?.status || "SUBMITTED",
                            },
                          }
                        : null
                    );
                    reload();
                  }}
                />
              </div>
            )}

            {/* Registration Details Grid */}
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                Registration Input Details
              </h4>
              <KeyValues
                items={[
                  { k: "Full Name", v: selectedParticipant.user_name || "—" },
                  { k: "Registered Email", v: selectedParticipant.user_email },
                  { k: "Mobile Number", v: selectedParticipant.user_phone || "—" },
                  { k: "Parent / Guardian Phone", v: selectedParticipant.parent_phone_number ? `+91 ${selectedParticipant.parent_phone_number}` : "Not provided" },
                  { k: "Date of Birth", v: selectedParticipant.date_of_birth ? `${selectedParticipant.date_of_birth} ${selectedParticipant.age ? `(${selectedParticipant.age} years old)` : ""}` : "Not provided" },
                  { k: "Residential Address", v: selectedParticipant.address || "Not provided" },
                  { k: "Government ID Type", v: selectedParticipant.govt_id_type || "AADHAAR" },
                  { k: "Government ID Number", v: selectedParticipant.govt_id_number || "Checked physically by admin" },
                  { k: "Registration Ref", v: <span className="font-mono font-bold text-[var(--brand)]">{selectedParticipant.registration_reference}</span> },
                  { k: "Registered At", v: formatDate(selectedParticipant.registered_at, true) },
                  { k: "Payment Method", v: selectedParticipant.cash_payment || selectedParticipant.payment_method === "CASH" ? "Cash on Venue" : selectedParticipant.payment_method },
                  { k: "Fee Amount", v: formatINR(selectedParticipant.fee) },
                  { k: "Payment Status", v: <StatusBadge value={selectedParticipant.payment_status} /> },
                ]}
              />
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="danger"
                size="sm"
                loading={actionLoading === `remove-${selectedParticipant._id || selectedParticipant.registration_id}`}
                onClick={() =>
                  handleRemoveParticipant(
                    selectedParticipant._id || selectedParticipant.registration_id,
                    selectedParticipant.user_name,
                    selectedParticipant.user_email
                  )
                }
              >
                <Trash2 className="size-3.5" /> Remove Participant &amp; Leaderboard Data
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {confirmDialog}
    </div>
  );
}

function CompetitionRoundsPanel({ compId, compTitle }: { compId: string; compTitle?: string }) {
  const { push } = useToast();
  const { confirm, dialog: confirmDialog } = useConfirm();
  const [selectedRound, setSelectedRound] = useState<number>(1);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [advancingCount, setAdvancingCount] = useState<number>(20);
  const [advanceNotes, setAdvanceNotes] = useState<string>("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [configureModalOpen, setConfigureModalOpen] = useState(false);
  const [showUnscored, setShowUnscored] = useState(false);
  const [search, setSearch] = useState("");

  const { data: roundsData, loading: roundsLoading, reload: reloadRounds } = useResource(
    () => (!compId ? Promise.resolve(null) : competitionsApi.rounds(compId)),
    [compId]
  );

  // Real-time synchronization for rounds and advancement
  useRealtimeSubscription(
    compId ? [`competition:${compId}`, "admin:competitions", "global"] : ["admin:competitions", "global"],
    (evt) => {
      const data = evt.data || {};
      const targetCid = String(data.competition_id || evt.channel?.replace("competition:", "") || "");
      if (compId && targetCid && targetCid !== String(compId)) {
        return;
      }
      reloadRounds();
    },
    8000
  );

  const roundsList: any[] = useMemo(() => {
    return Array.isArray(roundsData?.rounds) && roundsData.rounds.length > 0
      ? roundsData.rounds
      : [
          { round_number: 1, name: "Round 1 - Preliminary Auditions", status: "ACTIVE", advancing_count: 20, is_final_round: false },
          { round_number: 2, name: "Round 2 - Semi-Finals", status: "UPCOMING", advancing_count: 5, is_final_round: false },
          { round_number: 3, name: "Round 3 - Grand Finale", status: "UPCOMING", advancing_count: null, is_final_round: true },
        ];
  }, [roundsData]);

  const [configRounds, setConfigRounds] = useState<any[]>(roundsList);

  const applyPreset = async (type: "3_stage" | "2_stage" | "1_stage", semiCutoff = 5, prelimCutoff = 20) => {
    setActionLoading(`preset-${type}`);
    try {
      let presets: any[] = [];
      if (type === "3_stage") {
        presets = [
          { round_number: 1, name: "Round 1 - Preliminary Auditions", status: "ACTIVE", advancing_count: prelimCutoff, is_final_round: false },
          { round_number: 2, name: "Round 2 - Semi-Finals", status: "UPCOMING", advancing_count: semiCutoff, is_final_round: false },
          { round_number: 3, name: "Round 3 - Grand Finale", status: "UPCOMING", advancing_count: null, is_final_round: true },
        ];
      } else if (type === "2_stage") {
        presets = [
          { round_number: 1, name: "Round 1 - Preliminary Auditions", status: "ACTIVE", advancing_count: semiCutoff || 10, is_final_round: false },
          { round_number: 2, name: "Round 2 - Grand Finale", status: "UPCOMING", advancing_count: null, is_final_round: true },
        ];
      } else {
        presets = [
          { round_number: 1, name: "Round 1 - Grand Finale (Direct)", status: "ACTIVE", advancing_count: null, is_final_round: true },
        ];
      }
      await competitionsApi.configureRounds(compId, presets);
      push("success", `Knockout stages configured! (${presets.length} rounds).`);
      reloadRounds();
      reloadLb();
    } catch (e: any) {
      push("error", e?.message || "Failed to configure preset stages.");
    } finally {
      setActionLoading(null);
    }
  };

  useEffect(() => {
    if (roundsData?.current_round) {
      setSelectedRound(roundsData.current_round);
    }
  }, [roundsData?.current_round]);

  useEffect(() => {
    if (Array.isArray(roundsData?.rounds) && roundsData.rounds.length > 0) {
      setConfigRounds(roundsData.rounds);
    }
  }, [roundsData?.rounds]);

  const { data: lbData, loading: lbLoading, reload: reloadLb } = useResource(
    () =>
      !compId
        ? Promise.resolve(null)
        : competitionsApi.roundLeaderboard(
            compId,
            selectedRound,
            selectedCategory === "ALL" ? undefined : selectedCategory
          ),
    [compId, selectedRound, selectedCategory]
  );

  // Real-time synchronization for scores, leaderboards, and results
  useRealtimeSubscription(
    compId ? [`competition:${compId}`, "admin:competitions", "global"] : ["admin:competitions", "global"],
    (evt) => {
      const data = evt.data || {};
      const targetCid = String(data.competition_id || evt.channel?.replace("competition:", "") || "");
      if (compId && targetCid && targetCid !== String(compId)) {
        return;
      }
      reloadRounds();
      reloadLb();
    },
    6000
  );

  const participantsList = Array.isArray(lbData?.leaderboard) ? lbData.leaderboard : [];
  const activeRoundConfig = roundsList.find((r) => r.round_number === selectedRound) || roundsList[0];
  const nextRoundNumber = selectedRound + 1;
  const nextRoundConfig = roundsList.find((r) => r.round_number === nextRoundNumber);
  const isFinalRound = !!activeRoundConfig?.is_final_round;

  useEffect(() => {
    if (activeRoundConfig?.advancing_count) {
      setAdvancingCount(activeRoundConfig.advancing_count);
    }
  }, [activeRoundConfig?.advancing_count]);

  const categories: string[] = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(lbData?.categories)) {
      lbData.categories.forEach((c: any) => c && set.add(String(c)));
    }
    participantsList.forEach((p: any) => {
      if (p.category) set.add(String(p.category));
    });
    return Array.from(set);
  }, [lbData?.categories, participantsList]);

  const hasAnyRoundScores = useMemo(
    () =>
      participantsList.some(
        (x: any) =>
          Number(x.judge_score || 0) > 0 ||
          Number(x.audience_votes || 0) > 0 ||
          Number(x.points ?? x.final_score ?? 0) > 0 ||
          Number(x.judge_score_count || 0) > 0
      ),
    [participantsList]
  );

  const filteredParticipants = useMemo(() => {
    let list = participantsList;
    if (selectedRound === 1 && !showUnscored) {
      list = list.filter(
        (p: any) =>
          Number(p.judge_score || 0) > 0 ||
          Number(p.audience_votes || 0) > 0 ||
          Number(p.points ?? p.final_score ?? 0) > 0 ||
          Number(p.judge_score_count || 0) > 0 ||
          p.round_status === "ELIMINATED"
      );
    }
    if (selectedCategory !== "ALL") {
      list = list.filter(
        (p: any) => (p.category || "General").trim().toLowerCase() === selectedCategory.trim().toLowerCase()
      );
    }
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (p: any) =>
        (p.name || "").toLowerCase().includes(q) ||
        (p.email || p.user_email || "").toLowerCase().includes(q) ||
        (p.registration_reference || "").toLowerCase().includes(q)
    );
  }, [participantsList, search, selectedCategory, selectedRound, showUnscored]);

  const handleSelectTopN = (count: number) => {
    const newSet = new Set<string>();
    filteredParticipants.slice(0, count).forEach((p: any) => {
      const id = p.registration_id || p.email || p.user_email;
      if (id) newSet.add(id);
    });
    setSelectedIds(newSet);
    push("info", `Selected top ${newSet.size} contestants for qualification.`);
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const copy = new Set(prev);
      if (copy.has(id)) copy.delete(id);
      else copy.add(id);
      return copy;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === filteredParticipants.length) {
      setSelectedIds(new Set());
    } else {
      const newSet = new Set<string>();
      filteredParticipants.forEach((p: any) => {
        const id = p.registration_id || p.email || p.user_email;
        if (id) newSet.add(id);
      });
      setSelectedIds(newSet);
    }
  };

  const handleSetActiveRound = async (rNum: number) => {
    setActionLoading(`set-${rNum}`);
    try {
      await competitionsApi.setActiveRound(compId, rNum);
      push("success", `Stage ${rNum} is now the ACTIVE competition round.`);
      reloadRounds();
      reloadLb();
    } catch (e: any) {
      push("error", e?.message || "Failed to set active round.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleAdvance = async () => {
    setActionLoading("advance");
    try {
      const payload: any = {
        notes: advanceNotes.trim() || undefined,
      };

      if (selectedIds.size > 0) {
        payload.contestant_ids = Array.from(selectedIds);
      } else {
        payload.advancing_count = Number(advancingCount) || 10;
      }

      const res = await competitionsApi.advanceRound(compId, selectedRound, payload);
      push(
        "success",
        `🎉 Successfully advanced ${res?.advanced_count ?? selectedIds.size ?? advancingCount} contestants to Round ${res?.next_round ?? nextRoundNumber}!`
      );
      setSelectedIds(new Set());
      reloadRounds();
      reloadLb();
    } catch (e: any) {
      push("error", e?.message || "Failed to advance contestants.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveConfig = async () => {
    setActionLoading("save-config");
    try {
      await competitionsApi.configureRounds(compId, configRounds);
      push("success", "Knockout stages and round configuration saved successfully!");
      setConfigureModalOpen(false);
      reloadRounds();
      reloadLb();
    } catch (e: any) {
      push("error", e?.message || "Failed to save rounds configuration.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleResetRoundsSection = async () => {
    const ok = await confirm(
      `Reset Rounds, Stages & Scores for ${compTitle || "this competition"}?`,
      "This clears knockout round progressions, live stage attendance, judge scores, votes, and results back to Round 1 while keeping registered participants.",
      true
    );
    if (!ok) return;
    setActionLoading("reset-rounds");
    try {
      await competitionsApi.resetData(compId, false);
      setSelectedIds(new Set());
      push("success", "Rounds, stage progressions, and scores reset to Round 1.");
      reloadRounds();
      reloadLb();
    } catch (e: any) {
      push("error", e?.message || "Failed to reset rounds and scores.");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ── Top Knockout Pipeline Banner ── */}
      <div className="rounded-2xl border border-[var(--border)] bg-gradient-to-r from-[var(--surface-2)] via-[var(--surface)] to-[var(--surface-2)] p-5 shadow-sm flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-amber-500/15 text-amber-400">
              <Layers className="size-5" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-[var(--fg)] flex items-center gap-2">
                <span>Knockout Stages &amp; Progression</span>
                <span className="rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-black text-amber-300">
                  Current: Round {roundsData?.current_round ?? 1}
                </span>
              </h3>
              <p className="text-xs text-[var(--fg-muted)]">
                Manage preliminary auditions, advance top performers into semi-finals, and crown the final champions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 bg-[var(--surface-2)] p-1 rounded-xl border border-[var(--border)]">
              <span className="text-[10px] font-bold text-[var(--fg-subtle)] px-1.5 uppercase tracking-wider">Presets:</span>
              <button
                type="button"
                disabled={!!actionLoading}
                onClick={() => applyPreset("3_stage", 3, 10)}
                className="cursor-pointer text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[var(--surface)] hover:bg-amber-500/20 text-amber-300 transition-all border border-amber-500/30 font-mono"
                title="Exact 3 Stages: Prelims (Top 10 Advance) -> Semi-Final (Top 3 Advance) -> Grand Finale"
              >
                3 Stages (Top 10 Semi ➔ Top 3 Final)
              </button>
              <button
                type="button"
                disabled={!!actionLoading}
                onClick={() => applyPreset("3_stage", 5, 20)}
                className="cursor-pointer text-[11px] font-bold px-2 py-1 rounded-lg bg-[var(--surface)] hover:bg-amber-500/20 text-amber-300 transition-all border border-amber-500/30"
                title="3 Rounds: Prelims (Top 20) -> Semi-Final (Top 5 to Grand Finale) -> Grand Finale"
              >
                3 Stages (Top 20 ➔ Top 5)
              </button>
              <button
                type="button"
                disabled={!!actionLoading}
                onClick={() => applyPreset("2_stage", 10)}
                className="cursor-pointer text-[11px] font-bold px-2 py-1 rounded-lg bg-[var(--surface)] hover:bg-sky-500/20 text-sky-300 transition-all border border-sky-500/30"
                title="2 Rounds: Prelims (Top 10) -> Grand Finale"
              >
                2 Rounds (Prelims ➔ Final)
              </button>
              <button
                type="button"
                disabled={!!actionLoading}
                onClick={() => applyPreset("1_stage")}
                className="cursor-pointer text-[11px] font-bold px-2 py-1 rounded-lg bg-[var(--surface)] hover:bg-emerald-500/20 text-emerald-300 transition-all border border-emerald-500/30"
                title="1 Round: Direct Grand Finale"
              >
                1 Round (Direct Final)
              </button>
            </div>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setConfigRounds(roundsList);
                setConfigureModalOpen(true);
              }}
              className="text-xs border-[var(--border)]"
            >
              <Settings className="size-3.5 mr-1.5" /> Configure Stages
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={handleResetRoundsSection}
              loading={actionLoading === "reset-rounds"}
              disabled={!!actionLoading}
              className="text-xs font-bold"
              title="Reset knockout progression, stage & scores back to Round 1"
            >
              <RotateCcw className="size-3.5 mr-1.5" /> Reset Rounds
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                reloadRounds();
                reloadLb();
              }}
              loading={roundsLoading || lbLoading}
              className="text-xs border-[var(--border)]"
            >
              <RotateCcw className="size-3.5 mr-1.5" /> Refresh
            </Button>
          </div>
        </div>

        {/* Stages Pipeline Visualizer */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {roundsList.map((rd: any) => {
            const isCurrentActive = rd.round_number === (roundsData?.current_round ?? 1);
            const isSelected = rd.round_number === selectedRound;
            const isCompleted = rd.status === "COMPLETED";

            return (
              <div
                key={rd.round_number}
                onClick={() => setSelectedRound(rd.round_number)}
                className={cn(
                  "cursor-pointer rounded-xl p-3.5 border transition-all relative flex flex-col justify-between gap-2.5",
                  isSelected
                    ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/30 shadow-md"
                    : "border-[var(--border)] bg-[var(--surface-2)]/60 hover:border-[var(--border-strong)]"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-[var(--fg)]">
                    {rd.name || `Round ${rd.round_number}`}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase",
                      isCurrentActive
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse"
                        : isCompleted
                        ? "bg-slate-500/20 text-slate-300 border border-slate-500/30"
                        : "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                    )}
                  >
                    {isCurrentActive ? "Active Stage" : isCompleted ? "Completed" : "Upcoming"}
                  </span>
                </div>

                {rd.description && (
                  <p className="line-clamp-1 text-[11.5px] text-[var(--fg-muted)]">{rd.description}</p>
                )}

                <div className="flex items-center justify-between text-[11px] font-medium pt-1 border-t border-[var(--border)]/60">
                  <span className="text-amber-400 font-bold">
                    {rd.is_final_round
                      ? "👑 Championship Final"
                      : rd.advancing_count
                      ? `Top ${rd.advancing_count} Advance`
                      : "Qualifying Stage"}
                  </span>

                  {!isCurrentActive && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSetActiveRound(rd.round_number);
                      }}
                      disabled={!!actionLoading}
                      className="cursor-pointer text-[10.5px] font-bold text-amber-300 hover:text-white underline decoration-amber-400/50"
                    >
                      Set Active
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Round Advancing Action Box (Only if not final round) ── */}
      {!isFinalRound && (
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-[var(--surface-2)] to-amber-500/10 p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-sm font-bold text-amber-300 flex items-center gap-2">
                <Sparkles className="size-4 text-amber-400" />
                <span>Advance Qualifiers to Round {nextRoundNumber} {nextRoundConfig?.name ? `(${nextRoundConfig.name})` : ""}</span>
              </h4>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                Eligible qualifiers advance to the next round with their status set to <strong className="text-emerald-400">QUALIFIED</strong>. 
                Non-qualifiers will be permanently marked <strong className="text-rose-400">ELIMINATED</strong>.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--fg-muted)]">Quick select:</span>
              <button
                type="button"
                onClick={() => handleSelectTopN(5)}
                className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold hover:border-amber-400 text-amber-300"
              >
                Top 5
              </button>
              <button
                type="button"
                onClick={() => handleSelectTopN(10)}
                className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold hover:border-amber-400 text-amber-300"
              >
                Top 10
              </button>
              <button
                type="button"
                onClick={() => handleSelectTopN(20)}
                className="cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs font-bold hover:border-amber-400 text-amber-300"
              >
                Top 20
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                Advancing Quota (Top N Cutoff)
              </label>
              <input
                type="number"
                min="1"
                max={participantsList.length || 100}
                value={advancingCount}
                onChange={(e) => setAdvancingCount(Math.max(1, parseInt(e.target.value) || 1))}
                className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs font-bold text-[var(--fg)] outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                Progression Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Top performers advanced from prelims"
                value={advanceNotes}
                onChange={(e) => setAdvanceNotes(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-xs text-[var(--fg)] outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <Button
                onClick={handleAdvance}
                loading={actionLoading === "advance"}
                disabled={participantsList.length === 0}
                className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-xs py-2 shadow-lg shadow-amber-500/25"
              >
                <ArrowRight className="size-4 mr-1.5" />
                {selectedIds.size > 0
                  ? `Advance ${selectedIds.size} Selected Contestants ➔`
                  : `Advance Top ${advancingCount} Contestants ➔`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Round Leaderboard & Standings Table ── */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-black uppercase tracking-wider text-[var(--fg)] flex items-center gap-1.5">
              <Trophy className="size-3.5 text-amber-400" />
              <span>Round {selectedRound} Standings &amp; Shortlist</span>
            </span>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 ml-2">
              <button
                type="button"
                onClick={() => setSelectedCategory("ALL")}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold transition-all",
                  selectedCategory === "ALL"
                    ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                    : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-white"
                )}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold transition-all",
                    selectedCategory === cat
                      ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                      : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-white"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-48">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search contestant…"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="button"
              onClick={handleSelectAll}
              className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-[var(--fg-muted)] hover:text-white"
            >
              {selectedIds.size === filteredParticipants.length ? "Deselect All" : "Select All"}
            </button>
          </div>
        </div>

        {/* Table */}
        {lbLoading ? (
          <Loading rows={4} />
        ) : filteredParticipants.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--fg-muted)] flex flex-col items-center gap-3">
            <p>
              No scored performances or votes recorded for Round {selectedRound} yet.
              {selectedRound === 1 && participantsList.length > 0 && !showUnscored
                ? ` (${participantsList.length} registered participants are waiting to be scored.)`
                : ""}
            </p>
            {selectedRound === 1 && participantsList.length > 0 && (
              <button
                type="button"
                onClick={() => setShowUnscored((v) => !v)}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-amber-300 hover:border-amber-400"
              >
                {showUnscored ? "Hide Unscored Registered" : `Show Unscored Registered (${participantsList.length})`}
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <label className="flex w-fit cursor-pointer items-center gap-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                <input
                  type="checkbox"
                  checked={selectedIds.size > 0 && selectedIds.size === filteredParticipants.length}
                  onChange={handleSelectAll}
                  className="rounded accent-amber-500"
                />
                Select all {filteredParticipants.length}
              </label>
              {selectedRound === 1 && showUnscored && (
                <button
                  type="button"
                  onClick={() => setShowUnscored(false)}
                  className="cursor-pointer text-[11px] font-semibold text-[var(--fg-muted)] hover:text-white underline"
                >
                  Hide unscored contestants
                </button>
              )}
            </div>

            {filteredParticipants.map((p: any, idx: number) => {
              const id = p.registration_id || p.email || p.user_email;
              const isChecked = selectedIds.has(id);
              const isAdvancingZone = hasAnyRoundScores && !isFinalRound && idx < advancingCount;
              const displayRank = selectedCategory !== "ALL" ? (idx + 1) : (p.rank ?? (idx + 1));

              return (
                <RoundStandingCard
                  key={id || idx}
                  p={p}
                  isChecked={isChecked}
                  isAdvancingZone={isAdvancingZone}
                  displayRank={displayRank}
                  hasScores={hasAnyRoundScores}
                  onToggle={() => handleToggleSelect(id)}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* ── Configure Rounds Modal ── */}
      {configureModalOpen && (
        <Modal
          open={configureModalOpen}
          onClose={() => setConfigureModalOpen(false)}
          title="Configure Knockout Stages (Prelims → Semifinal → Final)"
          subtitle="Customize the competition stages, advancing quotas, and championship round."
          size="2xl"
        >
          <div className="flex flex-col gap-4">
            <p className="text-xs text-[var(--fg-muted)]">
              Specify the progression lifecycle. Contestants will battle round-by-round until the Grand Finale champion is crowned!
            </p>

            <div className="flex flex-col gap-3">
              {configRounds.map((r: any, idx: number) => (
                <div key={idx} className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-400 uppercase tracking-wide">
                      Stage {idx + 1}
                    </span>
                    {configRounds.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setConfigRounds(configRounds.filter((_, i) => i !== idx))}
                        className="text-xs font-semibold text-rose-400 hover:text-rose-300"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Stage Name">
                      {(p) => (
                        <Input
                          {...p}
                          value={r.name || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setConfigRounds(configRounds.map((item, i) => i === idx ? { ...item, name: val } : item));
                          }}
                        />
                      )}
                    </Field>

                    <Field label="Advancing Cutoff (Top N to Advance)">
                      {(p) => (
                        <Input
                          {...p}
                          type="number"
                          placeholder={idx === configRounds.length - 1 ? "None (Final Round)" : "e.g. 20"}
                          value={r.advancing_count ?? ""}
                          onChange={(e) => {
                            const val = e.target.value ? parseInt(e.target.value) : null;
                            setConfigRounds(configRounds.map((item, i) => i === idx ? { ...item, advancing_count: val } : item));
                          }}
                        />
                      )}
                    </Field>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id={`is_final_${idx}`}
                      checked={!!r.is_final_round}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setConfigRounds(configRounds.map((item, i) => i === idx ? { ...item, is_final_round: checked } : item));
                      }}
                      className="rounded accent-amber-500"
                    />
                    <label htmlFor={`is_final_${idx}`} className="text-xs font-medium text-[var(--fg-muted)]">
                      Is Grand Finale (Final Championship Round)
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const nextNum = configRounds.length + 1;
                setConfigRounds([
                  ...configRounds,
                  {
                    round_number: nextNum,
                    name: `Round ${nextNum}`,
                    status: "UPCOMING",
                    advancing_count: null,
                    is_final_round: true,
                  },
                ]);
              }}
              className="text-xs border-dashed"
            >
              <Plus className="size-3.5 mr-1.5" /> Add Another Stage
            </Button>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <Button size="sm" variant="secondary" onClick={() => setConfigureModalOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveConfig}
                loading={actionLoading === "save-config"}
                className="bg-amber-600 hover:bg-amber-500 text-white font-bold"
              >
                Save Stages Configuration
              </Button>
            </div>
          </div>
        </Modal>
      )}
      {confirmDialog}
    </div>
  );
}

function CompetitionResultsAdminPanel({
  compId,
  comp,
  onAction,
}: {
  compId: string;
  comp: any;
  onAction: (label: string, fn: () => Promise<any>, reload: () => void, confirmText?: string) => void;
}) {
  const { push } = useToast();
  const [selectedRound, setSelectedRound] = useState<number>(1);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [showUnscored, setShowUnscored] = useState<boolean>(false);
  const [search, setSearch] = useState("");
  const [inspectParticipant, setInspectParticipant] = useState<any | null>(null);

  const [isScoresPublic, setIsScoresPublic] = useState<boolean>(
    Boolean(comp?.score_visible_for_public || comp?.results_published || comp?.result_status === "PUBLISHED")
  );
  const [scoreToggleBusy, setScoreToggleBusy] = useState(false);

  useEffect(() => {
    if (comp) {
      setIsScoresPublic(Boolean(comp.score_visible_for_public || comp.results_published || comp.result_status === "PUBLISHED"));
    }
  }, [comp]);

  const handleTogglePublicScores = async () => {
    setScoreToggleBusy(true);
    const nextVal = !isScoresPublic;
    try {
      await competitionsApi.togglePublicScores(compId, nextVal);
      setIsScoresPublic(nextVal);
      push("success", `Public scores visibility is now ${nextVal ? "ON (Public Leaderboard Unlocked)" : "OFF (Scores Private to Contestants)"}`);
    } catch (e: any) {
      push("error", e?.message || "Failed to update score visibility.");
    } finally {
      setScoreToggleBusy(false);
    }
  };

  const { data: roundsData, reload: reloadRounds } = useResource(
    () => (!compId ? Promise.resolve(null) : competitionsApi.rounds(compId)),
    [compId]
  );

  const roundsList: any[] = useMemo(() => {
    return Array.isArray(roundsData?.rounds) && roundsData.rounds.length > 0
      ? roundsData.rounds
      : [
          { round_number: 1, name: "Round 1 - Preliminary Auditions", status: "ACTIVE", is_final_round: false },
          { round_number: 2, name: "Round 2 - Semi-Finals", status: "UPCOMING", is_final_round: false },
          { round_number: 3, name: "Round 3 - Grand Finale", status: "UPCOMING", is_final_round: true },
        ];
  }, [roundsData]);

  useEffect(() => {
    if (roundsData?.current_round) {
      setSelectedRound(roundsData.current_round);
    }
  }, [roundsData?.current_round]);

  const { data: lbData, loading: lbLoading, reload: reloadLb } = useResource(
    () =>
      !compId
        ? Promise.resolve(null)
        : competitionsApi.roundLeaderboard(
            compId,
            selectedRound,
            selectedCategory === "ALL" ? undefined : selectedCategory
          ),
    [compId, selectedRound, selectedCategory]
  );

  // Real-time synchronization for scores, leaderboards, and results
  useRealtimeSubscription(
    compId ? [`competition:${compId}`, "admin:competitions", "global"] : ["admin:competitions", "global"],
    (evt) => {
      const data = evt.data || {};
      const targetCid = String(data.competition_id || evt.channel?.replace("competition:", "") || "");
      if (compId && targetCid && targetCid !== String(compId)) {
        return;
      }
      reloadRounds();
      reloadLb();
    },
    6000
  );

  const activeRoundConfig = roundsList.find((r) => r.round_number === selectedRound) || roundsList[0];
  const participantsList: any[] = Array.isArray(lbData?.leaderboard) ? lbData.leaderboard : [];

  const categories: string[] = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(lbData?.categories)) {
      lbData.categories.forEach((c: any) => c && set.add(String(c).trim()));
    }
    if (Array.isArray(comp?.categories)) {
      comp.categories.forEach((c: any) => {
        const name = typeof c === "string" ? c : c?.name;
        if (name) set.add(String(name).trim());
      });
    }
    participantsList.forEach((p: any) => {
      if (p.category) set.add(String(p.category).trim());
    });
    return Array.from(set);
  }, [lbData?.categories, comp?.categories, participantsList]);

  const filteredParticipants = useMemo(() => {
    let list = participantsList;
    if (selectedCategory !== "ALL") {
      const cClean = selectedCategory.trim().toLowerCase();
      const catLbs = lbData?.category_leaderboards || {};
      const precalcKey = Object.keys(catLbs).find((k) => k.trim().toLowerCase() === cClean);
      if (precalcKey && Array.isArray(catLbs[precalcKey]) && catLbs[precalcKey].length > 0) {
        list = catLbs[precalcKey];
      } else {
        list = participantsList.filter(
          (p: any) => (p.category || "General").trim().toLowerCase() === cClean
        );
      }
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p: any) =>
          (p.name || "").toLowerCase().includes(q) ||
          (p.email || p.user_email || "").toLowerCase().includes(q) ||
          (p.registration_reference || "").toLowerCase().includes(q)
      );
    }

    const sorted = [...list].sort((a: any, b: any) => {
      const aPts = Number(a.final_score ?? a.points ?? a.total_score ?? a.judge_score ?? a.audience_votes ?? 0);
      const bPts = Number(b.final_score ?? b.points ?? b.total_score ?? b.judge_score ?? b.audience_votes ?? 0);
      if (bPts !== aPts) return bPts - aPts;
      return Number(b.judge_score ?? 0) - Number(a.judge_score ?? 0);
    });

    return sorted.map((p, idx) => {
      const hasAudienceVotes = Number(p.audience_votes || 0) > 0;
      const effScore = (!hasAudienceVotes && p.judge_score != null)
        ? p.judge_score
        : (p.final_score ?? p.points ?? p.total_score ?? p.score ?? p.judge_score ?? p.audience_votes ?? 0);
      return {
        ...p,
        displayRank: selectedCategory !== "ALL" ? (idx + 1) : (p.rank ?? (idx + 1)),
        effectiveScore: effScore,
      };
    });
  }, [participantsList, search, selectedCategory, lbData?.category_leaderboards]);

  const rawParticipants = filteredParticipants;
  const hasAnyScoresOrVotes = useMemo(
    () =>
      filteredParticipants.some(
        (p: any) =>
          Number(p.effectiveScore || 0) > 0 ||
          Number(p.judge_score || 0) > 0 ||
          Number(p.audience_votes || 0) > 0 ||
          Number(p.judge_score_count || 0) > 0
      ),
    [filteredParticipants]
  );

  const visibleResultParticipants = useMemo(() => {
    if (showUnscored) return rawParticipants;
    return rawParticipants.filter(
      (p: any) =>
        Number(p.effectiveScore || 0) > 0 ||
        Number(p.judge_score || 0) > 0 ||
        Number(p.audience_votes || 0) > 0 ||
        Number(p.judge_score_count || 0) > 0
    );
  }, [rawParticipants, showUnscored]);

  const top3 = hasAnyScoresOrVotes ? visibleResultParticipants.slice(0, 3) : [];
  const publicResultsUrl = `https://upgradetalentsindia.in/leaderboard?competition=${compId}`;

  return (
    <div className="flex flex-col gap-6 text-xs">
      {/* ── Top Header Controls ── */}
      <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/15 via-[var(--surface-2)] to-amber-500/10 p-5 shadow-sm flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 shadow-inner">
              <Trophy className="size-6 text-amber-400" />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <span>Official Results &amp; Certified Leaderboard</span>
                </h3>
                <span className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider ${
                  isScoresPublic
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                }`}>
                  {isScoresPublic ? "Live Public Results: ON" : "Public Results: OFF (Private)"}
                </span>
                <span className="rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30 px-2 py-0.5 text-[10.5px] font-semibold">
                  Stage: {activeRoundConfig?.name || `Round ${selectedRound}`}
                </span>
              </div>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                {comp?.judge_scoring_enabled === false
                  ? `Official public-vote rankings and category-wise winners (no judges) for “${comp?.title || "Competition"}”.`
                  : `Authoritative multi-round scores, judging evaluations, and category-wise champions for “${comp?.title || "Competition"}”.`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={isScoresPublic ? "secondary" : "primary"}
              loading={scoreToggleBusy}
              onClick={handleTogglePublicScores}
              className="text-xs font-bold"
              title="Toggle public visibility of scores and winners"
            >
              {isScoresPublic ? (
                <>
                  <EyeOff className="size-3.5 mr-1" /> Hide From Public
                </>
              ) : (
                <>
                  <Eye className="size-3.5 mr-1" /> Make Scores Public
                </>
              )}
            </Button>

            {isScoresPublic ? (
              <Button
                size="sm"
                variant="danger"
                loading={scoreToggleBusy}
                onClick={() => onAction(
                  "Unpublish final results",
                  () => competitionsApi.togglePublicScores(compId, false),
                  () => { setIsScoresPublic(false); reloadLb(); reloadRounds(); },
                  "Hide the published official results and leaderboard from the public website?"
                )}
                className="font-bold text-xs"
                title="Turn off published official results"
              >
                <EyeOff className="size-3.5 mr-1" /> Unpublish Final Results
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onAction(
                  "Publish final results",
                  () =>
                    comp?.judge_scoring_enabled === false && comp?.audience_voting_enabled
                      ? competitionsApi.finalizeByVotes(compId, {
                          top_n_winners: 3,
                          publish_results: true,
                          close_voting: true,
                        })
                      : competitionsApi.publishResults(compId),
                  () => { setIsScoresPublic(true); reloadLb(); reloadRounds(); },
                  comp?.judge_scoring_enabled === false
                    ? "Close public voting, compute fresh vote-based rankings, and publish the official category-wise leaderboard?"
                    : "Are you sure you want to publish official results and notify contestants?"
                )}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                title="Publish official final results"
              >
                <Send className="size-3.5 mr-1" /> Publish Final Results
              </Button>
            )}

            {comp?.audience_voting_enabled && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onAction(
                  "Finalize winners by votes",
                  () => competitionsApi.finalizeByVotes(compId, { top_n_winners: 3, publish_results: true, close_voting: true }),
                  () => { setIsScoresPublic(true); reloadLb(); reloadRounds(); },
                  "Close audience voting, rank contestants strictly by votes, and publish the Top 3 winners publicly?"
                )}
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
                title="Close voting and select Top 3 winners by vote tally"
              >
                <Trophy className="size-3.5 mr-1" /> Pick Winners by Votes
              </Button>
            )}

            <Button
              size="sm"
              variant="ghost"
              href={publicResultsUrl}
              target="_blank"
              className="text-sky-400 hover:text-sky-300 text-xs border border-sky-500/20"
              title="Open public results page in new tab"
            >
              <ExternalLink className="size-3.5 mr-1" /> View Public Page
            </Button>

            <Button
              size="sm"
              variant="danger"
              onClick={() => onAction(
                "Reset results & scores",
                () => competitionsApi.resetData(compId, false),
                () => { setIsScoresPublic(false); reloadLb(); reloadRounds(); },
                "Are you sure you want to reset all official results, judge scores, votes, stage progression & attendance back to 0? Registered participants stay intact."
              )}
              className="text-xs font-bold"
              title="Reset official results, scores, votes & stage progression"
            >
              <RotateCcw className="size-3.5 mr-1" /> Reset Results
            </Button>

            <button
              type="button"
              onClick={() => { reloadLb(); reloadRounds(); }}
              className="grid size-8 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-white transition-colors"
              title="Refresh live scores"
            >
              <RefreshCw className="size-3.5" />
            </button>
          </div>
        </div>

        {/* ── Round / Tournament Stage Selector ── */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border)]/60">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] mr-1 shrink-0">
            Select Stage:
          </span>
          {roundsList.map((rd: any) => {
            const isSel = selectedRound === rd.round_number;
            const isLive = rd.round_number === (roundsData?.current_round ?? 1);
            return (
              <button
                key={rd.round_number}
                type="button"
                onClick={() => setSelectedRound(rd.round_number)}
                className={cn(
                  "cursor-pointer flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all",
                  isSel
                    ? "border-amber-400 bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/25 ring-2 ring-amber-400/40"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-white"
                )}
              >
                <span>{rd.name || `Round ${rd.round_number}`}</span>
                {rd.is_final_round ? (
                  <span className={cn("rounded-full px-1.5 py-0.2 text-[9px] font-black", isSel ? "bg-slate-950 text-amber-300" : "bg-yellow-500/20 text-yellow-300 border border-yellow-500/30")}>
                    👑 Final
                  </span>
                ) : isLive ? (
                  <span className={cn("rounded-full px-1.5 py-0.2 text-[9px] font-extrabold", isSel ? "bg-slate-950 text-emerald-300" : "bg-emerald-500/20 text-emerald-300 animate-pulse border border-emerald-500/30")}>
                    Active Stage
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Category Filter Pills Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-muted)] mr-1.5 flex items-center gap-1">
            <Filter className="size-3 text-amber-400" /> Category:
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={cn(
              "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-all",
              selectedCategory === "ALL"
                ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-white"
            )}
          >
            All Categories ({participantsList.length})
          </button>
          {categories.map((cat) => {
            const count = participantsList.filter(
              (p) => (p.category || "General").trim().toLowerCase() === cat.trim().toLowerCase()
            ).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition-all",
                  selectedCategory === cat
                    ? "bg-amber-500 text-slate-950 font-black shadow-sm"
                    : "border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-muted)] hover:text-white"
                )}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-48">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contestant…"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs outline-none focus:border-amber-400 text-white"
          />
        </div>
      </div>

      {/* ── Top 3 Winners Podium Cards (only shown once scores or votes exist) ── */}
      {!lbLoading && filteredParticipants.length > 0 && !hasAnyScoresOrVotes && (
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] px-5 py-4 flex items-center gap-3 text-xs">
          <Trophy className="size-5 shrink-0 text-amber-400" />
          <div>
            <p className="font-bold text-amber-200">No Judge Scores or Votes Recorded Yet</p>
            <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
              All {filteredParticipants.length} registered contestants are currently at 0 points. The winners podium (Champion, 1st Runner-Up, 2nd Runner-Up) will appear automatically once judging scores or audience votes are recorded.
            </p>
          </div>
        </div>
      )}
      {top3.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          {/* 🥈 2nd Place */}
          {top3[1] && (
            <div className="rounded-2xl border border-slate-400/40 bg-gradient-to-b from-slate-400/10 via-[var(--surface)] to-[var(--surface)] p-4 text-center shadow-md flex flex-col justify-between h-[230px]">
              <div>
                <div className="flex items-center justify-between">
                  <span className="grid size-7 place-items-center rounded-full bg-slate-300 text-slate-900 font-display font-black text-xs shadow-sm">
                    2
                  </span>
                  <span className="rounded-full bg-slate-400/15 border border-slate-400/30 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                    🥈 1st Runner-Up
                  </span>
                </div>
                <div className="mt-3 flex flex-col items-center">
                  <div className="relative size-14 rounded-full border-2 border-slate-400 overflow-hidden bg-[var(--surface-3)]">
                    {top3[1].profile_photo || top3[1].avatar ? (
                      <img src={top3[1].profile_photo || top3[1].avatar} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
                    ) : (
                      <div className="size-full grid place-items-center text-slate-300 font-bold text-sm">
                        {(top3[1].name || "U")[0]}
                      </div>
                    )}
                  </div>
                  <h4 className="mt-2 font-bold text-white text-sm line-clamp-1 flex items-center gap-1">
                    <span>{top3[1].name || "Contestant"}</span>
                    {top3[1].is_verified && <VerifiedBadge size="xs" />}
                  </h4>
                  <span className="rounded-full bg-violet-500/15 px-2 py-0.2 text-[9.5px] font-semibold text-violet-300 mt-0.5">
                    {top3[1].category || "General"}
                  </span>
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-slate-400/25 bg-slate-500/10 p-2">
                <p className="font-display text-xl font-bold text-slate-200">{top3[1].effectiveScore}</p>
                <div className="mt-1 flex justify-around text-[10.5px] text-[var(--fg-muted)]">
                  <span>Judge: <strong className="text-white">{top3[1].judge_score ?? 0}</strong></span>
                  <span>Votes: <strong className="text-white">{top3[1].audience_votes ?? 0}</strong></span>
                </div>
              </div>
            </div>
          )}

          {/* 🥇 1st Place (Champion) */}
          {top3[0] && (
            <div className="rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-amber-500/20 via-[var(--surface-2)] to-[var(--surface)] p-5 text-center shadow-xl shadow-amber-500/15 flex flex-col justify-between h-[260px] md:-translate-y-2 relative z-10">
              <div>
                <div className="flex items-center justify-between">
                  <span className="grid size-8 place-items-center rounded-full bg-amber-400 text-slate-950 font-display font-black text-sm shadow-md ring-2 ring-amber-300">
                    1
                  </span>
                  <span className="rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider text-slate-950 shadow-sm flex items-center gap-1">
                    <Crown className="size-3 fill-current" /> 🥇 Champion
                  </span>
                </div>
                <div className="mt-2 flex flex-col items-center">
                  <div className="relative size-16 rounded-full border-3 border-amber-400 overflow-hidden bg-amber-500/20 ring-4 ring-amber-400/30 shadow-lg">
                    {top3[0].profile_photo || top3[0].avatar ? (
                      <img src={top3[0].profile_photo || top3[0].avatar} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
                    ) : (
                      <div className="size-full grid place-items-center text-amber-300 font-black text-base">
                        {(top3[0].name || "U")[0]}
                      </div>
                    )}
                  </div>
                  <h4 className="mt-2 font-display font-black text-white text-base line-clamp-1 flex items-center gap-1">
                    <span>{top3[0].name || "Contestant"}</span>
                    {top3[0].is_verified && <VerifiedBadge size="xs" />}
                  </h4>
                  <span className="rounded-full bg-violet-500/20 border border-violet-500/40 px-2.5 py-0.5 text-[10px] font-bold text-violet-300 mt-0.5">
                    {top3[0].category || "General"}
                  </span>
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/15 p-2.5">
                <p className="font-display text-2xl font-black text-amber-300">{top3[0].effectiveScore}</p>
                <div className="mt-1 flex justify-around text-[11px] text-[var(--fg-muted)]">
                  <span>Judge: <strong className="text-amber-200">{top3[0].judge_score ?? 0}</strong></span>
                  <span>Votes: <strong className="text-amber-200">{top3[0].audience_votes ?? 0}</strong></span>
                </div>
              </div>
            </div>
          )}

          {/* 🥉 3rd Place */}
          {top3[2] && (
            <div className="rounded-2xl border border-amber-700/50 bg-gradient-to-b from-amber-700/15 via-[var(--surface)] to-[var(--surface)] p-4 text-center shadow-md flex flex-col justify-between h-[230px]">
              <div>
                <div className="flex items-center justify-between">
                  <span className="grid size-7 place-items-center rounded-full bg-amber-700 text-amber-100 font-display font-black text-xs shadow-sm">
                    3
                  </span>
                  <span className="rounded-full bg-amber-700/20 border border-amber-700/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    🥉 2nd Runner-Up
                  </span>
                </div>
                <div className="mt-3 flex flex-col items-center">
                  <div className="relative size-14 rounded-full border-2 border-amber-700 overflow-hidden bg-[var(--surface-3)]">
                    {top3[2].profile_photo || top3[2].avatar ? (
                      <img src={top3[2].profile_photo || top3[2].avatar} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
                    ) : (
                      <div className="size-full grid place-items-center text-amber-200 font-bold text-sm">
                        {(top3[2].name || "U")[0]}
                      </div>
                    )}
                  </div>
                  <h4 className="mt-2 font-bold text-white text-sm line-clamp-1 flex items-center gap-1">
                    <span>{top3[2].name || "Contestant"}</span>
                    {top3[2].is_verified && <VerifiedBadge size="xs" />}
                  </h4>
                  <span className="rounded-full bg-violet-500/15 px-2 py-0.2 text-[9.5px] font-semibold text-violet-300 mt-0.5">
                    {top3[2].category || "General"}
                  </span>
                </div>
              </div>
              <div className="mt-3 rounded-xl border border-amber-700/30 bg-amber-700/10 p-2">
                <p className="font-display text-xl font-bold text-amber-300">{top3[2].effectiveScore}</p>
                <div className="mt-1 flex justify-around text-[10.5px] text-[var(--fg-muted)]">
                  <span>Judge: <strong className="text-white">{top3[2].judge_score ?? 0}</strong></span>
                  <span>Votes: <strong className="text-white">{top3[2].audience_votes ?? 0}</strong></span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Official Standings & Judges Breakdown Table ── */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
            <Award className="size-4 text-amber-400" />
            <span>
              {selectedCategory === "ALL" ? "Overall Standings" : `${selectedCategory} Division Standings`} • Round {selectedRound}
            </span>
          </h4>
          <span className="text-xs text-[var(--fg-muted)]">
            {hasAnyScoresOrVotes
              ? `Total ${visibleResultParticipants.length} contestants ranked`
              : `Total 0 scored (${filteredParticipants.length} registered)`}
          </span>
        </div>

        {lbLoading ? (
          <Loading rows={4} />
        ) : visibleResultParticipants.length === 0 ? (
          <div className="py-10 text-center text-xs text-[var(--fg-muted)] flex flex-col items-center gap-3">
            <p>
              No contestants or judge scores recorded for Stage {selectedRound} in {selectedCategory === "ALL" ? "any category" : `category "${selectedCategory}"`}.
            </p>
            {filteredParticipants.length > 0 && (
              <button
                type="button"
                onClick={() => setShowUnscored(true)}
                className="cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-semibold text-amber-300 hover:border-amber-400"
              >
                Show Unscored Registered ({filteredParticipants.length})
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {!hasAnyScoresOrVotes && showUnscored && (
              <div className="flex justify-end px-1">
                <button
                  type="button"
                  onClick={() => setShowUnscored(false)}
                  className="cursor-pointer text-[11px] font-semibold text-[var(--fg-muted)] hover:text-white underline"
                >
                  Hide unscored contestants
                </button>
              </div>
            )}
            {visibleResultParticipants.map((p: any, idx: number) => {
              return (
                <ResultStandingCard
                  key={p.registration_id || p.email || p.user_email || idx}
                  p={p}
                  rank={p.displayRank}
                  hasScores={hasAnyScoresOrVotes}
                  onInspect={() => setInspectParticipant(p)}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* ── Judge Feedback Inspection Modal ── */}
      {inspectParticipant && (
        <Modal
          open={!!inspectParticipant}
          onClose={() => setInspectParticipant(null)}
          title="Judge Evaluation & Feedback Details"
          subtitle={`Score breakdown for ${inspectParticipant.name || "Contestant"} (${inspectParticipant.category || "General"})`}
          footer={
            <Button size="sm" variant="secondary" onClick={() => setInspectParticipant(null)}>
              Close
            </Button>
          }
        >
          <div className="flex flex-col gap-4 text-xs">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4 flex items-center justify-between">
              <div>
                <h4 className="font-bold text-white text-sm">{inspectParticipant.name}</h4>
                <p className="text-[11px] text-[var(--fg-muted)]">{inspectParticipant.email} • {inspectParticipant.category}</p>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-[var(--fg-subtle)] block">Final Total Score</span>
                <span className="font-display text-xl font-bold text-amber-400">{inspectParticipant.effectiveScore}</span>
              </div>
            </div>

            {Array.isArray(inspectParticipant.judge_details) && inspectParticipant.judge_details.length > 0 ? (
              <div className="flex flex-col gap-3">
                <h5 className="font-bold uppercase tracking-wider text-[var(--fg-muted)] text-[10.5px]">Individual Judge Scores:</h5>
                {inspectParticipant.judge_details.map((jd: any, jIdx: number) => (
                  <div key={jIdx} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between border-b border-[var(--border)]/60 pb-2">
                      <span className="font-semibold text-white">Judge: {jd.judge_email}</span>
                      <span className="font-mono font-bold text-amber-300">Total: {jd.total_score} pts</span>
                    </div>

                    {jd.scores && Object.keys(jd.scores).length > 0 && (
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        {Object.entries(jd.scores).map(([crit, val]: any) => (
                          <div key={crit} className="flex justify-between bg-[var(--surface-2)] px-2.5 py-1 rounded-lg">
                            <span className="text-[var(--fg-muted)]">{crit}:</span>
                            <span className="font-bold text-white">{val} pts</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {jd.comments && (
                      <div className="mt-1 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2.5 text-[11px] text-amber-200">
                        <strong className="block text-[10px] uppercase text-amber-400 font-bold mb-0.5">Judge Comments:</strong>
                        &ldquo;{jd.comments}&rdquo;
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : inspectParticipant.comments && inspectParticipant.comments.length > 0 ? (
              <div className="flex flex-col gap-2">
                <h5 className="font-bold uppercase tracking-wider text-[var(--fg-muted)] text-[10.5px]">Judge Feedback:</h5>
                {inspectParticipant.comments.map((c: string, cIdx: number) => (
                  <div key={cIdx} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-amber-200">
                    &ldquo;{c}&rdquo;
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center py-6 text-xs text-[var(--fg-muted)]">No written judge comments recorded.</p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}

function ShareCompetitionAdminModal({
  comp,
  onClose,
}: {
  comp: any | null;
  onClose: () => void;
}) {
  const { push } = useToast();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!comp) return null;

  const compId = String(rowId(comp));
  const publicUrl = `https://upgradetalentsindia.in/competitions/${compId}`;
  const registerUrl = `https://upgradetalentsindia.in/competitions/${compId}?action=register#register`;
  const shareRedirectUrl = `https://api.upgradetalentsindia.in/api/v1/share/competition/${compId}`;

  const title = comp.title || comp.name || "Upgrade Talents Competition";
  const category = comp.category || "Talent Competition";
  const prizePool = comp.prize_pool || comp.total_prize || 0;
  const entryFee = comp.entry_fee ?? comp.registration_fee ?? 0;
  const bannerImg = comp.card_image_url || comp.banner_image_url || comp.banner_url || comp.image_url;

  const promoMessage = `🏆 *${title}*
🎭 Category: ${category}
${prizePool ? `💰 Prize Pool: ₹${Number(prizePool).toLocaleString("en-IN")}` : ""}
${entryFee ? `🎟️ Entry Fee: ₹${entryFee}` : "🎟️ Entry: Free Registration"}

🔥 Show off your talent, compete on the big stage, and get recognized across India!
👉 View Details & Register: ${publicUrl}`;

  const copyToClipboard = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      push("success", `${label} copied to clipboard!`);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      push("error", "Failed to copy to clipboard.");
    }
  };

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(promoMessage)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(publicUrl)}&text=${encodeURIComponent(promoMessage)}`;

  return (
    <Modal
      open={!!comp}
      onClose={onClose}
      title="Share & Promote Competition"
      subtitle={`Social broadcast & direct entry links for "${title}"`}
      footer={
        <Button size="sm" variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-4 text-xs">
        {/* Preview Card */}
        <div className="relative overflow-hidden rounded-xl border border-[var(--border)] bg-gradient-to-br from-neutral-900 via-neutral-950 to-neutral-900 p-4 shadow-lg">
          <div className="flex items-start gap-3.5">
            {bannerImg ? (
              <img
                src={bannerImg}
                alt={title}
                className="size-16 rounded-lg object-cover border border-white/10 shrink-0 shadow-md"
              />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center rounded-lg bg-[var(--surface-3)] text-[var(--brand)] border border-white/10">
                <Trophy className="size-7" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                  {category}
                </span>
                {comp.is_published && (
                  <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                    Live
                  </span>
                )}
              </div>
              <h4 className="mt-1 font-bold text-white text-sm truncate">{title}</h4>
              <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                {prizePool ? `Prize: ₹${Number(prizePool).toLocaleString("en-IN")}` : "Grand Prizes & Certificates"} • {entryFee ? `Fee: ₹${entryFee}` : "Free Entry"}
              </p>
            </div>
          </div>
        </div>

        {/* Public Website URL */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold text-white">Public Competition Details Page</span>
            <span className="text-[10px] text-[var(--brand)] font-bold uppercase">Public Link</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={publicUrl}
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--fg-muted)] outline-none"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => copyToClipboard(publicUrl, "public", "Details Link")}
            >
              {copiedKey === "public" ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
              {copiedKey === "public" ? "Copied" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              href={publicUrl}
              target="_blank"
              title="Open public page"
            >
              <ExternalLink className="size-3.5" />
            </Button>
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--fg-subtle)]">
            Official public view with rules, judging criteria, live leaderboard and registration button.
          </p>
        </div>

        {/* Direct Registration Link */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold text-white">Direct Fast-Track Registration Link</span>
            <span className="text-[10px] text-emerald-400 font-bold uppercase">Direct Registration</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={registerUrl}
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--fg-muted)] outline-none"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => copyToClipboard(registerUrl, "reg", "Registration Link")}
            >
              {copiedKey === "reg" ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
              {copiedKey === "reg" ? "Copied" : "Copy"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              href={registerUrl}
              target="_blank"
              title="Open direct registration"
            >
              <ExternalLink className="size-3.5" />
            </Button>
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--fg-subtle)]">
            Opens the page with the registration modal or section automatically triggered.
          </p>
        </div>

        {/* Social Share Buttons */}
        <div className="grid grid-cols-2 gap-3">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 font-bold text-emerald-400 hover:bg-emerald-500/20 transition-all text-xs"
          >
            <MessageCircle className="size-4" /> Share on WhatsApp
          </a>

          <a
            href={telegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 font-bold text-sky-400 hover:bg-sky-500/20 transition-all text-xs"
          >
            <Send className="size-4" /> Share on Telegram
          </a>
        </div>

        {/* WhatsApp Promotion Broadcast Text */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold text-white flex items-center gap-1.5">
              <Sparkles className="size-3.5 text-amber-400" /> Ready-to-Send WhatsApp Promo Text
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => copyToClipboard(promoMessage, "promo", "WhatsApp Promo Text")}
            >
              {copiedKey === "promo" ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
              {copiedKey === "promo" ? "Copied Text" : "Copy Promo Text"}
            </Button>
          </div>
          <pre className="whitespace-pre-wrap rounded-lg bg-[var(--surface-2)] p-2.5 font-sans text-[11px] text-[var(--fg-muted)] border border-[var(--border)] max-h-28 overflow-y-auto">
            {promoMessage}
          </pre>
        </div>

        {/* Backend Universal Redirect */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
          <div className="flex items-center justify-between">
            <span className="font-medium text-[var(--fg-muted)] text-[11px]">Universal API Redirect Link</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => copyToClipboard(shareRedirectUrl, "backend", "Backend Redirect URL")}
            >
              {copiedKey === "backend" ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
              Copy
            </Button>
          </div>
          <p className="font-mono text-[10px] text-[var(--fg-subtle)] truncate mt-1">
            {shareRedirectUrl}
          </p>
        </div>
      </div>
    </Modal>
  );
}

