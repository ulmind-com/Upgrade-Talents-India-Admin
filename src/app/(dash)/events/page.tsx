"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Eye,
  EyeOff,
  Ticket,
  Users,
  Crown,
  Search,
  Download,
  CheckCircle2,
  TrendingUp,
  Calendar,
  MapPin,
  RefreshCw,
  X,
  ArrowUpRight,
  Sparkles,
  Armchair,
  Plus,
  Trash2,
  Layers,
  Share2,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Send,
  Upload,
  Loader2,
  ImageIcon,
  Receipt,
  Banknote,
  Coins,
  Wallet,
  CreditCard,
  ShieldCheck,
  Filter,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Clock,
} from "lucide-react";
import { CrudPage } from "@/components/Crud";
import {
  Button,
  StatusBadge,
  Modal,
  Panel,
  DataTable,
  Select,
  Badge,
  Loading,
  Input,
  type Column,
} from "@/components/Kit";
import { useToast } from "@/components/Providers";
import { cmsApi, eventVolunteersApi, safe, toRows } from "@/lib/api";
import { cn, formatDate, formatINR, formatNumber, rowId } from "@/lib/utils";
import { EventCard } from "./EventCard";
import { EventVolunteersModal } from "./EventVolunteersModal";
import { useRealtimeSubscription } from "@/lib/realtime";

/* ═══════════════════════════════════════════════════════════════════
   1. MAIN EVENTS MANAGEMENT DASHBOARD
   ═══════════════════════════════════════════════════════════════════ */

export default function EventsPage() {
  const { push } = useToast();
  const [activeTab, setActiveTab] = useState<"directory" | "bookings">("directory");
  const [selectedEventId, setSelectedEventId] = useState<string>("");
  const [eventsList, setEventsList] = useState<any[]>([]);
  const [bookingStatsMap, setBookingStatsMap] = useState<
    Record<string, { bookings: number; tickets: number; revenue: number }>
  >({});

  // Modals
  const [modalEvent, setModalEvent] = useState<any | null>(null);
  const [shareEvent, setShareEvent] = useState<any | null>(null);
  const [volunteersModalEvent, setVolunteersModalEvent] = useState<any | null>(null);

  // Load all bookings to provide live booking counts in the directory table
  const loadGlobalBookingStats = useCallback(async () => {
    try {
      const res = await safe(cmsApi.listAllBookings({ limit: 1000 }), { bookings: [] });
      const list = res?.bookings || toRows(res) || [];
      const map: Record<string, { bookings: number; tickets: number; revenue: number }> = {};
      list.forEach((b: any) => {
        const eid = String(b.event_id || "");
        if (!eid) return;
        if (!map[eid]) map[eid] = { bookings: 0, tickets: 0, revenue: 0 };
        map[eid].bookings += 1;
        map[eid].tickets += Number(b.quantity || 1);
        if (b.booking_status === "CONFIRMED" || b.payment_status === "PAID") {
          map[eid].revenue += Number(b.total_amount || 0);
        }
      });
      setBookingStatsMap(map);
    } catch {
      // Non-critical background enhancement
    }
  }, []);

  const fetchEvents = useCallback(async () => {
    const evs = await cmsApi.listEvents({ limit: 200 });
    const rows = toRows(evs);
    // Sort so most recently updated or created events are guaranteed at the top
    rows.sort((a: any, b: any) => {
      const timeA = new Date(a.updated_at || a.created_at || 0).getTime();
      const timeB = new Date(b.updated_at || b.created_at || 0).getTime();
      return timeB - timeA;
    });
    setEventsList(rows);
    if (!selectedEventId && rows.length > 0) {
      setSelectedEventId(String(rowId(rows[0])));
    }
    return rows;
  }, [selectedEventId]);

  useEffect(() => {
    loadGlobalBookingStats();
  }, [loadGlobalBookingStats]);

  // Real-time synchronization: automatically refreshes event list and stats on live changes
  useRealtimeSubscription(["admin:events", "admin:all"], () => {
    loadGlobalBookingStats();
    fetchEvents();
  }, 10000);

  const togglePublish = async (row: any, reload: () => void) => {
    try {
      await cmsApi.publishEvent(rowId(row), { publish: !row.is_published });
      push("success", row.is_published ? "Event unpublished." : "Event published to the website.");
      reload();
      fetchEvents();
    } catch (e: any) {
      push("error", e?.message || "Could not change publish state.");
    }
  };

  const openEventBookingsModal = (eventRow: any) => {
    setModalEvent(eventRow);
  };

  const openEventBookingsTab = (eventRow: any) => {
    setSelectedEventId(String(rowId(eventRow)));
    setActiveTab("bookings");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ── View Switcher Tabs ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Events Management</h1>
          <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
            Create events, manage ticketing, and monitor attendee registrations and ticket sales.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("directory")}
            aria-pressed={activeTab === "directory"}
            className={`min-h-[38px] cursor-pointer rounded-xl px-4 text-xs font-semibold transition-all ${
              activeTab === "directory"
                ? "bg-[var(--brand)] text-[var(--on-brand)] shadow-sm"
                : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-white"
            }`}
          >
            All Events Directory
          </button>
          <button
            onClick={() => setActiveTab("bookings")}
            aria-pressed={activeTab === "bookings"}
            className={`min-h-[38px] cursor-pointer rounded-xl px-4 text-xs font-semibold transition-all flex items-center gap-2 ${
              activeTab === "bookings"
                ? "bg-[var(--brand)] text-[var(--on-brand)] shadow-sm"
                : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)] hover:text-white"
            }`}
          >
            <Users className="size-3.5" />
            <span>Event Bookings &amp; Attendees</span>
          </button>
        </div>
      </div>

      {activeTab === "directory" ? (
        <CrudPage
          config={{
            title: "Events",
            singular: "Event",
            subtitle: "Everything published here appears on the public website immediately.",
            emptyBody: "Create your first event to start selling tickets.",
            load: fetchEvents,
            create: (b) => cmsApi.createEvent(b),
            update: (id, b) => cmsApi.updateEvent(id, b),
            remove: (id) => cmsApi.deleteEvent(id),
            searchKeys: ["title", "venue"],
            columns: [
              {
                key: "title",
                header: "Event",
                render: (r) => (
                  <div className="flex items-center gap-3">
                    {r.image_url || r.card_image_url ? (
                      <img
                        src={r.image_url || r.card_image_url}
                        alt=""
                        className="size-11 rounded-xl object-cover border border-[var(--border)] bg-[var(--surface-2)] shrink-0"
                      />
                    ) : (
                      <div className="grid size-11 place-items-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-subtle)] shrink-0">
                        <Calendar className="size-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white text-xs truncate max-w-[260px]">{r.title}</span>
                        {r.updated_at && (
                          <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-sky-400 border border-sky-500/20" title={`Last updated: ${new Date(r.updated_at).toLocaleString()}`}>
                            Updated
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[10px] text-[var(--fg-subtle)]">ID: {rowId(r)}</p>
                      <p className="text-[11px] text-[var(--fg-muted)] truncate max-w-[260px]">
                        {r.venue || "No venue"}
                      </p>
                      {/* Seating Categories pill badges */}
                      {Array.isArray(r.categories) && r.categories.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          {r.categories.slice(0, 3).map((c: any, i: number) => {
                            const cName = typeof c === "string" ? c : (c?.name || "Tier");
                            const cPrice = typeof c === "string" ? 0 : Number(c?.price ?? 0);
                            return (
                              <span
                                key={i}
                                className="rounded bg-[var(--surface-2)] px-1.5 py-0.2 text-[9.5px] font-mono text-[var(--brand)] border border-[var(--border)]"
                              >
                                {cName}: {cPrice === 0 ? "Free" : `₹${cPrice}`}
                              </span>
                            );
                          })}
                          {r.categories.length > 3 && (
                            <span className="text-[9.5px] font-mono text-[var(--fg-subtle)]">
                              +{r.categories.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ),
              },
              {
                key: "date",
                header: "Date",
                render: (r) => (
                  <span className="text-xs font-medium">
                    {formatDate(r.date)}
                    {r.time ? ` · ${r.time}` : ""}
                  </span>
                ),
              },
              {
                key: "price",
                header: "Base Price",
                render: (r) => (
                  <span className="font-mono text-xs font-semibold text-white">
                    {formatINR(r.price)}
                  </span>
                ),
              },
              {
                key: "capacity",
                header: "Capacity",
                render: (r) => (
                  <span className="font-mono text-xs text-[var(--fg-muted)]">
                    {formatNumber(r.capacity || 0)}
                  </span>
                ),
              },
              {
                key: "bookings",
                header: "Tickets Booked",
                render: (r) => {
                  const stats = bookingStatsMap[rowId(r)];
                  const count = stats?.bookings || 0;
                  const tickets = stats?.tickets || 0;
                  return (
                    <button
                      type="button"
                      onClick={() => openEventBookingsTab(r)}
                      className="group inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-left text-[12px] font-semibold text-[var(--fg)] transition-all hover:border-[var(--brand)] hover:bg-[var(--brand-soft)] hover:text-[var(--brand)]"
                      title="Click to view attendee bookings for this event"
                    >
                      <Users className="size-3 text-[var(--brand)]" />
                      <span>{count} booked</span>
                      {tickets > 0 && (
                        <span className="text-[11px] font-normal text-[var(--fg-muted)] group-hover:text-[var(--brand)]">
                          ({tickets} tix)
                        </span>
                      )}
                    </button>
                  );
                },
              },
              {
                key: "event_status",
                header: "Status",
                render: (r) => <StatusBadge value={r.event_status} />,
              },
              {
                key: "is_published",
                header: "Live",
                render: (r) => (
                  <StatusBadge value={r.is_published ? "published" : "draft"} />
                ),
              },
            ],
            renderCard: (row: any, { reload, edit, remove }) => (
              <EventCard
                row={row}
                stats={bookingStatsMap[rowId(row)]}
                onBookings={() => openEventBookingsTab(row)}
                onVolunteers={() => setVolunteersModalEvent(row)}
                onShare={() => setShareEvent(row)}
                onTogglePublish={() => togglePublish(row, reload)}
                onEdit={edit}
                onDelete={remove}
              />
            ),
            fields: [
              { name: "title", label: "Title", required: true, placeholder: "Grand Gala Festival" },
              { name: "description", label: "Description", type: "textarea", required: true },
              {
                name: "image_url",
                label: "Event Poster / Card Image (Floating)",
                type: "custom",
                half: true,
                hint: "Vertical floating poster card shown on the left of the event page.",
                render: ({ value, onChange }) => (
                  <ImageUploadField
                    label="Poster / Card Image"
                    aspectRatioLabel="Poster Card"
                    aspectClass="aspect-[3/4] w-28"
                    value={value || ""}
                    onChange={onChange}
                    onUpload={(f) => cmsApi.uploadBannerImage(f, "16:9")}
                  />
                ),
              },
              {
                name: "banner_url",
                label: "Hero Backdrop Banner Image (Cinematic)",
                type: "custom",
                half: true,
                hint: "Cinematic full-width background banner shown behind the stage arena.",
                render: ({ value, onChange }) => (
                  <ImageUploadField
                    label="Hero Backdrop Banner"
                    aspectRatioLabel="16:9 Backdrop"
                    aspectClass="aspect-video w-36"
                    value={value || ""}
                    onChange={onChange}
                    onUpload={(f) => cmsApi.uploadBannerImage(f, "16:9")}
                  />
                ),
              },
              { name: "venue", label: "Venue", required: true, half: true },
              { name: "date", label: "Date", type: "date", required: true, half: true },
              { name: "time", label: "Time (IST)", half: true, placeholder: "7:30 PM IST" },
              {
                name: "price",
                label: "Base price (₹)",
                type: "number",
                half: true,
                defaultValue: 0,
              },
              {
                name: "capacity",
                label: "Capacity",
                type: "number",
                half: true,
                defaultValue: 100,
              },
              {
                name: "registration_deadline",
                label: "Registration deadline",
                type: "date",
                half: true,
              },
              {
                name: "display_order",
                label: "Display order",
                type: "number",
                half: true,
                defaultValue: 0,
              },
              {
                name: "event_status",
                label: "Status",
                type: "select",
                half: true,
                defaultValue: "upcoming",
                options: ["upcoming", "live", "completed", "cancelled"].map((v) => ({
                  value: v,
                  label: v[0].toUpperCase() + v.slice(1),
                })),
              },
              {
                name: "registration_enabled",
                label: "Registration enabled",
                type: "toggle",
                half: true,
                defaultValue: true,
              },
              {
                name: "ticket_enabled",
                label: "Ticketing enabled",
                type: "toggle",
                half: true,
                defaultValue: true,
              },
              {
                name: "cash_on_venue_enabled",
                label: "Cash on Venue (Pay at Gate)",
                type: "toggle",
                half: true,
                defaultValue: true,
                hint: "Turn OFF to require Online Payment only for this event.",
              },
              {
                name: "is_visible",
                label: "Visible on website",
                type: "toggle",
                half: true,
                defaultValue: true,
              },
              {
                name: "is_published",
                label: "Published",
                type: "toggle",
                half: true,
                defaultValue: false,
              },
              {
                name: "you_should_know",
                label: "You Should Know (Optional)",
                type: "textarea",
                placeholder: "Plain text notes, entry instructions, parking, dress code…",
                hint: "Optional plain text shown on the event page.",
              },
              {
                name: "terms_and_conditions",
                label: "Terms & Conditions (Optional)",
                type: "textarea",
                placeholder: "Plain text event terms, refund policy, conduct rules…",
                hint: "Optional plain text shown on the event page.",
              },
              {
                name: "connect_facebook",
                label: "Facebook URL (Optional)",
                half: true,
                placeholder: "https://facebook.com/...",
              },
              {
                name: "connect_instagram",
                label: "Instagram URL (Optional)",
                half: true,
                placeholder: "https://instagram.com/...",
              },
              {
                name: "connect_twitter",
                label: "X / Twitter URL (Optional)",
                half: true,
                placeholder: "https://x.com/...",
              },
              {
                name: "connect_linkedin",
                label: "LinkedIn URL (Optional)",
                half: true,
                placeholder: "https://linkedin.com/...",
              },
              {
                name: "categories",
                label: "Seating Categories & Ticket Tiers (BookMyShow Style)",
                type: "custom",
                hint: "Configure tiered seating (e.g. Platinum Front Row, Gold Center Arena, Silver Balcony). Ticket tiers automatically sync with matching prices and capacities.",
                render: ({ value, onChange }) => (
                  <EventCategoriesEditor value={value} onChange={onChange} />
                ),
              },
            ],
            toForm: (r: any) => {
              let parsedCategories: any[] = [];
              if (Array.isArray(r.categories)) {
                parsedCategories = r.categories;
              } else if (typeof r.categories === "string") {
                try {
                  parsedCategories = JSON.parse(r.categories);
                } catch {
                  parsedCategories = [];
                }
              }
              const cwu = r.connect_with_us && typeof r.connect_with_us === "object" ? r.connect_with_us : {};
              return {
                ...r,
                image_url: r.image_url || r.card_image_url || "",
                banner_url: r.banner_url || r.banner_image_url || "",
                categories: parsedCategories,
                cash_on_venue_enabled: r.cash_on_venue_enabled !== undefined ? Boolean(r.cash_on_venue_enabled) : true,
                you_should_know: r.you_should_know || "",
                terms_and_conditions: r.terms_and_conditions || "",
                connect_facebook: cwu.facebook || "",
                connect_instagram: cwu.instagram || "",
                connect_twitter: cwu.twitter || "",
                connect_linkedin: cwu.linkedin || "",
              };
            },
            toBody: (v) => {
              const cleanCategories = Array.isArray(v.categories)
                ? v.categories
                    .map((c: any) => ({
                      name: String(c.name || "").trim(),
                      price: c.price != null && !isNaN(Number(c.price)) ? Number(c.price) : 0,
                      capacity: c.capacity != null && c.capacity !== "" && !isNaN(Number(c.capacity)) ? Number(c.capacity) : null,
                      description: c.description ? String(c.description).trim() : null,
                    }))
                    .filter((c: any) => c.name)
                : [];

              const totalCatCap = cleanCategories.reduce((sum: number, c: any) => sum + (c.capacity ? Number(c.capacity) : 0), 0);
              const firstCatPrice = cleanCategories.length > 0 ? cleanCategories[0].price : 0;

              const cleanUrl = (val: any) => {
                const s = String(val || "").trim();
                return s ? s : null;
              };
              const fb = cleanUrl(v.connect_facebook);
              const ig = cleanUrl(v.connect_instagram);
              const tw = cleanUrl(v.connect_twitter);
              const li = cleanUrl(v.connect_linkedin);
              const hasSocial = Boolean(fb || ig || tw || li);

              return {
                title: v.title,
                description: v.description,
                image_url: v.image_url ? String(v.image_url).trim() : null,
                card_image_url: v.image_url ? String(v.image_url).trim() : null,
                banner_url: v.banner_url ? String(v.banner_url).trim() : null,
                banner_image_url: v.banner_url ? String(v.banner_url).trim() : null,
                date: v.date,
                time: v.time || null,
                venue: v.venue,
                capacity: totalCatCap > 0 ? totalCatCap : (Number(v.capacity) || 0),
                price: Number(v.price) > 0 ? Number(v.price) : firstCatPrice,
                categories: cleanCategories,
                registration_deadline: v.registration_deadline || null,
                event_status: v.event_status,
                is_published: !!v.is_published,
                is_visible: !!v.is_visible,
                registration_enabled: !!v.registration_enabled,
                ticket_enabled: !!v.ticket_enabled,
                cash_on_venue_enabled: v.cash_on_venue_enabled !== undefined ? !!v.cash_on_venue_enabled : true,
                you_should_know: cleanUrl(v.you_should_know),
                terms_and_conditions: cleanUrl(v.terms_and_conditions),
                connect_with_us: hasSocial ? { facebook: fb, instagram: ig, twitter: tw, linkedin: li } : null,
                display_order: Number(v.display_order) || 0,
              };
            },
          }}
        />
      ) : (
        <EventBookingsInspector
          events={eventsList}
          selectedEventId={selectedEventId}
          onSelectEvent={setSelectedEventId}
        />
      )}

      {/* ── Quick Event Bookings Modal ── */}
      {modalEvent && (
        <EventBookingsModal
          event={modalEvent}
          onClose={() => setModalEvent(null)}
          onOpenFullTab={() => {
            const eid = String(rowId(modalEvent));
            setModalEvent(null);
            setSelectedEventId(eid);
            setActiveTab("bookings");
          }}
        />
      )}

      {/* ── Smart Share Links Modal ── */}
      {shareEvent && (
        <EventShareModal
          event={shareEvent}
          onClose={() => setShareEvent(null)}
        />
      )}

      {/* ── Event Volunteers & Gate Scanner Access Modal ── */}
      {volunteersModalEvent && (
        <EventVolunteersModal
          event={volunteersModalEvent}
          onClose={() => setVolunteersModalEvent(null)}
          onUpdated={() => {
            fetchEvents();
          }}
        />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   2. EVENT BOOKINGS & ATTENDANCE INSPECTOR (Option B: Live Dashboard)
   ═══════════════════════════════════════════════════════════════════ */

function EventBookingsInspector({
  events,
  selectedEventId,
  onSelectEvent,
}: {
  events: any[];
  selectedEventId: string;
  onSelectEvent: (id: string) => void;
}) {
  const { push } = useToast();
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [attendanceFilter, setAttendanceFilter] = useState<"ALL" | "PRESENT" | "ABSENT">("ALL");
  const [paymentFilter, setPaymentFilter] = useState<"ALL" | "ONLINE" | "CASH">("ALL");
  const [search, setSearch] = useState<string>("");
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<any>(null);

  const [volunteerReport, setVolunteerReport] = useState<any>(null);
  const [selectedVolunteerEmail, setSelectedVolunteerEmail] = useState<string>("ALL");
  const [expandedVolunteerEmail, setExpandedVolunteerEmail] = useState<string | null>(null);
  const [auditModalOpen, setAuditModalOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  const loadBookings = useCallback(async (isSilent = false) => {
    if (!selectedEventId) {
      setData(null);
      setVolunteerReport(null);
      return;
    }
    if (!isSilent) {
      setLoading(true);
    }
    try {
      const [res, rep] = await Promise.all([
        cmsApi.listEventBookings(selectedEventId, { limit: 500 }),
        eventVolunteersApi.getEventVolunteerReport(selectedEventId).catch(() => null),
      ]);
      setData(res);
      setVolunteerReport(rep);
      setError(null);
    } catch (e: any) {
      if (!isSilent) setError(e?.message || "Failed to load bookings for the selected event.");
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [selectedEventId]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  // Real-time synchronization: instantly updates booking lists, admission stats, and volunteer metrics
  useRealtimeSubscription(
    selectedEventId ? [`event:${selectedEventId}`, "admin:events", "admin:volunteers"] : ["admin:events"],
    () => {
      loadBookings(true);
    },
    0
  );

  const currentEvent = useMemo(() => {
    return events.find((e) => String(rowId(e)) === selectedEventId) || null;
  }, [events, selectedEventId]);

  const rawBookings: any[] = data?.bookings || toRows(data) || [];
  // 1. Order/Booking counts (people/groups who placed bookings)
  const totalBookingsCount = rawBookings.length;
  const totalCount = data?.total ?? rawBookings.length;

  // 2. Ticket counts (total individual seats / gate passes issued)
  const totalTicketsCount =
    data?.total_tickets ??
    rawBookings.reduce((s: number, b: any) => s + Number(b.quantity || 1), 0);
  const totalTickets = totalTicketsCount;

  const totalRevenue =
    data?.total_revenue ??
    rawBookings.reduce(
      (s: number, b: any) =>
        s +
        (b.booking_status === "CONFIRMED" || b.payment_status === "PAID"
          ? Number(b.total_amount || 0)
          : 0),
      0
    );

  // Distinguishes Bookings (Orders) from Tickets (Individual Passes)
  const isPresentBooking = (b: any) =>
    Boolean(b.is_present || b.attendance_status === "PRESENT" || (b.tickets || []).some((t: any) => t.is_checked_in));

  const presentBookingsCount = rawBookings.filter(isPresentBooking).length;
  const absentBookingsCount = Math.max(0, totalBookingsCount - presentBookingsCount);
  const presentCount = presentBookingsCount;
  const absentCount = absentBookingsCount;

  // Tickets Admitted at venue entrance
  const admittedTicketsCount =
    volunteerReport?.total_admitted ??
    rawBookings.reduce((s: number, b: any) => {
      const isP = isPresentBooking(b);
      return s + (isP ? Number(b.checked_in_count || b.quantity || 1) : 0);
    }, 0);
  const pendingTicketsCount = Math.max(0, totalTicketsCount - admittedTicketsCount);
  const ticketTurnoutPercent =
    totalTicketsCount > 0 ? Math.min(100, Math.round((admittedTicketsCount / totalTicketsCount) * 100)) : 0;
  const turnoutPercent = ticketTurnoutPercent;

  const capacity = Number(currentEvent?.capacity || 0);
  const percentFilled = capacity > 0 ? Math.min(100, Math.round((totalTicketsCount / capacity) * 100)) : 0;

  // Online vs Cash breakdown: computes both Bookings count and individual Tickets count
  const onlineBookings = useMemo(() => {
    return rawBookings.filter((b: any) => {
      const pm = (b.payment_method || "").toUpperCase();
      return (
        pm === "ONLINE" ||
        (!pm && b.payment_status === "PAID") ||
        (pm !== "CASH" && pm !== "OFFLINE")
      );
    });
  }, [rawBookings]);
  const onlineBookingsCount = onlineBookings.length;

  const onlineTicketsCount = useMemo(() => {
    return onlineBookings.reduce((sum: number, b: any) => sum + Number(b.quantity || 1), 0);
  }, [onlineBookings]);
  const onlineAttendeesCount = onlineTicketsCount;

  const onlineRevenue = useMemo(() => {
    return onlineBookings.reduce(
      (sum: number, b: any) =>
        sum +
        (b.booking_status === "CONFIRMED" || b.payment_status === "PAID"
          ? Number(b.total_amount || 0)
          : 0),
      0
    );
  }, [onlineBookings]);

  const cashBookings = useMemo(() => {
    return rawBookings.filter((b: any) => {
      const pm = (b.payment_method || "").toUpperCase();
      return pm === "CASH" || pm === "OFFLINE" || b.cash_payment === true;
    });
  }, [rawBookings]);
  const cashBookingsCount = cashBookings.length;

  const cashTicketsCount = useMemo(() => {
    return cashBookings.reduce((sum: number, b: any) => sum + Number(b.quantity || 1), 0);
  }, [cashBookings]);
  const cashAttendeesCount = cashTicketsCount;

  const cashRevenue = useMemo(() => {
    return cashBookings.reduce(
      (sum: number, b: any) => sum + Number(b.total_amount || 0),
      0
    );
  }, [cashBookings]);

  const cashCollectedBookings = useMemo(() => {
    return cashBookings.filter((b: any) => {
      return (
        b.cash_collected === true ||
        b.cash_collect_done === true ||
        b.cash_status === "COLLECTED" ||
        b.cash_status === "APPROVED" ||
        b.payment_status === "PAID"
      );
    });
  }, [cashBookings]);

  const cashPendingBookings = useMemo(() => {
    return cashBookings.filter((b: any) => {
      return !(
        b.cash_collected === true ||
        b.cash_collect_done === true ||
        b.cash_status === "COLLECTED" ||
        b.cash_status === "APPROVED" ||
        b.payment_status === "PAID"
      );
    });
  }, [cashBookings]);

  const cashCollectedRevenue = useMemo(() => {
    return cashCollectedBookings.reduce((sum: number, b: any) => sum + Number(b.total_amount || 0), 0);
  }, [cashCollectedBookings]);

  const cashPendingRevenue = useMemo(() => {
    return cashPendingBookings.reduce((sum: number, b: any) => sum + Number(b.total_amount || 0), 0);
  }, [cashPendingBookings]);

  const cashCollectedTicketsCount = useMemo(() => {
    return cashCollectedBookings.reduce((sum: number, b: any) => sum + Number(b.quantity || 1), 0);
  }, [cashCollectedBookings]);

  const cashPendingTicketsCount = useMemo(() => {
    return cashPendingBookings.reduce((sum: number, b: any) => sum + Number(b.quantity || 1), 0);
  }, [cashPendingBookings]);

  // 2. Assigned Volunteers & Volunteer-Wise Statistics
  const assignedVolunteersList = useMemo(() => {
    if (volunteerReport?.volunteers && volunteerReport.volunteers.length > 0) {
      return volunteerReport.volunteers;
    }
    const evVols = Array.isArray(currentEvent?.volunteers) ? currentEvent.volunteers : [];
    return evVols.map((v: any) => ({
      volunteer_name: typeof v === "string" ? v : v.name || v.email,
      volunteer_email: typeof v === "string" ? v : v.email,
      role: typeof v === "string" ? "Gate Scanner" : v.role || "Gate Scanner",
      phone: typeof v === "string" ? "" : v.phone || "",
      total_entries: 0,
      online_payments: 0,
      cash_payments: 0,
      cash_collected: 0,
      attendees: [],
    }));
  }, [volunteerReport, currentEvent]);

  const totalAssignedVolunteers = assignedVolunteersList.length;

  // Single-click manual Tick (✓) attendance handler
  const handleToggleAttendance = async (booking: any) => {
    if (!selectedEventId) return;
    const bid = booking.booking_id || booking.registration_id || rowId(booking);
    const isCurrentlyPresent = Boolean(
      booking.is_present || booking.attendance_status === "PRESENT" || (booking.tickets || []).some((t: any) => t.is_checked_in)
    );
    const newStatus = !isCurrentlyPresent;

    // Optimistic UI update
    setData((prev: any) => {
      if (!prev) return prev;
      const bList = (prev.bookings || []).map((b: any) => {
        const itemBid = b.booking_id || b.registration_id || rowId(b);
        if (itemBid === bid || b.booking_reference === booking.booking_reference) {
          return {
            ...b,
            is_present: newStatus,
            attendance_status: newStatus ? "PRESENT" : "ABSENT",
            attended_at: newStatus ? new Date().toISOString() : null,
            tickets: (b.tickets || []).map((t: any) => ({ ...t, is_checked_in: newStatus })),
          };
        }
        return b;
      });
      return { ...prev, bookings: bList };
    });

    try {
      await cmsApi.updateEventAttendance(selectedEventId, bid, newStatus);
      push("success", `${booking.user_name || "Attendee"} marked ${newStatus ? "PRESENT (✓)" : "ABSENT"}.`);
    } catch (e: any) {
      push("error", e?.message || "Failed to update attendance.");
      loadBookings();
    }
  };

  // Bulk Check-in handler
  const handleBulkAttendance = async () => {
    if (!selectedEventId || filteredBookings.length === 0) return;
    const ids = filteredBookings
      .map((b) => b.booking_id || b.registration_id || rowId(b))
      .filter(Boolean);
    if (!window.confirm(`Mark all ${ids.length} visible attendee(s) as PRESENT at the venue?`)) return;

    try {
      await cmsApi.bulkUpdateEventAttendance(selectedEventId, ids, true);
      push("success", `Marked ${ids.length} attendees PRESENT.`);
      loadBookings();
    } catch (e: any) {
      push("error", e?.message || "Bulk check-in failed.");
    }
  };

  const filteredBookings = useMemo(() => {
    return rawBookings.filter((b: any) => {
      const matchStatus =
        statusFilter === "ALL" || (b.booking_status || "").toUpperCase() === statusFilter;
      
      const isP = Boolean(
        b.is_present || b.attendance_status === "PRESENT" || (b.tickets || []).some((t: any) => t.is_checked_in)
      );
      let matchAtt = true;
      if (attendanceFilter === "PRESENT") matchAtt = isP;
      if (attendanceFilter === "ABSENT") matchAtt = !isP;

      const isCash =
        (b.payment_method || "").toUpperCase() === "CASH" ||
        (b.payment_method || "").toUpperCase() === "OFFLINE" ||
        b.cash_payment === true;
      let matchPay = true;
      if (paymentFilter === "ONLINE") matchPay = !isCash;
      if (paymentFilter === "CASH") matchPay = isCash;

      const s = search.toLowerCase().trim();
      const matchSearch =
        !s ||
        (b.booking_reference || "").toLowerCase().includes(s) ||
        (b.user_email || "").toLowerCase().includes(s) ||
        (b.user_name || "").toLowerCase().includes(s) ||
        (b.user_phone || "").toLowerCase().includes(s) ||
        (b.holder_names || []).some((h: string) => h.toLowerCase().includes(s));

      let matchVolunteer = true;
      if (selectedVolunteerEmail !== "ALL") {
        const vEmail = selectedVolunteerEmail.toLowerCase();
        matchVolunteer =
          (b.checked_in_by || "").toLowerCase() === vEmail ||
          (b.cash_collected_by || "").toLowerCase() === vEmail ||
          (b.tickets || []).some(
            (t: any) =>
              (t.checked_in_by || "").toLowerCase() === vEmail ||
              (t.cash_collected_by || "").toLowerCase() === vEmail
          );
      }

      return matchStatus && matchAtt && matchPay && matchSearch && matchVolunteer;
    });
  }, [rawBookings, statusFilter, attendanceFilter, paymentFilter, search, selectedVolunteerEmail]);

  const eventOptions = [
    { value: "", label: "— Select an Event —" },
    ...events.map((e) => ({
      value: String(rowId(e)),
      label: `${e.title} · ${formatDate(e.date)}`,
    })),
  ];

  const handleExportCsv = () => {
    exportAttendeesToCsv(currentEvent?.title || "event", filteredBookings);
  };

  const handleExportFinalPresent = () => {
    exportFinalPresentListToCsv(currentEvent?.title || "event", rawBookings);
  };

  const bookingColumns: Column<any>[] = [
{
  key: "booking_reference",
  header: "Booking Ref",
  render: (r: any) => (
    <div>
      <span className="font-mono text-xs font-bold text-[var(--brand)]">
        {r.booking_reference || rowId(r)}
      </span>
      <span className="block text-[11px] text-[var(--fg-subtle)]">
        {formatDate(r.booked_at || r.created_at, true)}
      </span>
    </div>
  ),
},
{
  key: "user",
  header: "Buyer / Contact",
  render: (r: any) => (
    <div className="text-xs">
      <p className="font-semibold text-white">{r.user_name || "Attendee"}</p>
      <p className="font-mono text-[11px] text-[var(--fg-muted)] truncate max-w-[180px]">
        {r.user_email}
      </p>
      {r.user_phone ? (
        <p className="text-[11px] text-[var(--fg-subtle)] font-mono">{r.user_phone}</p>
      ) : (
        <span className="text-[10px] text-[var(--fg-subtle)]">No phone</span>
      )}
    </div>
  ),
},
{
  key: "ticket_type",
  header: "Tier / Pass",
  render: (r: any) => (
    <div className="text-xs">
      <span className="inline-block rounded bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-medium capitalize text-[var(--brand)] border border-[var(--border)]">
        {String(r.ticket_type || r.category || "general").replace(/_/g, " ")}
      </span>
    </div>
  ),
},
{
  key: "quantity",
  header: "Tickets / Amount",
  render: (r: any) => (
    <div className="text-xs">
      <span className="font-bold text-white">
        {r.quantity} ticket{r.quantity > 1 ? "s" : ""}
      </span>
      <span className="block font-mono text-[11px] text-[var(--fg-muted)]">
        {formatINR(r.total_amount)}
      </span>
    </div>
  ),
},
{
  key: "payment_status",
  header: "Payment Mode",
  render: (r: any) => {
    const isCash =
      (r.payment_method || "").toUpperCase() === "CASH" ||
      (r.payment_method || "").toUpperCase() === "OFFLINE" ||
      r.cash_payment === true;
    const isCollected = r.cash_status === "COLLECTED" || r.cash_collect_done === true;
    const rawPayStatus = (r.payment_status || "").toUpperCase();
    const rawBookStatus = (r.booking_status || "").toUpperCase();
    const isOnlinePaid = ["PAID", "SUCCESS", "NOT_REQUIRED"].includes(rawPayStatus);
    const isCancelledOrExpired = ["CANCELLED", "EXPIRED"].includes(rawBookStatus) || rawPayStatus === "FAILED";
    return (
      <div className="flex flex-col gap-1 text-xs">
        {isCash ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase w-fit border",
              isCollected
                ? "border-amber-500/40 bg-amber-500/20 text-amber-300"
                : "border-amber-400/30 bg-amber-400/10 text-amber-400"
            )}
          >
            <Banknote className="size-3" />
            {isCollected ? "Cash Collected" : "Cash At Gate"}
          </span>
        ) : isOnlinePaid ? (
          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400 uppercase w-fit">
            <CreditCard className="size-3" /> Online Paid
          </span>
        ) : isCancelledOrExpired ? (
          <span className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-400 uppercase w-fit">
            <CreditCard className="size-3" /> {rawBookStatus === "EXPIRED" ? "Expired (Unpaid)" : "Cancelled"}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 uppercase w-fit">
            <Clock className="size-3" /> Payment Pending
          </span>
        )}
        <span className="font-mono text-[10px] text-[var(--fg-muted)]">
          {r.booking_status}
        </span>
      </div>
    );
  },
},
{
  key: "admitted_by",
  header: "Admitted By (Gate)",
  render: (r: any) => {
    const admittedBy =
      r.checked_in_by ||
      r.cash_collected_by ||
      (r.tickets || []).find((t: any) => t.checked_in_by)?.checked_in_by;
    if (!admittedBy) {
      return <span className="text-[11px] text-[var(--fg-subtle)] font-mono italic">Awaiting Gate</span>;
    }
    return (
      <div className="flex items-center gap-1.5 font-mono text-xs">
        <ShieldCheck className="size-3.5 text-emerald-400 shrink-0" />
        <span className="font-semibold text-emerald-300 truncate max-w-[130px]" title={admittedBy}>
          {admittedBy}
        </span>
      </div>
    );
  },
},
{
  key: "attendance",
  header: "Gate Attendance (✓)",
  render: (r: any) => {
    const isPresent = Boolean(
      r.is_present || r.attendance_status === "PRESENT" || (r.tickets || []).some((t: any) => t.is_checked_in)
    );
    return (
      <div className="flex items-center gap-2">
        {isPresent ? (
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.2)]">
              <Check className="size-3 stroke-[3]" /> PRESENT
            </span>
            <button
              type="button"
              onClick={() => handleToggleAttendance(r)}
              className="text-[10px] text-[var(--fg-subtle)] hover:text-red-400 transition-colors underline"
              title="Revert check-in to absent"
            >
              Untick
            </button>
          </div>
        ) : (r.booking_status || "").toUpperCase() !== "CONFIRMED" ? (
          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-mono text-amber-300">
            {r.booking_status || "UNCONFIRMED"}
          </span>
        ) : (
          <button
            type="button"
            onClick={() => handleToggleAttendance(r)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-400 hover:bg-emerald-500 hover:text-black transition-all shadow-sm"
            title="Mark attendee as PRESENT (✓)"
          >
            <Check className="size-3.5 stroke-[2.5]" /> Mark Present
          </button>
        )}
      </div>
    );
  },
},
{
  key: "__actions",
  header: "Passes",
  className: "text-right",
  render: (r: any) => (
    <Button
      size="sm"
      variant="secondary"
      onClick={() => {
        setSelectedBooking(r);
        setDetailModalOpen(true);
      }}
      title="Inspect holder names & digital tickets"
    >
      <Eye className="size-3.5" /> View
    </Button>
  ),
},
  ];

  const bookingCell = (key: string, r: any) => {
    const col = bookingColumns.find((c) => c.key === key);
    return col?.render ? col.render(r) : null;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* ── Event Selector & Header ── */}
      <Panel
        className="border-[var(--brand)]/30 bg-[var(--surface)]"
        title={
          <div className="flex items-center gap-2">
            <Users className="size-4 text-[var(--brand)]" />
            <span>Select Event for Live Gate Attendance &amp; Headcount</span>
          </div>
        }
        subtitle="Live attendee roster with single-click manual tick (✓) presence verification, overbooking locks, and final export."
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-[280px] max-w-md flex-1">
            <label htmlFor="event-inspect-select" className="mb-1.5 block text-xs font-semibold text-[var(--fg-muted)]">
              Choose Event
            </label>
            <Select
              id="event-inspect-select"
              value={selectedEventId}
              onChange={(e) => onSelectEvent(e.target.value)}
              options={eventOptions}
              className="h-10 text-xs font-medium"
            />
          </div>

          {currentEvent && (
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-xs">
              <div>
                <p className="text-[11px] text-[var(--fg-muted)]">Event Date</p>
                <p className="font-semibold">{formatDate(currentEvent.date)}{currentEvent.time ? ` · ${currentEvent.time}` : ""}</p>
              </div>
              <div className="h-6 w-px bg-[var(--border)]" />
              <div>
                <p className="text-[11px] text-[var(--fg-muted)]">Venue</p>
                <p className="font-semibold">{currentEvent.venue || "TBA"}</p>
              </div>
              <div className="h-6 w-px bg-[var(--border)]" />
              <div>
                <p className="text-[11px] text-[var(--fg-muted)]">Capacity</p>
                <p className="font-semibold font-mono">{capacity > 0 ? `${totalTickets} / ${capacity} (${percentFilled}%)` : "Unlimited"}</p>
              </div>
              <div className="h-6 w-px bg-[var(--border)]" />
              <div>
                <p className="text-[11px] text-[var(--fg-muted)]">Status</p>
                <StatusBadge value={currentEvent.event_status} />
              </div>
            </div>
          )}
        </div>
      </Panel>

      {!selectedEventId ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-12 text-center">
          <Users className="mx-auto size-10 text-[var(--fg-subtle)]" />
          <h3 className="mt-3 text-sm font-semibold">Please select an event above</h3>
          <p className="mt-1 text-xs text-[var(--fg-muted)]">
            Pick an event from the dropdown to see who booked tickets, user contact info, and mark live attendance.
          </p>
        </div>
      ) : (
        <>
          {/* ── 1. Key Metric Stat Cards: Payment Summary & Assigned Volunteers ── */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {/* Card 1: Online Tickets */}
            <div className="rounded-2xl border border-sky-500/25 bg-[var(--surface-2)] p-4 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">Online Payments</span>
                <div className="grid size-9 place-items-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
                  <CreditCard className="size-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-black text-white">{formatNumber(onlineTicketsCount)}</span>
                <span className="text-xs font-bold text-sky-300">Online Tickets</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--fg-subtle)] border-t border-[var(--border)] pt-2">
                <span>{onlineBookingsCount} Bookings (Orders)</span>
                <span className="font-mono font-bold text-sky-300">{formatINR(onlineRevenue)}</span>
              </div>
            </div>

            {/* Card 2: Cash Tickets */}
            <div className="rounded-2xl border border-amber-500/25 bg-[var(--surface-2)] p-4 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">Cash Spot Passes</span>
                <div className="grid size-9 place-items-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
                  <Banknote className="size-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-black text-white">{formatNumber(cashTicketsCount)}</span>
                <span className="text-xs font-bold text-amber-300">Cash Tickets</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--fg-subtle)] border-t border-[var(--border)] pt-2">
                <span>
                  <strong className="text-emerald-400 font-mono">{formatINR(cashCollectedRevenue)}</strong> collected · <span className="text-amber-300 font-mono">{formatINR(cashPendingRevenue)}</span> pending
                </span>
                <span className="font-mono text-[10px] text-[var(--fg-muted)]">
                  {cashCollectedTicketsCount}/{cashTicketsCount} paid
                </span>
              </div>
            </div>

            {/* Card 3: Assigned Volunteers */}
            <div className="rounded-2xl border border-purple-500/25 bg-[var(--surface-2)] p-4 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-400">Assigned Volunteers</span>
                <div className="grid size-9 place-items-center rounded-xl border border-purple-500/30 bg-purple-500/10 text-purple-400">
                  <ShieldCheck className="size-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-black text-white">{formatNumber(totalAssignedVolunteers)}</span>
                <span className="text-xs font-bold text-purple-300">Volunteers Assigned</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--fg-subtle)] border-t border-[var(--border)] pt-2">
                <span>Authorized Gate Staff:</span>
                <span className="font-mono font-bold text-purple-300">{assignedVolunteersList.length} staff</span>
              </div>
            </div>

            {/* Card 4: Gate Admissions */}
            <div className="rounded-2xl border border-emerald-500/25 bg-[var(--surface-2)] p-4 shadow-sm relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Gate Admissions</span>
                <div className="grid size-9 place-items-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                  <CheckCircle2 className="size-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-black text-white">
                  {formatNumber(admittedTicketsCount)}
                </span>
                <span className="text-xs font-semibold text-[var(--fg-muted)]">
                  of {totalTicketsCount} Tickets Admitted
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--fg-subtle)] border-t border-[var(--border)] pt-2">
                <span>{turnoutPercent}% Ticket Turnout</span>
                <span className="font-mono font-bold text-amber-300">{pendingTicketsCount} pending gate</span>
              </div>
            </div>
          </div>

          {/* ── 2. Individual Volunteer-Wise Entry & Cash Collection Section ── */}
          <Panel
            title={
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="size-4 text-purple-400" />
                <span>Assigned Volunteers &amp; Gate Activity</span>
                <Badge tone="primary">{totalAssignedVolunteers} Volunteers Assigned</Badge>
              </div>
            }
            subtitle="Click on any assigned volunteer below to inspect their individual gate admissions, cash collections, and admitted attendee roster."
            action={
              selectedVolunteerEmail !== "ALL" ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setSelectedVolunteerEmail("ALL")}
                  className="text-xs"
                >
                  ✕ Clear Volunteer Roster Filter
                </Button>
              ) : undefined
            }
          >
            {assignedVolunteersList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--fg-muted)]">
                No volunteers currently assigned to this event. You can assign gate volunteers using the "Volunteers" button on the event card.
              </div>
            ) : (
              <div className="space-y-3">
                {assignedVolunteersList.map((vol: any, idx: number) => {
                  const isExpanded = expandedVolunteerEmail === vol.volunteer_email;
                  const isFiltered = selectedVolunteerEmail === vol.volunteer_email;
                  const entries = Number(vol.total_entries || 0);
                  const cashAttendees = Number(vol.cash_payments || 0);
                  const cashAmount = Number(vol.cash_collected || 0);
                  const onlineAttendees = Number(vol.online_payments || 0);
                  const attendeesList: any[] = vol.attendees || [];

                  return (
                    <div
                      key={vol.volunteer_email || idx}
                      className={cn(
                        "rounded-xl border transition-all overflow-hidden",
                        isFiltered
                          ? "border-purple-500/60 bg-purple-500/10 shadow-md"
                          : isExpanded
                          ? "border-[var(--border)] bg-[var(--surface-3)]/90"
                          : "border-[var(--border)] bg-[var(--surface-2)]/60 hover:border-purple-500/40"
                      )}
                    >
                      {/* Volunteer Header Bar (Clickable) */}
                      <div
                        onClick={() =>
                          setExpandedVolunteerEmail((prev) =>
                            prev === vol.volunteer_email ? null : vol.volunteer_email
                          )
                        }
                        className="flex flex-wrap items-center justify-between gap-3 p-3.5 cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-purple-500/30 bg-purple-500/20 font-bold text-purple-300 text-xs">
                            {vol.volunteer_name ? vol.volunteer_name[0].toUpperCase() : "V"}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white text-xs">{vol.volunteer_name || "Volunteer"}</span>
                              <span className="rounded bg-[var(--surface-3)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)] border border-[var(--border)]">
                                {vol.role || "Gate Scanner"}
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-[var(--fg-muted)]">
                              {vol.volunteer_email} {vol.phone ? `· ${vol.phone}` : ""}
                            </div>
                          </div>
                        </div>

                        {/* 3 Dedicated Volunteer Metrics */}
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs">
                          {/* Admitted Count */}
                          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-400 font-medium">
                            <CheckCircle2 className="size-3.5 text-emerald-400" />
                            <span>
                              <strong className="font-bold">{entries}</strong> Admitted
                            </span>
                          </div>

                          {/* Cash Attendees */}
                          <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-300 font-medium">
                            <Banknote className="size-3.5 text-amber-400" />
                            <span>
                              <strong className="font-bold">{cashAttendees}</strong> Cash Attendees
                            </span>
                          </div>

                          {/* Cash Amount */}
                          <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-amber-200 font-medium">
                            <span>Collected:</span>
                            <strong className="font-mono font-bold text-amber-300">
                              ₹{cashAmount.toLocaleString("en-IN")}
                            </strong>
                          </div>

                          {/* Expand/Collapse Chevron Button */}
                          <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--fg-muted)] hover:text-white pl-1">
                            <span>{isExpanded ? "Hide Details" : "View Details"}</span>
                            {isExpanded ? (
                              <ChevronUp className="size-3.5" />
                            ) : (
                              <ChevronDown className="size-3.5" />
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Expandable Volunteer Details Section */}
                      {isExpanded && (
                        <div className="border-t border-[var(--border)] bg-[var(--surface-1)]/60 p-4 space-y-3 animate-in fade-in duration-150">
                          <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--surface-2)] p-3 rounded-xl border border-[var(--border)] text-xs">
                            <div className="flex flex-wrap items-center gap-4">
                              <div>
                                <span className="text-[10px] uppercase font-bold text-[var(--fg-subtle)] block">Admitted by {vol.volunteer_name}:</span>
                                <span className="text-sm font-bold text-emerald-400 font-mono">{entries} Attendees</span>
                              </div>
                              <div className="h-6 w-px bg-[var(--border)]" />
                              <div>
                                <span className="text-[10px] uppercase font-bold text-[var(--fg-subtle)] block">Cash Collected:</span>
                                <span className="text-sm font-bold text-amber-300 font-mono">₹{cashAmount.toLocaleString("en-IN")} ({cashAttendees} attendees)</span>
                              </div>
                              <div className="h-6 w-px bg-[var(--border)]" />
                              <div>
                                <span className="text-[10px] uppercase font-bold text-[var(--fg-subtle)] block">Online Paid Admitted:</span>
                                <span className="text-sm font-bold text-sky-400 font-mono">{onlineAttendees} Attendees</span>
                              </div>
                            </div>

                            <Button
                              size="sm"
                              variant={isFiltered ? "primary" : "secondary"}
                              onClick={() =>
                                setSelectedVolunteerEmail((prev) =>
                                  prev === vol.volunteer_email ? "ALL" : vol.volunteer_email
                                )
                              }
                              className="text-xs h-8"
                            >
                              <Filter className="size-3" />
                              {isFiltered ? "Clear Volunteer Filter" : `Filter Master Roster to ${vol.volunteer_name || "this Volunteer"}`}
                            </Button>
                          </div>

                          {/* Detailed Attendee Ledger for this Volunteer */}
                          {attendeesList.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-xs text-[var(--fg-muted)]">
                              No ticket scans or cash collections recorded yet by {vol.volunteer_name} for this event.
                            </div>
                          ) : (
                            <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                              <table className="w-full text-left text-xs">
                                <thead>
                                  <tr className="border-b border-[var(--border)] bg-[var(--surface-3)] text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                                    <th className="px-3 py-2.5">Attendee / Pass Holder</th>
                                    <th className="px-3 py-2.5">Seat(s)</th>
                                    <th className="px-3 py-2.5 text-center">Qty</th>
                                    <th className="px-3 py-2.5">Payment Method</th>
                                    <th className="px-3 py-2.5 text-right">Cash Collected</th>
                                    <th className="px-3 py-2.5">Admitted Time</th>
                                    <th className="px-3 py-2.5">Ticket Ref</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--border)]">
                                  {attendeesList.map((att: any, aIdx: number) => {
                                    const isCash =
                                      (att.payment_method || "").toUpperCase() === "CASH" ||
                                      (att.payment_method || "").toUpperCase() === "OFFLINE";
                                    return (
                                      <tr key={att.ticket_ref || aIdx} className="hover:bg-[var(--surface-3)]/50">
                                        <td className="px-3 py-2">
                                          <div className="font-semibold text-white">{att.attendee_name || "Attendee"}</div>
                                          <div className="font-mono text-[10px] text-[var(--fg-muted)]">{att.attendee_email || att.attendee_phone || "—"}</div>
                                        </td>
                                        <td className="px-3 py-2 font-mono text-purple-300 font-medium">
                                          {att.seat || (att.seats && att.seats.length ? att.seats.join(", ") : "—")}
                                        </td>
                                        <td className="px-3 py-2 text-center font-mono font-bold">
                                          {att.quantity || 1}
                                        </td>
                                        <td className="px-3 py-2">
                                          {isCash ? (
                                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                              <Banknote className="size-2.5" /> Cash Spot
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 rounded bg-sky-500/15 border border-sky-500/30 px-1.5 py-0.5 text-[10px] font-bold text-sky-400">
                                              <CreditCard className="size-2.5" /> Online
                                            </span>
                                          )}
                                        </td>
                                        <td className="px-3 py-2 text-right font-mono font-bold">
                                          {isCash ? (
                                            <span className="text-amber-300">₹{Number(att.amount || 0).toLocaleString("en-IN")}</span>
                                          ) : (
                                            <span className="text-[var(--fg-subtle)]">—</span>
                                          )}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-[11px] text-[var(--fg-muted)]">
                                          {att.checked_in_at ? formatDate(att.checked_in_at, true) : "—"}
                                        </td>
                                        <td className="px-3 py-2 font-mono text-[10px] text-[var(--fg-subtle)]">
                                          {att.ticket_ref || att.booking_reference || "—"}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          {/* ── 3. Attendance & Payment Filter Controls ── */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              {/* Payment Filter */}
              <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1">
                <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] flex items-center gap-1">
                  <CreditCard className="size-3" /> Payment:
                </span>
                <button
                  type="button"
                  onClick={() => setPaymentFilter("ALL")}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                    paymentFilter === "ALL"
                      ? "bg-white text-black shadow-sm font-bold"
                      : "text-[var(--fg-muted)] hover:text-white"
                  )}
                >
                  All ({totalBookingsCount} Bookings · {totalTicketsCount} Tickets)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentFilter("ONLINE")}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer",
                    paymentFilter === "ONLINE"
                      ? "bg-sky-500 text-black shadow-sm font-bold"
                      : "text-sky-400 hover:text-sky-300"
                  )}
                >
                  {onlineTicketsCount} Online Tickets
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentFilter("CASH")}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer",
                    paymentFilter === "CASH"
                      ? "bg-amber-500 text-black shadow-sm font-bold"
                      : "text-amber-400 hover:text-amber-300"
                  )}
                >
                  {cashTicketsCount} Cash Tickets
                </button>
              </div>

              {/* Attendance Filter */}
              <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1">
                <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] flex items-center gap-1">
                  <CheckCircle2 className="size-3" /> Gate:
                </span>
                <button
                  type="button"
                  onClick={() => setAttendanceFilter("ALL")}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                    attendanceFilter === "ALL"
                      ? "bg-[var(--brand)] text-[var(--on-brand)] font-bold"
                      : "text-[var(--fg-muted)] hover:text-white"
                  )}
                >
                  All ({totalBookingsCount} Bookings)
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceFilter("PRESENT")}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer",
                    attendanceFilter === "PRESENT"
                      ? "bg-emerald-500 text-black font-bold shadow-sm"
                      : "text-emerald-400 hover:text-emerald-300"
                  )}
                >
                  {presentBookingsCount} Present ({admittedTicketsCount} Tickets Admitted)
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceFilter("ABSENT")}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                    attendanceFilter === "ABSENT"
                      ? "bg-rose-500 text-white font-bold shadow-sm"
                      : "text-[var(--fg-muted)] hover:text-rose-400"
                  )}
                >
                  {absentBookingsCount} Absent ({pendingTicketsCount} Tickets Pending Gate)
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={handleBulkAttendance}
                disabled={filteredBookings.length === 0}
                title="Mark all currently listed attendees as PRESENT"
              >
                <Check className="size-3.5 text-emerald-400" /> Bulk Check-In
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleExportFinalPresent}
                disabled={presentBookingsCount === 0}
                title="Export only present attendees for official closing records and certificates"
                className="border-emerald-500/40 text-emerald-400"
              >
                <Download className="size-3.5" /> Final Present List (CSV)
              </Button>
            </div>
          </div>

          {/* Active volunteer filter indicator bar */}
          {selectedVolunteerEmail !== "ALL" && (
            <div className="flex items-center justify-between rounded-xl border border-purple-500/30 bg-purple-500/10 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <Filter className="size-3.5 text-purple-400" />
                <span className="text-[var(--fg-muted)]">Filtering attendee roster admitted by:</span>
                <span className="font-semibold text-purple-300 font-mono">{selectedVolunteerEmail}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVolunteerEmail("ALL")}
                className="text-[11px] font-bold text-purple-400 hover:text-white underline cursor-pointer"
              >
                Show All Attendees
              </button>
            </div>
          )}

          {/* ── Main Bookings Panel ── */}
          <Panel
            title={
              <div className="flex items-center gap-2">
                <span>Attendee Ticket Roster &amp; Gate Verification</span>
                <Badge tone="neutral">{filteredBookings.length} Bookings</Badge>
              </div>
            }
            subtitle={`Showing ${filteredBookings.length} bookings (${filteredBookings.reduce((s, b) => s + Number(b.quantity || 1), 0)} tickets) for "${currentEvent?.title || "Selected Event"}"`}
            action={
              <div className="flex flex-wrap items-center gap-2.5">
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  options={[
                    { value: "ALL", label: "All Statuses" },
                    { value: "CONFIRMED", label: "Confirmed" },
                    { value: "PENDING", label: "Pending Payment" },
                    { value: "CANCELLED", label: "Cancelled" },
                  ]}
                  className="h-9 w-[130px] text-xs"
                />
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, phone, ref..."
                    className="h-9 w-[200px] rounded-xl border border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-3 text-xs outline-none focus:border-[var(--brand)]"
                  />
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleExportCsv}
                  disabled={filteredBookings.length === 0}
                  title="Export all attendee rows to CSV"
                >
                  <Download className="size-3.5" /> All CSV
                </Button>
                <Button size="sm" variant="secondary" onClick={loadBookings} title="Refresh live data">
                  <RefreshCw className="size-3.5" />
                </Button>
              </div>
            }
          >
            <DataTable
              rows={filteredBookings}
              loading={loading}
              error={error}
              onRetry={loadBookings}
              empty={{
                title: "No attendees found",
                body: search
                  ? "No attendees match your current search query."
                  : "No tickets have been booked for this event yet.",
              }}
              columns={bookingColumns}
              renderCard={(r: any) => (
                <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-3.5 shadow-sm transition-colors hover:border-[var(--brand)]/40 hover:bg-[var(--surface-2)]">
                  <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
                    <div className="min-w-[220px] flex-1">{bookingCell("user", r)}</div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      {bookingCell("booking_reference", r)}
                      {bookingCell("payment_status", r)}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-3 border-t border-[var(--border)] pt-3">
                    {bookingCell("ticket_type", r)}
                    {bookingCell("quantity", r)}
                    {bookingCell("attendance", r)}
                    <div className="ml-auto">{bookingCell("__actions", r)}</div>
                  </div>
                </article>
              )}
            />
          </Panel>
        </>
      )}

      {/* ── Booking Detail Modal ── */}
      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          open={detailModalOpen}
          onClose={() => setDetailModalOpen(false)}
        />
      )}

      {/* ── Event Volunteer Entry & Cash Audit Modal ── */}
      {auditModalOpen && currentEvent && (
        <EventVolunteersModal
          event={currentEvent}
          initialTab="report"
          onClose={() => setAuditModalOpen(false)}
          onUpdated={loadBookings}
        />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   3. EVENT BOOKINGS MODAL (Direct Pop-up from Table Row Action)
   ═══════════════════════════════════════════════════════════════════ */

function EventBookingsModal({
  event,
  onClose,
  onOpenFullTab,
}: {
  event: any;
  onClose: () => void;
  onOpenFullTab: () => void;
}) {
  const { push } = useToast();
  const eventId = String(rowId(event));
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const [selectedBooking, setSelectedBooking] = useState<any>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  const loadData = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    setError(null);
    try {
      const res = await cmsApi.listEventBookings(eventId, { limit: 500 });
      setData(res);
    } catch (e: any) {
      if (!isSilent) setError(e?.message || "Failed to load bookings for this event.");
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time synchronization
  useRealtimeSubscription(
    eventId ? [`event:${eventId}`, "admin:events"] : ["admin:events"],
    () => {
      loadData(true);
    },
    0
  );

  const rawBookings: any[] = data?.bookings || toRows(data) || [];
  const totalCount = data?.total ?? rawBookings.length;
  const totalTickets =
    data?.total_tickets ??
    rawBookings.reduce((s: number, b: any) => s + Number(b.quantity || 1), 0);
  const totalRevenue =
    data?.total_revenue ??
    rawBookings.reduce(
      (s: number, b: any) =>
        s +
        (b.booking_status === "CONFIRMED" || b.payment_status === "PAID"
          ? Number(b.total_amount || 0)
          : 0),
      0
    );

  const presentCount = rawBookings.filter(
    (b: any) => Boolean(b.is_present || b.attendance_status === "PRESENT" || (b.tickets || []).some((t: any) => t.is_checked_in))
  ).length;

  const handleToggleAttendance = async (booking: any) => {
    const bid = booking.booking_id || booking.registration_id || rowId(booking);
    const isCurrentlyPresent = Boolean(
      booking.is_present || booking.attendance_status === "PRESENT" || (booking.tickets || []).some((t: any) => t.is_checked_in)
    );
    const newStatus = !isCurrentlyPresent;

    setData((prev: any) => {
      if (!prev) return prev;
      const bList = (prev.bookings || []).map((b: any) => {
        const itemBid = b.booking_id || b.registration_id || rowId(b);
        if (itemBid === bid || b.booking_reference === booking.booking_reference) {
          return {
            ...b,
            is_present: newStatus,
            attendance_status: newStatus ? "PRESENT" : "ABSENT",
            attended_at: newStatus ? new Date().toISOString() : null,
            tickets: (b.tickets || []).map((t: any) => ({ ...t, is_checked_in: newStatus })),
          };
        }
        return b;
      });
      return { ...prev, bookings: bList };
    });

    try {
      await cmsApi.updateEventAttendance(eventId, bid, newStatus);
      push("success", `${booking.user_name || "Attendee"} marked ${newStatus ? "PRESENT (✓)" : "ABSENT"}.`);
    } catch (e: any) {
      push("error", e?.message || "Failed to update attendance.");
      loadData();
    }
  };

  const filteredBookings = useMemo(() => {
    return rawBookings.filter((b: any) => {
      const matchStatus =
        statusFilter === "ALL" || (b.booking_status || "").toUpperCase() === statusFilter;
      const s = search.toLowerCase().trim();
      const matchSearch =
        !s ||
        (b.booking_reference || "").toLowerCase().includes(s) ||
        (b.user_email || "").toLowerCase().includes(s) ||
        (b.user_name || "").toLowerCase().includes(s) ||
        (b.user_phone || "").toLowerCase().includes(s);
      return matchStatus && matchSearch;
    });
  }, [rawBookings, statusFilter, search]);

  const attendanceColumns: Column<any>[] = [
{
  key: "booking_reference",
  header: "Booking Ref",
  render: (r: any) => (
    <div>
      <span className="font-mono text-xs font-bold text-[var(--brand)]">
        {r.booking_reference || rowId(r)}
      </span>
      <span className="block text-[10px] text-[var(--fg-subtle)]">
        {formatDate(r.booked_at || r.created_at, true)}
      </span>
    </div>
  ),
},
{
  key: "user",
  header: "Attendee",
  render: (r: any) => (
    <div className="text-xs">
      <p className="font-semibold text-white">{r.user_name || "Attendee"}</p>
      <p className="font-mono text-[10.5px] text-[var(--fg-muted)] truncate max-w-[150px]">
        {r.user_email}
      </p>
    </div>
  ),
},
{
  key: "ticket_type",
  header: "Pass Tier",
  render: (r: any) => (
    <span className="rounded bg-[var(--surface-2)] px-2 py-0.5 text-[10.5px] font-medium capitalize text-[var(--brand)]">
      {String(r.ticket_type || r.category || "General").replace(/_/g, " ")}
    </span>
  ),
},
{
  key: "quantity",
  header: "Qty / Total",
  render: (r: any) => (
    <div className="text-xs">
      <span className="font-bold">{r.quantity} tix</span>
      <span className="block font-mono text-[10px] text-[var(--fg-muted)]">
        {formatINR(r.total_amount)}
      </span>
    </div>
  ),
},
{
  key: "attendance",
  header: "Attendance (✓)",
  render: (r: any) => {
    const isPresent = Boolean(
      r.is_present || r.attendance_status === "PRESENT" || (r.tickets || []).some((t: any) => t.is_checked_in)
    );
    return isPresent ? (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-400">
        <Check className="size-3 stroke-[3]" /> PRESENT
      </span>
    ) : (r.booking_status || "").toUpperCase() !== "CONFIRMED" ? (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[10.5px] font-mono text-amber-300">
        {r.booking_status || "UNCONFIRMED"}
      </span>
    ) : (
      <button
        type="button"
        onClick={() => handleToggleAttendance(r)}
        className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-bold text-emerald-400 hover:bg-emerald-500 hover:text-black transition-all"
      >
        <Check className="size-3" /> Mark Present
      </button>
    );
  },
},
{
  key: "__actions",
  header: "",
  render: (r: any) => (
    <button
      type="button"
      onClick={() => setSelectedBooking(r)}
      className="text-[11px] font-semibold text-[var(--brand)] hover:underline"
    >
      Details
    </button>
  ),
},
  ];

  const attendanceCell = (key: string, r: any) => {
    const col = attendanceColumns.find((c) => c.key === key);
    return col?.render ? col.render(r) : null;
  };

  return (
    <Modal
      open={!!event}
      onClose={onClose}
      wide
      title={`Live Attendance & Bookings: ${event.title}`}
      subtitle={`Scheduled for ${formatDate(event.date)}${event.time ? ` at ${event.time}` : ""} · ${event.venue || "Venue TBA"}`}
      footer={
        <div className="flex w-full items-center justify-between">
          <Button size="sm" variant="secondary" onClick={onOpenFullTab}>
            Open in Full Dedicated Attendance Tab →
          </Button>
          <Button size="sm" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 text-xs">
        {/* Quick summary stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <span className="text-[11px] text-[var(--fg-muted)] uppercase">Registered</span>
            <p className="mt-1 text-lg font-bold text-white">{totalCount}</p>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <span className="text-[11px] text-emerald-400 uppercase font-semibold">Present (✓)</span>
            <p className="mt-1 text-lg font-bold text-emerald-400">{presentCount}</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <span className="text-[11px] text-[var(--fg-muted)] uppercase">Tickets Issued</span>
            <p className="mt-1 text-lg font-bold text-white">{totalTickets}</p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <span className="text-[11px] text-[var(--fg-muted)] uppercase">Gross Revenue</span>
            <p className="mt-1 text-lg font-bold font-mono text-emerald-400">{formatINR(totalRevenue)}</p>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search attendee by name, email, phone, ref..."
              className="h-8 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] pl-8 pr-3 text-xs outline-none focus:border-[var(--brand)]"
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => exportFinalPresentListToCsv(event?.title || "event", rawBookings)}
              disabled={presentCount === 0}
              className="text-emerald-400 border-emerald-500/30"
            >
              <Download className="size-3 text-emerald-400" /> Export Present (CSV)
            </Button>
            <Button size="sm" variant="secondary" onClick={loadData}>
              <RefreshCw className="size-3" />
            </Button>
          </div>
        </div>

        {/* Attendance table */}
        <div className="max-h-[380px] overflow-y-auto rounded-xl border border-[var(--border)]">
          <DataTable
            rows={filteredBookings}
            loading={loading}
            error={error}
            onRetry={loadData}
            columns={attendanceColumns}
            renderCard={(r: any) => (
              <article className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-3.5 shadow-sm transition-colors hover:border-[var(--brand)]/40 hover:bg-[var(--surface-2)]">
                <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
                  <div className="min-w-[220px] flex-1">{attendanceCell("user", r)}</div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    {attendanceCell("booking_reference", r)}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-3 border-t border-[var(--border)] pt-3">
                  {attendanceCell("ticket_type", r)}
                  {attendanceCell("quantity", r)}
                  {attendanceCell("attendance", r)}
                  <div className="ml-auto">{attendanceCell("__actions", r)}</div>
                </div>
              </article>
            )}
          />
        </div>
      </div>

      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          open={!!selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}
    </Modal>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   4. SMART SHARE MODAL (WhatsApp, Telegram, Direct Link)
   ═══════════════════════════════════════════════════════════════════ */

function EventShareModal({
  event,
  onClose,
}: {
  event: any;
  onClose: () => void;
}) {
  const { push } = useToast();
  if (!event) return null;

  const eventId = String(rowId(event));
  const directBookingUrl = `https://upgradetalentsindia.in/events/${eventId}/book`;
  const shareRedirectUrl = `https://api.upgradetalentsindia.in/api/v1/share/event/${eventId}`;
  const shareText = `🎟️ Join '${event.title}' at ${event.venue || "Upgrade Talents"}! Book your tickets directly: ${directBookingUrl}`;

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    push("success", `${label} copied to clipboard!`);
  };

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
  const telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(directBookingUrl)}&text=${encodeURIComponent(shareText)}`;

  return (
    <Modal
      open={!!event}
      onClose={onClose}
      title="Share Event & Smart Direct Booking Links"
      subtitle={`Instant booking links for "${event.title}"`}
      footer={
        <Button size="sm" variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-4 text-xs">
        {/* Direct Booking Link */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-semibold text-white">Direct Ticket Booking URL</span>
            <span className="text-[10px] text-[var(--brand)] font-bold uppercase">Direct Deep Link</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={directBookingUrl}
              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--fg-muted)] outline-none"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => copyToClipboard(directBookingUrl, "Booking Link")}
            >
              <Copy className="size-3.5" /> Copy
            </Button>
            <Button
              size="sm"
              variant="ghost"
              href={directBookingUrl}
              target="_blank"
            >
              <ExternalLink className="size-3.5" />
            </Button>
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--fg-subtle)]">
            Users clicking this link bypass the overview and land directly on the BookMyShow visual seating arena.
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

        {/* Universal Backend Redirect */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="flex items-center justify-between mb-1">
            <span className="font-medium text-[var(--fg-muted)]">API Universal Redirect</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => copyToClipboard(shareRedirectUrl, "API Redirect URL")}
            >
              <Copy className="size-3" /> Copy
            </Button>
          </div>
          <p className="font-mono text-[10.5px] text-[var(--fg-subtle)] truncate">
            {shareRedirectUrl}
          </p>
        </div>
      </div>
    </Modal>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   5. IMAGE UPLOAD FIELD COMPONENT (16:9 & 9:16)
   ═══════════════════════════════════════════════════════════════════ */

function ImageUploadField({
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
            className="text-[11px] font-semibold text-red-400 hover:underline"
          >
            Clear image
          </button>
        )}
      </div>

      <div className="flex items-start gap-3">
        {value ? (
          <div className={cn("relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)] shrink-0 shadow-sm", aspectClass)}>
            <img src={value} alt="" className="size-full object-cover" />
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

/* ═══════════════════════════════════════════════════════════════════
   6. STAT CARD COMPONENT
   ═══════════════════════════════════════════════════════════════════ */

function StatCard({
  label,
  value,
  hint,
  Icon,
  accent,
  index = 0,
}: {
  label: string;
  value: string | number;
  hint?: string;
  Icon: any;
  accent?: boolean;
  index?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05 }}
      className={`card relative overflow-hidden p-5 ${
        accent ? "border-[var(--brand)]/40 bg-[var(--brand-soft)]/20" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11.5px] font-medium uppercase tracking-wider text-[var(--fg-muted)]">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-white">{value}</p>
          {hint && <p className="mt-1 text-[11.5px] text-[var(--fg-subtle)]">{hint}</p>}
        </div>
        <div
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
            accent
              ? "bg-[var(--brand)] text-[var(--on-brand)]"
              : "border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-muted)]"
          }`}
        >
          <Icon className="size-5" />
        </div>
      </div>
    </motion.div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   7. BOOKING DETAIL MODAL
   ═══════════════════════════════════════════════════════════════════ */

function BookingDetailModal({
  booking,
  open,
  onClose,
}: {
  booking: any;
  open: boolean;
  onClose: () => void;
}) {
  if (!booking) return null;

  const tickets: any[] = booking.tickets || [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title={`Ticket Pass: ${booking.booking_reference || "Booking"}`}
      subtitle={`Booked on ${formatDate(booking.booked_at || booking.created_at, true)}`}
      footer={
        <Button size="sm" variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="flex flex-col gap-6 text-xs">
        {/* Summary grid */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
              Buyer / Contact
            </h4>
            <p className="mt-2 text-sm font-bold text-white">{booking.user_name || "Attendee"}</p>
            <p className="font-mono text-xs text-[var(--fg-muted)]">{booking.user_email}</p>
            {booking.user_phone && (
              <p className="mt-0.5 font-mono text-xs text-[var(--fg-subtle)]">{booking.user_phone}</p>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
              Event &amp; Tier
            </h4>
            <p className="mt-2 text-sm font-bold text-white">{booking.event_title || "Event"}</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="rounded bg-[var(--brand-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
                {String(booking.ticket_type || booking.category || "General").replace(/_/g, " ")}
              </span>
              <span className="font-mono text-[var(--fg-muted)]">
                {booking.quantity} ticket{booking.quantity > 1 ? "s" : ""}
              </span>
            </div>
            <p className="mt-1 font-mono text-xs font-bold text-emerald-400">
              Total: {formatINR(booking.total_amount)}
            </p>
          </div>
        </div>

        {/* Issued Digital Tickets List */}
        <div>
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
            Individual Digital Tickets ({tickets.length})
          </h4>
          <div className="mt-3 flex flex-col gap-2.5">
            {tickets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-4 text-center text-[var(--fg-subtle)]">
                No individual ticket tokens generated yet.
              </div>
            ) : (
              tickets.map((t: any, idx: number) => (
                <div
                  key={t.ticket_ref || idx}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="grid size-8 place-items-center rounded-lg bg-[var(--brand-soft)] text-[var(--brand)] font-mono text-xs font-bold">
                      #{idx + 1}
                    </div>
                    <div>
                      <p className="font-mono font-bold text-white">{t.ticket_ref}</p>
                      <p className="text-[11px] text-[var(--fg-muted)]">
                        Holder: <span className="text-white">{t.holder_name || booking.user_name || "Guest"}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {t.is_checked_in ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-400">
                        <CheckCircle2 className="size-3" /> Checked-In
                        {t.check_in_time ? ` (${formatDate(t.check_in_time, true)})` : ""}
                      </span>
                    ) : (
                      <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--fg-subtle)]">
                        Not Checked-In
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   8. CSV EXPORT UTILITIES
   ═══════════════════════════════════════════════════════════════════ */

function exportAttendeesToCsv(eventTitle: string, bookings: any[]) {
  const headers = [
    "Booking Reference",
    "Attendee Name",
    "Email",
    "Phone",
    "Ticket Tier",
    "Quantity",
    "Total Amount (INR)",
    "Payment Status",
    "Booking Status",
    "Booked Date",
    "Digital Passes",
  ];

  const rows = bookings.map((b) => [
    `"${b.booking_reference || rowId(b) || ""}"`,
    `"${(b.user_name || "Attendee").replace(/"/g, '""')}"`,
    `"${(b.user_email || "").replace(/"/g, '""')}"`,
    `"${(b.user_phone || "").replace(/"/g, '""')}"`,
    `"${(b.ticket_type || b.category || "General").replace(/"/g, '""')}"`,
    b.quantity || 1,
    b.total_amount || 0,
    `"${b.payment_status || ""}"`,
    `"${b.booking_status || ""}"`,
    `"${b.booked_at ? new Date(b.booked_at).toLocaleString() : ""}"`,
    `"${(b.tickets || [])
      .map((t: any) => `${t.ticket_ref} (${t.is_checked_in ? "Checked-In" : "Pending"})`)
      .join("; ")}"`,
  ]);

  const csvContent =
    "data:text/csv;charset=utf-8," +
    [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute(
    "download",
    `${(eventTitle || "event").toLowerCase().replace(/[^a-z0-9]/g, "_")}_all_attendees.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function exportFinalPresentListToCsv(eventTitle: string, attendees: any[]) {
  const presentOnly = attendees.filter((a) =>
    Boolean(a.is_present || a.attendance_status === "PRESENT" || (a.tickets || []).some((t: any) => t.is_checked_in))
  );
  const headers = [
    "Booking Reference",
    "Attendee Name",
    "Email",
    "Phone",
    "Ticket Category / Tier",
    "Quantity",
    "Payment Status",
    "Payment Method",
    "Attendance Status",
    "Attended At (Check-in Time)",
    "Verified By",
  ];

  const rows = presentOnly.map((a) => [
    `"${a.booking_reference || rowId(a) || ""}"`,
    `"${(a.user_name || "Attendee").replace(/"/g, '""')}"`,
    `"${(a.user_email || "").replace(/"/g, '""')}"`,
    `"${(a.user_phone || "").replace(/"/g, '""')}"`,
    `"${(a.ticket_type || a.category || "General").replace(/"/g, '""')}"`,
    a.quantity || 1,
    `"${a.payment_status || ""}"`,
    `"${a.payment_method || "ONLINE"}"`,
    `"PRESENT"`,
    `"${a.attended_at ? new Date(a.attended_at).toLocaleString() : new Date().toLocaleString()}"`,
    `"${(a.attended_by || "admin").replace(/"/g, '""')}"`,
  ]);

  const csvContent =
    "data:text/csv;charset=utf-8," +
    [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute(
    "download",
    `${(eventTitle || "event").toLowerCase().replace(/[^a-z0-9]/g, "_")}_final_present_list.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/* ═══════════════════════════════════════════════════════════════════
   9. EVENT CATEGORIES & TICKET TIERS EDITOR (BookMyShow Style)
   ═══════════════════════════════════════════════════════════════════ */

interface CategoryItem {
  name: string;
  price: number;
  capacity?: number;
  description?: string;
}

function EventCategoriesEditor({
  value,
  onChange,
}: {
  value: CategoryItem[] | undefined;
  onChange: (v: CategoryItem[]) => void;
}) {
  const categories: CategoryItem[] = Array.isArray(value) ? value : [];

  const updateItem = (idx: number, patch: Partial<CategoryItem>) => {
    const next = [...categories];
    next[idx] = { ...next[idx], ...patch };
    onChange(next);
  };

  const removeItem = (idx: number) => {
    onChange(categories.filter((_, i) => i !== idx));
  };

  const addItem = (cat: CategoryItem = { name: "", price: 0, capacity: 50, description: "" }) => {
    onChange([...categories, cat]);
  };

  const applyPreset = (preset: CategoryItem[]) => {
    onChange(preset);
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
        <div>
          <div className="flex items-center gap-1.5 font-semibold text-xs text-[var(--fg)]">
            <Armchair className="size-4 text-[var(--brand)]" />
            Dynamic Seating Categories &amp; Ticket Tiers (100% Dynamic)
          </div>
          <p className="text-[11px] text-[var(--fg-muted)]">
            Configure dynamic seating zones (Platinum, Gold, Silver, VIP, General, etc.) with custom prices and seat capacities.
          </p>
        </div>

        {/* Quick Presets / Templates */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-mono text-[var(--fg-muted)] uppercase">Templates:</span>
          <button
            type="button"
            onClick={() =>
              applyPreset([
                { name: "Platinum", price: 399, capacity: 50, description: "Front Row VIP Lounge" },
                { name: "Gold", price: 299, capacity: 100, description: "Center Arena Elevated Seating" },
                { name: "Silver", price: 199, capacity: 150, description: "Standard General Admission" },
              ])
            }
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-[var(--brand)] hover:text-[var(--brand)] transition-colors"
          >
            3-Tier (Plat/Gold/Silv)
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset([
                { name: "VIP", price: 499, capacity: 50, description: "VIP Front Stage Lounge" },
                { name: "General Pass", price: 0, capacity: 100, description: "Complimentary Free Entry Pass" },
              ])
            }
            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--fg)] hover:border-[var(--brand)] hover:text-[var(--brand)] transition-colors"
          >
            VIP &amp; Free Pass
          </button>
          <button
            type="button"
            onClick={() => addItem()}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand)] px-2.5 py-1 text-[11px] font-bold text-[var(--on-brand)] shadow-sm hover:opacity-90 cursor-pointer"
          >
            <Plus className="size-3" /> Add Custom Tier
          </button>
        </div>
      </div>

      {categories.length === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--fg-muted)] border border-dashed border-[var(--border)] rounded-xl">
          <p>No custom seating categories configured.</p>
          <p className="mt-1 text-[11px]">
            The event will use the single Base Price and Capacity above, or click a preset above to create BookMyShow seating zones.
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

                {/* Name */}
                <div className="flex-1 min-w-[120px]">
                  <input
                    type="text"
                    value={c.name}
                    onChange={(e) => updateItem(idx, { name: e.target.value })}
                    placeholder="Category Name (e.g. Platinum, Gold)"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-semibold text-[var(--fg)] outline-none focus:border-[var(--brand)]"
                  />
                </div>

                {/* Price */}
                <div className="w-32">
                  <div className="relative">
                    <span className="absolute left-2.5 top-1.5 text-xs text-[var(--fg-muted)] font-mono">₹</span>
                    <input
                      type="number"
                      value={c.price}
                      onChange={(e) => updateItem(idx, { price: e.target.value === "" ? 0 : Number(e.target.value) })}
                      placeholder="Price"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] pl-6 pr-2 py-1.5 text-xs font-mono font-bold text-[var(--fg)] outline-none focus:border-[var(--brand)]"
                    />
                  </div>
                  {c.price === 0 && (
                    <span className="mt-0.5 block text-[9.5px] text-amber-400 font-semibold pl-1">Free Entry Pass</span>
                  )}
                </div>

                {/* Capacity */}
                <div className="w-24">
                  <input
                    type="number"
                    value={c.capacity ?? ""}
                    onChange={(e) => updateItem(idx, { capacity: e.target.value ? Number(e.target.value) : undefined })}
                    placeholder="Seats"
                    title="Capacity / Available seats in this zone"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs font-mono text-[var(--fg)] outline-none focus:border-[var(--brand)]"
                  />
                </div>

                {/* Delete button */}
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="grid size-8 place-items-center rounded-lg text-red-500 hover:bg-red-500/10 transition-colors"
                  title="Remove this category"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>

              {/* Description / Seating Zone Perks */}
              <div>
                <input
                  type="text"
                  value={c.description || ""}
                  onChange={(e) => updateItem(idx, { description: e.target.value })}
                  placeholder="Seating zone perks & location (e.g. Front Row VIP, Middle Stalls, Elevated Balcony)"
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
