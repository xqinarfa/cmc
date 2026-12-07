"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import type { ApiSession, ApiSessionActivityLog } from "@/lib/api";

interface SessionActivityLogSectionProps {
  session?: ApiSession | null;
  activities?: ApiSessionActivityLog[];
  defaultExpanded?: boolean;
}

type CategoryKey =
  | "semua"
  | "pembuatan_sesi"
  | "peserta_moderator"
  | "pertemuan"
  | "laporan_peserta"
  | "pelaksanaan"
  | "verifikasi";

const CATEGORY_META: Record<
  Exclude<CategoryKey, "semua">,
  {
    label: string;
    badgeBg: string;
    dotBg: string;
  }
> = {
  pembuatan_sesi: {
    label: "Pembuatan Sesi",
    badgeBg: "bg-slate-100 text-[#0a2540] border border-slate-200",
    dotBg: "bg-[#0a2540]",
  },
  peserta_moderator: {
    label: "Peserta & Moderator",
    badgeBg: "bg-indigo-50 text-indigo-700 border border-indigo-200",
    dotBg: "bg-indigo-600",
  },
  pertemuan: {
    label: "Pertemuan",
    badgeBg: "bg-blue-50 text-blue-700 border border-blue-200",
    dotBg: "bg-blue-600",
  },
  laporan_peserta: {
    label: "Laporan Peserta",
    badgeBg: "bg-teal-50 text-teal-800 border border-teal-200",
    dotBg: "bg-teal-600",
  },
  pelaksanaan: {
    label: "Pelaksanaan",
    badgeBg: "bg-amber-50 text-amber-800 border border-amber-200",
    dotBg: "bg-amber-500",
  },
  verifikasi: {
    label: "Verifikasi",
    badgeBg: "bg-emerald-50 text-emerald-800 border border-emerald-200",
    dotBg: "bg-emerald-600",
  },
};

function formatDateTimeID(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return (
    d.toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " WIB"
  );
}

function getLogVisualMeta(category: string, action?: string) {
  if (action === "session_declined_by_practitioner") {
    return {
      label: "Verifikasi • Ditolak",
      badgeBg: "bg-red-50 text-red-800 border border-red-200",
      dotBg: "bg-red-600",
      cardBg: "bg-red-50/40 border-red-200",
    };
  }
  if (action === "session_accepted_by_practitioner") {
    return {
      label: "Verifikasi • Diterima",
      badgeBg: "bg-emerald-50 text-emerald-800 border border-emerald-200",
      dotBg: "bg-emerald-600",
      cardBg: "bg-emerald-50/35 border-emerald-200",
    };
  }
  if (action === "session_rejected_revision") {
    return {
      label: "Verifikasi • Perbaikan",
      badgeBg: "bg-rose-50 text-rose-800 border border-rose-200",
      dotBg: "bg-rose-600",
      cardBg: "bg-rose-50/35 border-rose-200",
    };
  }
  const base =
    CATEGORY_META[category as Exclude<CategoryKey, "semua">] ||
    CATEGORY_META.pelaksanaan;
  return {
    ...base,
    cardBg: "bg-[#f8fafc]/80 border-[#e2e6eb]",
  };
}

function parseMetadataChips(raw?: string): { label: string; value: string }[] {
  if (!raw) return [];
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const chips: { label: string; value: string }[] = [];
    if (obj.decision) {
      const dec = String(obj.decision).toLowerCase();
      chips.push({
        label: "Keputusan",
        value:
          dec === "accepted"
            ? "Diterima"
            : dec === "declined"
              ? "Ditolak"
              : String(obj.decision),
      });
    }
    if (obj.status_from && obj.status_to) {
      chips.push({
        label: "Status",
        value: `${String(obj.status_from)} → ${String(obj.status_to)}`,
      });
    }
    if (obj.practitioner_note && String(obj.practitioner_note).trim()) {
      const noteText = String(obj.practitioner_note).trim();
      chips.push({
        label: "Catatan",
        value: noteText.length > 80 ? `${noteText.slice(0, 80)}…` : noteText,
      });
    }
    if (obj.meeting_number) {
      chips.push({
        label: "Pertemuan",
        value: `#${String(obj.meeting_number)}`,
      });
    }
    if (obj.meeting_type) {
      chips.push({ label: "Moda", value: String(obj.meeting_type) });
    }
    if (obj.scheduled_date) {
      chips.push({ label: "Jadwal", value: String(obj.scheduled_date) });
    }
    if (obj.jp_collected) {
      chips.push({ label: "JP", value: `+${String(obj.jp_collected)} JP` });
    }
    if (obj.peserta_nama) {
      chips.push({ label: "Peserta", value: String(obj.peserta_nama) });
    }
    if (obj.new_moderator_nama) {
      chips.push({
        label: "Moderator Baru",
        value: String(obj.new_moderator_nama),
      });
    }
    if (obj.prev_moderator_nama) {
      chips.push({
        label: "Moderator Lama",
        value: String(obj.prev_moderator_nama),
      });
    }
    if (Array.isArray(obj.changed_fields) && obj.changed_fields.length > 0) {
      chips.push({
        label: "Field Diubah",
        value: obj.changed_fields.map(String).join(", "),
      });
    }
    return chips.slice(0, 5);
  } catch {
    return [];
  }
}

/**
 * Fallback reconstruction for legacy sessions created before session_activity_logs table existed.
 */
function buildFallbackActivities(
  session?: ApiSession | null,
): ApiSessionActivityLog[] {
  if (!session) return [];
  const items: ApiSessionActivityLog[] = [];

  if (session.created_at) {
    items.push({
      id: `legacy-create-${session.id}`,
      session_id: session.id,
      category: "pembuatan_sesi",
      action: "session_created",
      title: "Sesi Dibuat (Rekonstruksi Data)",
      description: `Sesi "${session.title || session.topic || "Sesi CMC"}" tercatat dibuat dalam sistem.`,
      actor_name: session.client?.full_name || "Pembuat Sesi",
      actor_nip: session.client?.nip,
      actor_role: "Peserta / Pembuat Sesi",
      created_at: session.created_at,
    });
  }

  const pRole =
    session.type === "mentoring"
      ? "Mentor"
      : session.type === "counseling"
        ? "Consultant"
        : "Coach";
  if (
    session.practitioner_decision === "accepted" ||
    session.practitioner_decision === "declined" ||
    session.status === "declined"
  ) {
    const isDeclined =
      session.practitioner_decision === "declined" ||
      session.status === "declined";
    const decider =
      session.practitioner_decided_by ||
      session.practitioner?.full_name ||
      pRole;
    const note = (session.practitioner_note || session.alert_text || "").trim();
    items.push({
      id: `legacy-practitioner-decision-${session.id}`,
      session_id: session.id,
      category: "verifikasi",
      action: isDeclined
        ? "session_declined_by_practitioner"
        : "session_accepted_by_practitioner",
      title: isDeclined
        ? `Pengajuan Sesi Ditolak oleh ${pRole}`
        : `Sesi Diterima ${pRole} & Mulai Berlangsung`,
      description: isDeclined
        ? `${pRole} (${decider}) menolak pengajuan sesi${note ? ` dengan catatan: "${note}"` : ""}.`
        : `${pRole} (${decider}) menerima pengajuan sesi${note ? ` dengan catatan: "${note}"` : ""}.`,
      actor_name: decider,
      actor_nip: session.practitioner?.nip,
      actor_role: pRole,
      metadata: JSON.stringify({
        decision: isDeclined ? "declined" : "accepted",
        ...(note ? { practitioner_note: note } : {}),
      }),
      created_at:
        session.practitioner_decided_at ||
        session.updated_at ||
        session.created_at ||
        new Date().toISOString(),
    });
  }

  for (const p of session.pertemuan_list || []) {
    if (p.created_at) {
      items.push({
        id: `legacy-meeting-${p.id}`,
        session_id: session.id,
        category: "pertemuan",
        action: "meeting_created",
        title: `Pertemuan #${p.meeting_number} Dibuat`,
        description: `Jadwal Pertemuan #${p.meeting_number} "${p.title}" (${p.meeting_type || "Luring"}).`,
        actor_name: session.practitioner?.full_name || "Pendamping / Admin",
        actor_role: "Pendamping / Admin",
        created_at: p.created_at,
      });
    }
    for (const c of p.catatan_list || []) {
      if (c.created_at) {
        items.push({
          id: `legacy-catatan-${c.id}`,
          session_id: session.id,
          category: "laporan_peserta",
          action: "report_submitted",
          title: `Laporan Pertemuan #${p.meeting_number} Diisi`,
          description: `${c.nama} (NIP: ${c.nip}) mencatat laporan Pertemuan #${p.meeting_number} (+${c.jp_collected || 2} JP).`,
          actor_name: c.nama,
          actor_nip: c.nip,
          actor_role: "Peserta",
          created_at: c.created_at,
        });
      }
    }
  }

  if (session.status === "completed" && session.updated_at) {
    items.push({
      id: `legacy-approved-${session.id}`,
      session_id: session.id,
      category: "verifikasi",
      action: "session_approved",
      title: "Sesi Disetujui Verifikator & Sertifikat Diterbitkan",
      description: `Sesi berstatus selesai dan disetujui oleh ${session.atasan_nama || "Verifikator (Atasan Langsung)"}.`,
      actor_name: session.atasan_nama || "Verifikator",
      actor_nip: session.atasan_nip,
      actor_role: "Verifikator (Atasan Langsung)",
      created_at: session.updated_at,
    });
  }

  return items.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
}

function escapeCsv(v?: string): string {
  const s = (v || "").replace(/\r?\n/g, " ").replace(/"/g, '""');
  return `"${s}"`;
}

export default function SessionActivityLogSection({
  session,
  activities,
  defaultExpanded = false,
}: SessionActivityLogSectionProps) {
  const [selectedCategory, setSelectedCategory] =
    useState<CategoryKey>("semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const isLegacyFallback = !activities || activities.length === 0;
  const allLogs = useMemo(() => {
    if (activities && activities.length > 0) return activities;
    return buildFallbackActivities(session);
  }, [activities, session]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { semua: allLogs.length };
    for (const item of allLogs) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [allLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allLogs.filter((item) => {
      if (selectedCategory !== "semua" && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        (item.title || "").toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        (item.actor_name || "").toLowerCase().includes(q) ||
        (item.actor_nip || "").toLowerCase().includes(q) ||
        (item.actor_role || "").toLowerCase().includes(q) ||
        (item.target_label || "").toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const diff =
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return sortOrder === "desc" ? -diff : diff;
    });
  }, [allLogs, selectedCategory, searchQuery, sortOrder]);

  const displayedLogs = isExpanded ? filteredLogs : filteredLogs.slice(0, 6);

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) return;
    const header = [
      "Waktu",
      "Kategori",
      "Kode Aktivitas",
      "Aktivitas",
      "Pelaku",
      "NIP Pelaku",
      "Peran Pelaku",
      "Target",
      "Deskripsi",
    ].join(",");

    const rows = filteredLogs.map((item) => {
      const catLabel =
        CATEGORY_META[item.category as Exclude<CategoryKey, "semua">]?.label ||
        item.category;
      return [
        escapeCsv(formatDateTimeID(item.created_at)),
        escapeCsv(catLabel),
        escapeCsv(item.action),
        escapeCsv(item.title),
        escapeCsv(item.actor_name),
        escapeCsv(item.actor_nip),
        escapeCsv(item.actor_role),
        escapeCsv(item.target_label),
        escapeCsv(item.description),
      ].join(",");
    });

    const csvContent = "\uFEFF" + [header, ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const safeTitle = (session?.token || session?.id || "sesi").replace(
      /[^a-zA-Z0-9_-]/g,
      "_",
    );
    link.setAttribute("download", `log-aktivitas-${safeTitle}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filterTabs: { id: CategoryKey; label: string }[] = [
    { id: "semua", label: "Semua" },
    { id: "pembuatan_sesi", label: "Pembuatan Sesi" },
    { id: "peserta_moderator", label: "Peserta & Moderator" },
    { id: "pertemuan", label: "Pertemuan" },
    { id: "laporan_peserta", label: "Laporan Peserta" },
    { id: "pelaksanaan", label: "Pelaksanaan" },
    { id: "verifikasi", label: "Verifikasi" },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: "easeOut", delay: 0.14 }}
      className="bg-white border border-[#e2e6eb] rounded-[10px] overflow-hidden shadow-xs"
      aria-label="Log Aktivitas Sesi"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 border-b border-[#eef1f5]">
        <div className="flex items-center gap-2.5">
          <div className="size-7 rounded-lg bg-[#0a2540]/5 text-[#0a2540] flex items-center justify-center shrink-0">
            <svg
              className="size-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[13.5px] font-bold text-[#0f172a]">
                Log Aktivitas &amp; Tracking Sesi
              </h3>
            </div>
            <p className="text-[11.5px] text-[#64748b]">
              Rekam jejak lengkap mulai dari pembuatan sesi, pertemuan, laporan
              peserta, moderator, hingga verifikasi.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))
            }
            className="h-[30px] px-2.5 rounded-[7px] bg-white border border-[#e2e6eb] hover:bg-slate-50 text-[#334155] text-[11.5px] font-medium cursor-pointer"
          >
            {sortOrder === "desc" ? "Terbaru ↓" : "Terlama ↑"}
          </button>
          <button
            type="button"
            disabled={filteredLogs.length === 0}
            onClick={handleExportCsv}
            className="h-[30px] px-3 rounded-[7px] bg-[#0a2540] hover:bg-[#13396b] text-white text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <svg
              className="size-3.5 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            <span>Unduh Laporan CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Pills + Search Bar */}
      <div className="px-5 py-3 bg-[#f8fafc] border-b border-[#eef1f5] flex flex-col gap-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {filterTabs.map((tab) => {
            const active = selectedCategory === tab.id;
            const count = categoryCounts[tab.id] || 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`h-7 px-2.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? "bg-[#0a2540] text-white shadow-2xs"
                    : "bg-white border border-[#e2e6eb] text-[#475569] hover:bg-slate-100"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 rounded-full ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari aktivitas, nama pelaku, NIP, atau keterangan..."
            className="w-full h-8 pl-3 pr-8 rounded-[7px] bg-white border border-[#e2e6eb] text-xs text-[#0f172a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#0a2540]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {isLegacyFallback && allLogs.length > 0 && (
        <div className="px-5 py-2 bg-slate-50 border-b border-[#eef1f5] text-[11px] text-slate-500">
          Menampilkan ringkasan riwayat awal sesi. Setiap aktivitas baru mulai
          saat ini dicatat secara otomatis dan lengkap di log aktivitas.
        </div>
      )}

      {/* Timeline Content */}
      {displayedLogs.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500">
          Belum ada aktivitas yang cocok dengan filter yang dipilih.
        </div>
      ) : (
        <div className="p-5">
          <ol className="relative border-l-2 border-slate-200 ml-2.5 space-y-5">
            {displayedLogs.map((log) => {
              const meta = getLogVisualMeta(log.category, log.action);
              const chips = parseMetadataChips(log.metadata);

              return (
                <li key={log.id} className="ml-5">
                  <span
                    className={`absolute -left-[9px] flex size-4 items-center justify-center rounded-full ring-4 ring-white ${meta.dotBg}`}
                  />
                  <div
                    className={`border rounded-[8px] p-3.5 flex flex-col gap-1.5 ${meta.cardBg}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${meta.badgeBg}`}
                        >
                          {meta.label}
                        </span>
                        <h4 className="text-[13px] font-bold text-[#0f172a]">
                          {log.title}
                        </h4>
                      </div>
                      <time className="text-[11px] font-medium text-[#64748b] whitespace-nowrap">
                        {formatDateTimeID(log.created_at)}
                      </time>
                    </div>

                    {log.description && (
                      <p className="text-[12px] text-[#334155] leading-relaxed">
                        {log.description}
                      </p>
                    )}

                    <div className="flex items-center gap-2 flex-wrap pt-0.5 text-[11px] text-[#64748b]">
                      <span className="inline-flex items-center gap-1 bg-white border border-slate-200 px-2 py-0.5 rounded text-[#334155] font-medium">
                        <span>Pelaku:</span>
                        <strong className="text-[#0f172a]">
                          {log.actor_name || "Sistem"}
                        </strong>
                        {log.actor_nip && (
                          <span className="text-[#64748b]">
                            (NIP. {log.actor_nip})
                          </span>
                        )}
                      </span>
                      {log.actor_role && (
                        <span className="px-2 py-0.5 rounded bg-slate-200/70 text-[#334155] font-semibold">
                          {log.actor_role}
                        </span>
                      )}
                      {chips.map((chip, idx) => (
                        <span
                          key={`${log.id}-chip-${idx}`}
                          className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[#475569]"
                        >
                          <span className="text-slate-400">{chip.label}: </span>
                          <strong className="font-semibold text-slate-700">
                            {chip.value}
                          </strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          {filteredLogs.length > 6 && (
            <div className="pt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="h-8 px-4 rounded-lg bg-white border border-[#e2e6eb] hover:bg-slate-50 text-xs font-semibold text-[#0a2540] cursor-pointer"
              >
                {isExpanded
                  ? "Tampilkan Lebih Sedikit"
                  : `Tampilkan Semua (${filteredLogs.length} Aktivitas)`}
              </button>
            </div>
          )}
        </div>
      )}
    </motion.section>
  );
}
