/**
 * Upgrade Talents India Admin API client.
 * One typed function per backend endpoint — the backend contract is never altered here.
 */

const DEFAULT_PROD_API_BASE = "https://event-management-backend-wsnf.onrender.com";

export function sanitizePublicEnv(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "[SENSITIVE]") return undefined;
  return trimmed;
}

function resolveApiBase(): string {
  const raw = sanitizePublicEnv(process.env.NEXT_PUBLIC_API_BASE_URL);
  if (raw && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/$/, "");
  }
  return process.env.NODE_ENV === "production" ? DEFAULT_PROD_API_BASE : "http://localhost:8000";
}

export const API_BASE = resolveApiBase();

export const PUBLIC_SITE_URL =
  sanitizePublicEnv(process.env.NEXT_PUBLIC_SITE_URL) ||
  (process.env.NODE_ENV === "production" ? "https://www.upgradetalentsindia.in" : "http://localhost:3000");

const TOKEN_KEY = "uti_admin_token";

export const adminToken = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY)),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function detail(data: any, fallback: string) {
  const d = data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d) && d.length) {
    const first = d[0];
    const loc = Array.isArray(first?.loc) ? first.loc.filter((p: any) => p !== "body").join(".") : "";
    return loc ? `${loc}: ${first.msg}` : first?.msg || fallback;
  }
  return data?.message || fallback;
}

type Opts = {
  method?: string;
  body?: any;
  form?: FormData;
  query?: Record<string, any>;
  auth?: boolean;
  raw?: boolean;
};

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const { method = "GET", body, form, query, auth = true, raw } = opts;

  let url = `${API_BASE}${path}`;
  if (query) {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.append(k, String(v));
    });
    const s = qs.toString();
    if (s) url += `?${s}`;
  }

  const headers: Record<string, string> = {};
  if (!form && body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const t = adminToken.get();
    if (t) headers["Authorization"] = `Bearer ${t}`;
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Cannot reach the API server. Check that the backend is running.", 0);
  }

  if (res.status === 401 && typeof window !== "undefined" && !path.includes("/admin/login")) {
    adminToken.clear();
    window.location.href = "/login";
    throw new ApiError("Session expired. Please sign in again.", 401);
  }

  if (raw) {
    if (!res.ok) throw new ApiError(`Request failed (${res.status})`, res.status);
    return (await res.blob()) as T;
  }

  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) throw new ApiError(detail(data, `Request failed (${res.status})`), res.status);
  return data as T;
}

/** Returns a fallback instead of throwing — for optional dashboard widgets. */
export async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try { return await p; } catch { return fallback; }
}

/* ═══════════════ AUTH ═══════════════ */
export const authApi = {
  login: (email: string, password: string) =>
    api<{ access_token: string; token_type?: string }>("/api/admin/login", {
      method: "POST", body: { email, password }, auth: false,
    }),
  me: () => api<any>("/api/admin/me"),
  logout: () => api<any>("/api/admin/logout", { method: "POST" }),
  bootstrap: () => api<any>("/api/admin/bootstrap", { method: "POST", auth: false }),
  changePassword: (current_password: string, new_password: string) =>
    api<{ message: string }>("/api/admin/change-password", {
      method: "POST", body: { current_password, new_password },
    }),
  changeEmail: (current_password: string, new_email: string) =>
    api<{ message: string; access_token: string; token_type?: string; email: string }>("/api/admin/change-email", {
      method: "POST", body: { current_password, new_email },
    }),
};

/* ═══════════════ WEBAUTHN (fingerprint / passkey) ═══════════════ */
const wa = "/api/admin/webauthn";
export const webauthnApi = {
  registerOptions: () => api<any>(`${wa}/register/options`, { method: "POST" }),
  // The credential goes under `response`: the backend reads body.response, and
  // a credential posted at the top level would have its own inner `response`
  // (attestationObject / clientDataJSON) picked up instead — that object has no
  // `id`, so verification fails with "Credential missing required id".
  registerVerify: (response: any, label?: string) =>
    api<{ message: string; credential_id: string; label: string }>(`${wa}/register/verify`, {
      method: "POST",
      body: { response, label },
    }),
  loginOptions: () => api<{ challenge_id: string; options: any }>(`${wa}/login/options`, { method: "POST", auth: false }),
  loginVerify: (body: { challenge_id: string; response: any }) =>
    api<{ access_token: string; token_type?: string }>(`${wa}/login/verify`, { method: "POST", body, auth: false }),
  listCredentials: () => api<{ credentials: { id: string; label: string; created_at: string; last_used_at: string }[]; count: number }>(`${wa}/credentials`),
  deleteCredential: (id: string) => api<{ message: string }>(`${wa}/credentials/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

export interface HomepageSectionItem {
  id: string;
  name: string;
  description?: string;
  category: string;
  section_type: string;
  is_enabled: boolean;
  display_order: number;
  badge?: string;
  config?: Record<string, any>;
}

/* ═══════════════ CMS (website control room) ═══════════════ */
const cms = "/api/admin";
export const cmsApi = {
  getHomepageSections: () => api<HomepageSectionItem[]>(`${cms}/homepage-sections`),
  updateHomepageSections: (sections: HomepageSectionItem[]) =>
    api<HomepageSectionItem[]>(`${cms}/homepage-sections`, { method: "PUT", body: { sections } }),
  createCustomSection: (body: any) =>
    api<HomepageSectionItem>(`${cms}/homepage-sections/custom`, { method: "POST", body }),
  updateHomepageSection: (sectionId: string, body: any) =>
    api<HomepageSectionItem>(`${cms}/homepage-sections/${encodeURIComponent(sectionId)}`, { method: "PUT", body }),
  deleteHomepageSection: (sectionId: string) =>
    api<{ message: string; id: string }>(`${cms}/homepage-sections/${encodeURIComponent(sectionId)}`, { method: "DELETE" }),
  resetHomepageSections: () =>
    api<HomepageSectionItem[]>(`${cms}/homepage-sections/reset-defaults`, { method: "POST" }),
  getSettings: () => api<any>(`${cms}/website-settings`),
  updateSettings: (body: any) => api<any>(`${cms}/website-settings`, { method: "PUT", body }),
  getFeaturedTiles: () => api<any[]>(`${cms}/featured-tiles`),
  updateFeaturedTiles: (tiles: any[]) => api<any>(`${cms}/featured-tiles`, { method: "PUT", body: tiles }),
  getHomepageStats: () => api<any[]>(`${cms}/homepage-stats`),
  updateHomepageStats: (stats: any[]) => api<any>(`${cms}/homepage-stats`, { method: "PUT", body: stats }),
  getGallerySection: () => api<any>(`${cms}/gallery-section`),
  updateGallerySection: (body: any) => api<any>(`${cms}/gallery-section`, { method: "PUT", body }),
  getStageMoments: () => api<any>(`${cms}/stage-moments`),
  updateStageMoments: (body: any) => api<any>(`${cms}/stage-moments`, { method: "PUT", body }),
  uploadStagePhoto: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${cms}/upload-stage-photo`, { method: "POST", form: fd });
  },
  getSpotlightSection: () => api<any>(`${cms}/spotlight-section`),
  updateSpotlightSection: (body: any) => api<any>(`${cms}/spotlight-section`, { method: "PUT", body }),
  uploadSpotlightPhoto: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${cms}/upload-spotlight-photo`, { method: "POST", form: fd });
  },
  extractLinkPreview: (url: string) => api<any>(`${cms}/extract-link-preview`, { method: "POST", body: { url } }),
  getPartnersSection: () => api<any>(`${cms}/partners-section`),
  updatePartnersSection: (body: any) => api<any>(`${cms}/partners-section`, { method: "PUT", body }),
  uploadPartnerLogo: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${cms}/upload-partner-logo`, { method: "POST", form: fd });
  },
  getSponsorPopup: () => api<any>(`${cms}/sponsor-popup`),
  updateSponsorPopup: (body: any) => api<any>(`${cms}/sponsor-popup`, { method: "PUT", body }),
  uploadSponsorPopupImage: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${cms}/upload-sponsor-popup-image`, { method: "POST", form: fd });
  },

  listEvents: (q?: any) => api<any[]>(`${cms}/events`, { query: q }),
  createEvent: (body: any) => api<any>(`${cms}/events`, { method: "POST", body }),
  updateEvent: (id: string, body: any) => api<any>(`${cms}/events/${id}`, { method: "PUT", body }),
  deleteEvent: (id: string) => api<any>(`${cms}/events/${id}`, { method: "DELETE" }),
  publishEvent: (id: string, q: any) => api<any>(`${cms}/events/${id}/publish`, { method: "PATCH", query: q }),
  visibilityEvent: (id: string, q: any) => api<any>(`${cms}/events/${id}/visibility`, { method: "PATCH", query: q }),
  reorderEvent: (id: string, q: any) => api<any>(`${cms}/events/${id}/reorder`, { method: "PATCH", query: q }),
  toggleEventCashOnVenue: (id: string, cash_on_venue_enabled: boolean) =>
    api<any>(`${cms}/events/${id}/cash-on-venue`, {
      method: "PATCH",
      body: { cash_on_venue_enabled },
    }),

  listLiveEvents: () => api<any[]>(`${cms}/live-events`),
  createLiveEvent: (body: any) => api<any>(`${cms}/live-events`, { method: "POST", body }),
  updateLiveEvent: (id: string, body: any) => api<any>(`${cms}/live-events/${id}`, { method: "PUT", body }),
  deleteLiveEvent: (id: string) => api<any>(`${cms}/live-events/${id}`, { method: "DELETE" }),
  publishLiveEvent: (id: string, q: any) => api<any>(`${cms}/live-events/${id}/publish`, { method: "PATCH", query: q }),

  listBanners: () => api<any[]>(`${cms}/banners`),
  createBanner: (body: any) => api<any>(`${cms}/banners`, { method: "POST", body }),
  updateBanner: (id: string, body: any) => api<any>(`${cms}/banners/${id}`, { method: "PUT", body }),
  deleteBanner: (id: string) => api<any>(`${cms}/banners/${id}`, { method: "DELETE" }),
  publishBanner: (id: string, q: any) => api<any>(`${cms}/banners/${id}/publish`, { method: "PATCH", query: q }),
  uploadBannerImage: (file: File, ratio: "16:9" | "9:16" = "16:9") => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${cms}/banners/upload-image?ratio=${encodeURIComponent(ratio)}`, { method: "POST", form: fd });
  },

  listTestimonials: () => api<any[]>(`${cms}/testimonials`),
  createTestimonial: (body: any) => api<any>(`${cms}/testimonials`, { method: "POST", body }),
  updateTestimonial: (id: string, body: any) => api<any>(`${cms}/testimonials/${id}`, { method: "PUT", body }),
  deleteTestimonial: (id: string) => api<any>(`${cms}/testimonials/${id}`, { method: "DELETE" }),
  approveTestimonial: (id: string, q: any) => api<any>(`${cms}/testimonials/${id}/approve`, { method: "PATCH", query: q }),
  publishTestimonial: (id: string, q: any) => api<any>(`${cms}/testimonials/${id}/publish`, { method: "PATCH", query: q }),

  listTickets: (q?: any) => api<any[]>(`${cms}/tickets`, { query: q }),
  createTicket: (body: any) => api<any>(`${cms}/tickets`, { method: "POST", body }),
  updateTicket: (id: string, body: any) => api<any>(`${cms}/tickets/${id}`, { method: "PUT", body }),
  deleteTicket: (id: string) => api<any>(`${cms}/tickets/${id}`, { method: "DELETE" }),
  listEventBookings: (eventId: string, q?: any) => api<any>(`${cms}/events/${eventId}/bookings`, { query: q }),
  getEventAttendance: (eventId: string) => api<any>(`${cms}/events/${eventId}/attendance`),
  updateEventAttendance: (eventId: string, bookingId: string, isPresent: boolean, notes?: string) =>
    api<any>(`${cms}/events/${eventId}/attendance/${bookingId}`, {
      method: "PATCH",
      body: { is_present: isPresent, attendance_status: isPresent ? "PRESENT" : "ABSENT", notes },
    }),
  bulkUpdateEventAttendance: (eventId: string, bookingIds: string[], isPresent: boolean) =>
    api<any>(`${cms}/events/${eventId}/attendance/bulk`, {
      method: "POST",
      body: { registration_ids: bookingIds, is_present: isPresent, attendance_status: isPresent ? "PRESENT" : "ABSENT" },
    }),
  getEventTicketSummary: (eventId: string) => api<any>(`/api/admin/analytics/events/${eventId}/ticket-summary`),
  listAllBookings: (q?: any) => api<any>(`${cms}/bookings`, { query: q }),
  getBookingDetail: (bookingId: string) => api<any>(`${cms}/bookings/${bookingId}`),

  listContestPromos: () => api<any[]>(`${cms}/contest-promotions`),
  createContestPromo: (body: any) => api<any>(`${cms}/contest-promotions`, { method: "POST", body }),
  updateContestPromo: (id: string, body: any) => api<any>(`${cms}/contest-promotions/${id}`, { method: "PUT", body }),
  deleteContestPromo: (id: string) => api<any>(`${cms}/contest-promotions/${id}`, { method: "DELETE" }),
  publishContestPromo: (id: string, q: any) => api<any>(`${cms}/contest-promotions/${id}/publish`, { method: "PATCH", query: q }),

  getAppPromo: () => api<any>(`${cms}/app-promotion`),
  updateAppPromo: (body: any) => api<any>(`${cms}/app-promotion`, { method: "PUT", body }),

  getContact: () => api<any>(`${cms}/contact-info`),
  updateContact: (body: any) => api<any>(`${cms}/contact-info`, { method: "PUT", body }),

  listLinks: () => api<any[]>(`${cms}/important-links`),
  createLink: (body: any) => api<any>(`${cms}/important-links`, { method: "POST", body }),
  updateLink: (id: string, body: any) => api<any>(`${cms}/important-links/${id}`, { method: "PUT", body }),
  deleteLink: (id: string) => api<any>(`${cms}/important-links/${id}`, { method: "DELETE" }),

  auditLogs: (q?: any) => api<any>(`${cms}/audit-logs`, { query: q }),
  getVotingSettings: () => api<any>(`${cms}/voting-settings`),
  updateVotingSettings: (body: any) => api<any>(`${cms}/voting-settings`, { method: "PUT", body }),
};

/* ═══════════════ USERS ═══════════════ */
export const usersApi = {
  list: (q?: any) => api<any>("/api/admin/users/", { query: q }),
  remove: (email: string) => api<any>(`/api/admin/users/${encodeURIComponent(email)}`, { method: "DELETE" }),
  recycleBin: (q?: any) => api<any>("/api/admin/users/recycle-bin", { query: q }),
  restore: (id: string) => api<any>(`/api/admin/users/recycle-bin/${id}/restore`, { method: "POST" }),
  forceDelete: (id: string) => api<any>(`/api/admin/users/recycle-bin/${id}/force`, { method: "DELETE" }),
  profileSummary: (id: string) => api<any>(`/api/admin/users/${id}/profile-summary`),
  activity: (id: string, q?: any) => api<any>(`/api/admin/users/${id}/activity`, { query: q }),
  events: (id: string) => api<any>(`/api/admin/users/${id}/events`),
  competitions: (id: string) => api<any>(`/api/admin/users/${id}/competitions`),
  courses: (id: string) => api<any>(`/api/admin/users/${id}/courses`),
  workshops: (id: string) => api<any>(`/api/admin/users/${id}/workshops`),
  badges: (id: string) => api<any>(`/api/admin/users/${id}/badges`),
  certificates: (id: string) => api<any>(`/api/admin/users/${id}/certificates`),
  achievements: (id: string) => api<any>(`/api/admin/users/${id}/achievements`),
  activitySummary: (id: string) => api<any>(`/api/admin/users/${id}/activity-summary`),
  vipBookings: (id: string) => api<any>(`/api/admin/users/${id}/vip-bookings`),
  ticketBookings: (id: string) => api<any>(`/api/admin/users/${id}/tickets`),
  verifyGovtId: (id: string, body?: any) =>
    api<any>(`/api/admin/users/${encodeURIComponent(id)}/verify-govt-id`, { method: "POST", body }),
};

/* ═══════════════ COMPETITIONS ═══════════════ */
const comp = "/api/admin/advanced-competitions";
export const competitionsApi = {
  list: (q?: any) => api<any>(`${comp}/`, { query: q }),
  create: (body: any) => api<any>(`${comp}/`, { method: "POST", body }),
  update: (id: string, body: any) => api<any>(`${comp}/${id}`, { method: "PATCH", body }),
  remove: (id: string) => api<any>(`${comp}/${id}`, { method: "DELETE" }),
  publish: (id: string) => api<any>(`${comp}/${id}/publish`, { method: "POST" }),
  unpublish: (id: string) => api<any>(`${comp}/${id}/unpublish`, { method: "POST" }),
  overview: (id: string) => api<any>(`${comp}/${id}/overview`),
  judgingProgress: (id: string) => api<any>(`${comp}/${id}/judging/progress`),
  lockJudging: (id: string) => api<any>(`${comp}/${id}/judging/lock`, { method: "POST" }),
  openJudging: (id: string) => api<any>(`${comp}/${id}/judging/open`, { method: "POST" }),
  closeJudging: (id: string) => api<any>(`${comp}/${id}/judging/close`, { method: "POST" }),
  openVoting: (id: string) => api<any>(`${comp}/${id}/voting/open`, { method: "POST" }),
  closeVoting: (id: string) => api<any>(`${comp}/${id}/voting/close`, { method: "POST" }),
  recalculate: (id: string) => api<any>(`${comp}/${id}/recalculate-rankings`, { method: "POST" }),
  startFinalization: (id: string) => api<any>(`${comp}/${id}/finalization/start`, { method: "POST" }),
  approveResults: (id: string) => api<any>(`${comp}/${id}/results/approve`, { method: "POST" }),
  publishResults: (id: string) => api<any>(`${comp}/${id}/results/publish`, { method: "POST" }),
  openSession: (id: string, pin?: string) =>
    api<any>(`${comp}/${id}/session/open`, { method: "POST", query: pin ? { pin } : undefined }),
  closeSession: (id: string) => api<any>(`${comp}/${id}/session/close`, { method: "POST" }),
  feedbacks: (id: string) => api<any>(`${comp}/${id}/feedbacks`),
  participants: (id: string, q?: any) => api<any>(`${comp}/${id}/participants`, { query: q }),
  removeParticipant: (compId: string, regId: string) =>
    api<any>(`${comp}/${compId}/participants/${regId}`, { method: "DELETE" }),
  resetData: (compId: string, clearRegistrations = true) =>
    api<any>(`${comp}/${compId}/reset-data`, {
      method: "POST",
      body: { clear_registrations: clearRegistrations },
    }),
  confirmCashPayment: (compId: string, regId: string) =>
    api<any>(`${comp}/${compId}/participants/${regId}/confirm-cash`, { method: "PATCH" }),
  confirmParticipantPayment: (compId: string, regId: string) =>
    api<any>(`${comp}/${compId}/participants/${regId}/confirm-payment`, { method: "PATCH" }),
  uploadParticipantMusic: (compId: string, regId: string, file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${comp}/${compId}/participants/${regId}/upload-music`, { method: "POST", form: fd });
  },
  uploadParticipantPhoto: (compId: string, regId: string, file: File, fieldName?: string) => {
    const fd = new FormData();
    fd.append("file", file);
    if (fieldName) fd.append("field_name", fieldName);
    return api<any>(`${comp}/${compId}/participants/${regId}/upload-photo`, { method: "POST", form: fd });
  },
  deleteAllMusic: (compId: string) =>
    api<any>(`${comp}/${compId}/delete-all-music`, { method: "DELETE" }),
  deleteAllPhotos: (compId: string) =>
    api<any>(`${comp}/${compId}/delete-all-photos`, { method: "DELETE" }),
  submissions: (
    compId: string,
    q?: {
      category?: string;
      status?: string;
      published_only?: boolean;
      round_number?: number;
      search?: string;
      skip?: number;
      limit?: number;
    }
  ) => api<any>(`${comp}/${compId}/submissions`, { query: q }),
  publishSubmissions: (
    compId: string,
    body?: {
      submission_ids?: string[];
      open_voting?: boolean;
      publish_competition?: boolean;
      voting_duration_days?: number;
      voting_time?: number;
      round_number?: number;
    }
  ) =>
    api<any>(`${comp}/${compId}/submissions/publish`, {
      method: "POST",
      body: body ?? { open_voting: true, publish_competition: true },
    }),
  deleteSubmissionMedia: (
    compId: string,
    body?: { submission_ids?: string[]; delete_all?: boolean }
  ) =>
    api<any>(`${comp}/${compId}/submissions/delete-media`, {
      method: "POST",
      body: body ?? { delete_all: true },
    }),
  deleteSingleSubmissionMedia: (compId: string, subId: string) =>
    api<any>(`${comp}/${compId}/submissions/${subId}/delete-media`, {
      method: "POST",
    }),
  unpublishSubmissions: (compId: string, submissionIds?: string[]) =>
    api<any>(`${comp}/${compId}/submissions/unpublish`, {
      method: "POST",
      body: submissionIds ? { submission_ids: submissionIds } : {},
    }),
  updateSubmissionStatus: (
    compId: string,
    subId: string,
    body: {
      status?: "SUBMITTED" | "APPROVED" | "REJECTED" | "UNDER_REVIEW";
      is_published_for_voting?: boolean;
      notes?: string;
      rejection_reason?: string;
    }
  ) =>
    api<any>(`${comp}/${compId}/submissions/${subId}/status`, {
      method: "PATCH",
      body,
    }),
  publishSingleSubmission: (compId: string, subId: string) =>
    api<any>(`${comp}/${compId}/submissions/${subId}/publish`, { method: "POST" }),
  rejectSingleSubmission: (compId: string, subId: string, rejectionReason?: string) =>
    api<any>(`${comp}/${compId}/submissions/${subId}/reject`, {
      method: "POST",
      body: rejectionReason ? { rejection_reason: rejectionReason } : {},
    }),
  finalizeByVotes: (
    compId: string,
    body?: { top_n_winners?: number; publish_results?: boolean; close_voting?: boolean }
  ) =>
    api<any>(`${comp}/${compId}/results/finalize-by-votes`, {
      method: "POST",
      body: body ?? { top_n_winners: 3, publish_results: true, close_voting: true },
    }),
  winners: (compId: string, q?: { top_n?: number; category?: string }) =>
    api<any>(`${comp}/${compId}/winners`, { query: q }),
  togglePublicScores: (compId: string, enabled?: boolean) =>
    api<any>(`${comp}/${compId}/toggle-public-scores`, {
      method: "PATCH",
      query: enabled !== undefined ? { enabled } : undefined,
    }),
  revertCashPayment: (compId: string, regId: string) =>
    api<any>(`${comp}/${compId}/participants/${regId}/revert-cash`, { method: "PATCH" }),
  verifyParticipantGovtId: (compId: string, regId: string, body?: any) =>
    api<any>(`${comp}/${compId}/participants/${regId}/verify-govt-id`, { method: "POST", body }),
  attendanceDashboard: (compId: string, category?: string) =>
    api<any>(`${comp}/${compId}/attendance`, { query: category ? { category } : undefined }),
  markAttendance: (compId: string, regId: string, isPresent: boolean, notes?: string) =>
    api<any>(`${comp}/${compId}/participants/${regId}/attendance`, {
      method: "PATCH",
      body: { is_present: isPresent, attendance_status: isPresent ? "PRESENT" : "ABSENT", notes },
    }),
  bulkAttendance: (compId: string, regIds: string[], isPresent: boolean) =>
    api<any>(`${comp}/${compId}/attendance/bulk`, {
      method: "POST",
      body: { registration_ids: regIds, is_present: isPresent, attendance_status: isPresent ? "PRESENT" : "ABSENT" },
    }),
  stageDashboard: (compId: string) => api<any>(`${comp}/${compId}/stage`),
  setStagePerformer: (compId: string, identifier: string, notes?: string) =>
    api<any>(`${comp}/${compId}/stage/set-performer`, { method: "POST", body: { identifier, notes } }),
  nextStagePerformer: (compId: string) =>
    api<any>(`${comp}/${compId}/stage/next-performer`, { method: "POST" }),
  endStagePerformance: (compId: string) =>
    api<any>(`${comp}/${compId}/stage/end-performance`, { method: "POST" }),
  clearStage: (compId: string) =>
    api<any>(`${comp}/${compId}/stage/clear`, { method: "POST" }),
  uploadCard: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${comp}/upload-card`, { method: "POST", form: fd });
  },
  uploadBanner: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${comp}/upload-banner`, { method: "POST", form: fd });
  },
  uploadShareImage: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return api<any>(`${comp}/upload-share-image`, { method: "POST", form: fd });
  },
  rounds: (compId: string) => api<any>(`${comp}/${compId}/rounds`),
  configureRounds: (compId: string, rounds: any[]) =>
    api<any>(`${comp}/${compId}/rounds`, { method: "POST", body: { rounds } }),
  setActiveRound: (compId: string, roundNumber: number) =>
    api<any>(`${comp}/${compId}/rounds/${roundNumber}/set-active`, { method: "POST" }),
  advanceRound: (compId: string, roundNumber: number, body: { advancing_count?: number; contestant_ids?: string[]; notes?: string }) =>
    api<any>(`${comp}/${compId}/rounds/${roundNumber}/advance`, { method: "POST", body }),
  roundLeaderboard: (compId: string, roundNumber: number, category?: string) =>
    api<any>(`${comp}/${compId}/rounds/${roundNumber}/leaderboard`, { query: category ? { category } : undefined }),
  roundContestants: (compId: string, roundNumber: number, category?: string) =>
    api<any>(`${comp}/${compId}/rounds/${roundNumber}/contestants`, { query: category ? { category } : undefined }),
};

/* ═══════════════ JUDGES / VOLUNTEERS ═══════════════ */
export const judgesApi = {
  list: (q?: any) => api<any>("/api/admin/judges/", { query: q }),
  create: (body: any) => api<any>("/api/admin/judges/", { method: "POST", body }),
  get: (identifier: string) =>
    api<any>(`/api/admin/judges/${encodeURIComponent(identifier)}`),
  update: (identifier: string, body: any) =>
    api<any>(`/api/admin/judges/${encodeURIComponent(identifier)}`, { method: "PATCH", body }),
  remove: (identifier: string) =>
    api<any>(`/api/admin/judges/${encodeURIComponent(identifier)}`, { method: "DELETE" }),
  sendInvitation: (email: string) =>
    api<any>(`/api/admin/judges/${encodeURIComponent(email)}/send-invitation`, { method: "POST" }),
  assignments: (email: string) =>
    api<string[]>(`/api/admin/judges/${encodeURIComponent(email)}/assignments`),
  assign: (body: any) => api<any>("/api/admin/judges/assignments", { method: "POST", body }),
  unassign: (body: any) => api<any>("/api/admin/judges/assignments", { method: "DELETE", body }),
};

export const kycApi = {
  analytics: () => api<any>("/api/admin/kyc/analytics"),
  records: (q?: any) => api<any>("/api/admin/kyc/records", { query: q }),
  record: (email: string) => api<any>(`/api/admin/kyc/records/${encodeURIComponent(email)}`),
  override: (email: string, body: { status: "VERIFIED" | "REJECTED"; reason: string }) =>
    api<any>(`/api/admin/kyc/records/${encodeURIComponent(email)}/override`, { method: "POST", body }),
};

export const volunteersApi = {
  list: (q?: any) => api<any>("/api/admin/volunteers/", { query: q }),
  create: (body: any) => api<any>("/api/admin/volunteers/", { method: "POST", body }),
  remove: (email: string) => api<any>(`/api/admin/volunteers/${encodeURIComponent(email)}`, { method: "DELETE" }),
  getCheckins: (email: string) => api<any>(`/api/admin/volunteers/${encodeURIComponent(email)}/checkins`),
};

export const eventVolunteersApi = {
  getEventVolunteers: (eventId: string) =>
    api<any>(`/api/admin/events/${eventId}/volunteers`),
  assignEventVolunteers: (
    eventId: string,
    body: {
      volunteer_emails?: string[];
      assignments?: { email: string; role?: string }[];
      new_volunteers?: {
        email: string;
        name?: string;
        phone?: string;
        role?: string;
        password?: string;
      }[];
      default_role?: string;
    }
  ) =>
    api<any>(`/api/admin/events/${eventId}/volunteers`, {
      method: "POST",
      body,
    }),
  removeEventVolunteer: (eventId: string, email: string) =>
    api<any>(`/api/admin/events/${eventId}/volunteers/${encodeURIComponent(email)}`, {
      method: "DELETE",
    }),
  resendCredentials: (eventId: string, email: string) =>
    api<any>(
      `/api/admin/events/${eventId}/volunteers/${encodeURIComponent(email)}/resend-credentials`,
      {
        method: "POST",
      }
    ),
  getEventVolunteerReport: (eventId: string) =>
    api<any>(`/api/admin/events/${eventId}/volunteer-report`),
};

/* ═══════════════ COURSES / WORKSHOPS ═══════════════ */
function learnApi(base: string) {
  return {
    list: (q?: any) => api<any>(`${base}/`, { query: q }),
    create: (body: any) => api<any>(`${base}/`, { method: "POST", body }),
    get: (id: string) => api<any>(`${base}/${id}`),
    update: (id: string, body: any) => api<any>(`${base}/${id}`, { method: "PUT", body }),
    publish: (id: string, q: any) => api<any>(`${base}/${id}/publish`, { method: "PATCH", query: q }),
    remove: (id: string) => api<any>(`${base}/${id}`, { method: "DELETE" }),
    registrations: (id: string, q?: any) => api<any>(`${base}/${id}/registrations`, { query: q }),
    registrationStats: (id: string) => api<any>(`${base}/${id}/registration-stats`),
  };
}
export const coursesApi = learnApi("/api/admin/courses");
export const workshopsApi = learnApi("/api/admin/workshops");

/* ═══════════════ VIP ═══════════════ */
const vip = "/api/admin";
export const vipApi = {
  listConfigs: (eventId: string) => api<any>(`${vip}/events/${eventId}/vip-configurations`),
  createConfig: (eventId: string, body: any) => api<any>(`${vip}/events/${eventId}/vip-configurations`, { method: "POST", body }),
  getConfig: (id: string) => api<any>(`${vip}/vip-configurations/${id}`),
  updateConfig: (id: string, body: any) => api<any>(`${vip}/vip-configurations/${id}`, { method: "PUT", body }),
  enableConfig: (id: string) => api<any>(`${vip}/vip-configurations/${id}/enable`, { method: "POST" }),
  disableConfig: (id: string) => api<any>(`${vip}/vip-configurations/${id}/disable`, { method: "POST" }),
  capacity: (eventId: string) => api<any>(`${vip}/events/${eventId}/vip-capacity`),
  analytics: (eventId: string) => api<any>(`${vip}/events/${eventId}/vip-analytics`),
  issuePass: (eventId: string, body: any) => api<any>(`${vip}/events/${eventId}/vip-passes/issue`, { method: "POST", body }),
  listPasses: (eventId: string, q?: any) => api<any>(`${vip}/events/${eventId}/vip-passes`, { query: q }),
  getPass: (id: string) => api<any>(`${vip}/vip-passes/${id}`),
  revokePass: (id: string, body?: any) => api<any>(`${vip}/vip-passes/${id}/revoke`, { method: "POST", body }),
  passHistory: (id: string) => api<any>(`${vip}/vip-passes/${id}/history`),
  listBookings: (eventId: string, q?: any) => api<any>(`${vip}/events/${eventId}/vip-bookings`, { query: q }),
  listAllBookings: (q?: any) => api<any>(`${vip}/vip-bookings`, { query: q }),
  cancelBooking: (id: string, body?: any) => api<any>(`${vip}/vip-bookings/${id}/cancel`, { method: "POST", body }),
  checkins: (eventId: string, q?: any) => api<any>(`${vip}/events/${eventId}/vip-checkins`, { query: q }),
  verifyPass: (body: any) => api<any>(`${vip}/vip-passes/verify`, { method: "POST", body }),
};

/* ═══════════════ CHECK-IN (tickets at the gate) ═══════════════ */
export const checkinApi = {
  verify: (body: any) => api<any>("/api/admin/tickets/verify", { method: "POST", body }),
  checkIn: (body: any) => api<any>("/api/admin/tickets/check-in", { method: "POST", body }),
};

/* ═══════════════ MERCHANDISE ═══════════════ */
const merch = "/api/admin/merchandise";
export const merchApi = {
  listProducts: (q?: any) => api<any>(`${merch}/products`, { query: q }),
  createProduct: (body: any) => api<any>(`${merch}/products`, { method: "POST", body }),
  getProduct: (id: string) => api<any>(`${merch}/products/${id}`),
  updateProduct: (id: string, body: any) => api<any>(`${merch}/products/${id}`, { method: "PUT", body }),
  publishProduct: (id: string) => api<any>(`${merch}/products/${id}/publish`, { method: "POST" }),
  archiveProduct: (id: string) => api<any>(`${merch}/products/${id}/archive`, { method: "POST" }),
  uploadImage: (form: FormData) => api<any>(`${merch}/upload-image`, { method: "POST", form }),
  listOrders: (q?: any) => api<any>(`${merch}/orders`, { query: q }),
  getOrder: (id: string) => api<any>(`${merch}/orders/${id}`),
  setOrderStatus: (id: string, body: any) => api<any>(`${merch}/orders/${id}/status`, { method: "PATCH", body }),
  inventory: (q?: any) => api<any>(`${merch}/inventory`, { query: q }),
  adjustInventory: (body: any) => api<any>(`${merch}/inventory/adjustments`, { method: "POST", body }),
  analytics: () => api<any>(`${merch}/analytics`),
};

/* ═══════════════ NOTIFICATIONS ═══════════════ */
const notif = "/api/admin/notifications";
export const notificationsApi = {
  list: (q?: any) => api<any>(`${notif}/announcements`, { query: q }),
  create: (body: any) => api<any>(`${notif}/announcements`, { method: "POST", body }),
  get: (id: string) => api<any>(`${notif}/announcements/${id}`),
  update: (id: string, body: any) => api<any>(`${notif}/announcements/${id}`, { method: "PATCH", body }),
  publish: (id: string) => api<any>(`${notif}/announcements/${id}/publish`, { method: "POST" }),
  cancel: (id: string) => api<any>(`${notif}/announcements/${id}/cancel`, { method: "POST" }),
  analytics: () => api<any>(`${notif}/analytics`),
};

/* ═══════════════ REWARDS & REFERRALS ═══════════════ */
export const rewardsApi = {
  referralConfig: () => api<any>("/api/admin/referral/config"),
  updateReferralConfig: (body: any) => api<any>("/api/admin/referral/config", { method: "PUT", body }),
  rewardsConfig: () => api<any>("/api/admin/rewards/config"),
  updateRewardsConfig: (body: any) => api<any>("/api/admin/rewards/config", { method: "PUT", body }),
  expiryConfig: () => api<any>("/api/admin/rewards/expiry-config"),
  updateExpiryConfig: (body: any) => api<any>("/api/admin/rewards/expiry-config", { method: "PUT", body }),
  referrals: (q?: any) => api<any>("/api/admin/referrals", { query: q }),
  referral: (id: string) => api<any>(`/api/admin/referrals/${id}`),
  transactions: (q?: any) => api<any>("/api/admin/rewards/transactions", { query: q }),
  expiryReport: (q?: any) => api<any>("/api/admin/rewards/expiry-report", { query: q }),
  triggerExpiry: () => api<any>("/api/admin/rewards/trigger-expiry", { method: "POST" }),
  analytics: () => api<any>("/api/admin/referral/analytics"),
};

/* ═══════════════ CERTIFICATES & BADGES ═══════════════ */
export const certificatesApi = {
  list: (q?: any) => api<any>("/api/admin/certificates", { query: q }),
  get: (id: string) => api<any>(`/api/admin/certificates/${id}`),
  download: (id: string) => api<Blob>(`/api/admin/certificates/${id}/download`, { raw: true }),
  revoke: (id: string, body?: any) => api<any>(`/api/admin/certificates/${id}/revoke`, { method: "POST", body }),
  analytics: () => api<any>("/api/admin/certificates/analytics/overview"),
  eligibility: (compId: string) => api<any>(`/api/admin/competitions/${compId}/certificate-eligibility`),
  awardConfig: (compId: string) => api<any>(`/api/admin/competitions/${compId}/award-config`),
  updateAwardConfig: (compId: string, body: any) => api<any>(`/api/admin/competitions/${compId}/award-config`, { method: "PUT", body }),
  generate: (compId: string, body?: any) => api<any>(`/api/admin/competitions/${compId}/certificates/generate`, { method: "POST", body }),
  byCompetition: (compId: string, q?: any) => api<any>(`/api/admin/competitions/${compId}/certificates`, { query: q }),
};

export const badgesApi = {
  list: (q?: any) => api<any>("/api/admin/badges/", { query: q }),
  config: () => api<any>("/api/admin/badges/config"),
  updateConfig: (body: any) => api<any>("/api/admin/badges/config", { method: "PUT", body }),
  reconcile: () => api<any>("/api/admin/badges/reconcile", { method: "POST" }),
  analytics: () => api<any>("/api/admin/badges/analytics"),
  revoke: (awardId: string, body?: any) => api<any>(`/api/admin/badges/user-badges/${awardId}/revoke`, { method: "POST", body }),
};

export const publicApi = {
  getSettings: () => api<any>("/api/v1/website-settings", { auth: false }),
};

/** Normalises the different list shapes the backend returns. */
export function toRows(payload: any): any[] {
  if (Array.isArray(payload)) return payload;
  for (const key of ["items", "data", "results", "rows", "records", "users", "events", "orders", "products", "announcements", "transactions", "referrals", "certificates", "passes", "bookings", "participants", "judges", "volunteers", "competitions", "logs", "badges"]) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  return [];
}

export function totalOf(payload: any, rows: any[]): number {
  return Number(payload?.total ?? payload?.count ?? payload?.total_count ?? rows.length) || rows.length;
}
