"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Activity,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
  User,
  Users,
  Clock,
} from "lucide-react";
import {
  fetchUserActivities,
  getNotificationCategoryMeta,
  NOTIFICATION_CATEGORIES,
  type ApiUserActivityLogItem,
} from "@/lib/api/notifications";

function formatFullDateTime(iso?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeCsvCell(val: string | undefined | null): string {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export default function UserActivityLogTab() {
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [category, setCategory] = useState<string>("semua");
  const [search, setSearch] = useState<string>("");
  const [logs, setLogs] = useState<ApiUserActivityLogItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchUserActivities({
        scope,
        category,
        limit: 200,
      });
      setLogs(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat log aktivitas user",
      );
    } finally {
      setLoading(false);
    }
  }, [scope, category]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        (item.session_title || "").toLowerCase().includes(q) ||
        (item.actor_name || "").toLowerCase().includes(q) ||
        (item.actor_nip || "").toLowerCase().includes(q) ||
        (item.target_label || "").toLowerCase().includes(q),
    );
  }, [logs, search]);

  const handleExportCSV = () => {
    if (filteredLogs.length === 0) return;
    const headers = [
      "Waktu",
      "Kategori",
      "Aksi",
      "Judul Aktivitas",
      "Deskripsi",
      "Sesi",
      "Pelaku",
      "NIP Pelaku",
      "Peran Pelaku",
    ];
    const rows = filteredLogs.map((l) => [
      escapeCsvCell(formatFullDateTime(l.created_at)),
      escapeCsvCell(getNotificationCategoryMeta(l.category).label),
      escapeCsvCell(l.action),
      escapeCsvCell(l.title),
      escapeCsvCell(l.description),
      escapeCsvCell(l.session_title || l.session_id),
      escapeCsvCell(l.actor_name),
      escapeCsvCell(l.actor_nip),
      escapeCsvCell(l.actor_role),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `log-aktivitas-user-${scope}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="bg-white border border-[#e2e6eb] rounded-xl p-4 shadow-xs flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Scope Switcher */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                scope === "mine"
                  ? "bg-white text-[#0a2540] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <User className="size-3.5" />
              Aktivitas Saya
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                scope === "all"
                  ? "bg-white text-[#0a2540] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Users className="size-3.5" />
              Semua Sesi Terkait
            </button>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => void loadLogs()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`size-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a2540] hover:bg-[#13385f] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              <Download className="size-3.5" />
              Ekspor CSV ({filteredLogs.length})
            </button>
          </div>
        </div>

        {/* Search + Category Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari aktivitas, judul sesi, pelaku, atau keterangan..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-[#0a2540] focus:ring-2 focus:ring-[#0a2540]/10 outline-none"
            />
          </div>

          <select
            aria-label="Filter kategori aktivitas"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 focus:border-[#0a2540] outline-none"
          >
            {NOTIFICATION_CATEGORIES.map((cat) => (
              <option key={cat.key} value={cat.key}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Activity Timeline List */}
      <div className="bg-white border border-[#e2e6eb] rounded-xl shadow-xs overflow-hidden">
        {error ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-red-700">{error}</p>
            <button
              type="button"
              onClick={() => void loadLogs()}
              className="mt-3 px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Coba Lagi
            </button>
          </div>
        ) : loading ? (
          <div className="p-8 flex flex-col gap-3 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 bg-slate-100 rounded-lg" />
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center flex flex-col items-center gap-2">
            <div className="size-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              <Activity className="size-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              Belum ada catatan aktivitas
            </p>
            <p className="text-xs text-slate-500 max-w-md">
              {scope === "mine"
                ? "Setiap aktivitas yang Anda lakukan pada sesi Coaching, Mentoring, dan Counseling akan tercatat kronologis di sini."
                : "Belum ada catatan aktivitas pada sesi yang melibatkan Anda."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredLogs.map((log) => {
              const meta = getNotificationCategoryMeta(
                log.category,
                log.action,
              );
              const sessionHref =
                log.category === "diskusi"
                  ? `/sesi/detail/${log.session_id}?tab=diskusi`
                  : log.category === "pertemuan" ||
                      log.category === "laporan_peserta"
                    ? `/sesi/detail/${log.session_id}?tab=pertemuan`
                    : `/sesi/detail/${log.session_id}`;

              return (
                <div
                  key={log.id}
                  className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`size-2.5 rounded-full mt-1.5 shrink-0 ${meta.dotClass}`}
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900">
                          {log.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        {log.session_type && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10.5px] font-semibold uppercase">
                            {log.session_type}
                          </span>
                        )}
                      </div>

                      {log.description && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {log.description}
                        </p>
                      )}

                      <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 mt-1">
                        {log.session_title && (
                          <span className="font-medium text-slate-700">
                            Sesi: {log.session_title}
                          </span>
                        )}
                        {log.actor_name && (
                          <>
                            <span>•</span>
                            <span>
                              {log.actor_name}
                              {log.actor_role ? ` (${log.actor_role})` : ""}
                            </span>
                          </>
                        )}
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <Clock className="size-3" />
                          {formatFullDateTime(log.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {log.session_id && (
                    <Link
                      href={sessionHref}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#0a2540] shrink-0 self-start"
                    >
                      <span>Lihat Sesi</span>
                      <ExternalLink className="size-3" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
