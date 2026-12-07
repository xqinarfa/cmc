"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  Radio,
  RefreshCw,
  Search,
} from "lucide-react";
import { AppNavbar, AppFooter } from "@/components/common";
import {
  formatRelativeNotificationTime,
  getNotificationCategoryMeta,
  NOTIFICATION_CATEGORIES,
  type ApiUserNotification,
} from "@/lib/api/notifications";
import {
  notificationStore,
  useNotifications,
} from "@/lib/stores/notificationStore";

const UserActivityLogTab = dynamic(
  () => import("@/components/notifikasi/UserActivityLogTab"),
  {
    ssr: false,
    loading: () => (
      <div className="bg-white border border-[#e2e6eb] rounded-xl p-6 shadow-xs animate-pulse flex flex-col gap-3">
        <div className="h-5 w-48 bg-slate-200 rounded" />
        <div className="h-20 w-full bg-slate-100 rounded-lg" />
        <div className="h-20 w-full bg-slate-100 rounded-lg" />
      </div>
    ),
  },
);

function formatFullTimestamp(iso?: string | null): string {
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

export default function NotifikasiPage() {
  const router = useRouter();
  const { items, unreadCount, totalCount, loading, streamStatus, errorMsg } =
    useNotifications();

  const [activeTab, setActiveTab] = useState<"notifikasi" | "aktivitas">(
    "notifikasi",
  );
  const [readFilter, setReadFilter] = useState<"all" | "unread" | "read">(
    "all",
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("semua");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Support deep linking via ?tab=aktivitas
  useEffect(() => {
    if (typeof window === "undefined") return;
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (tab === "aktivitas") {
      setActiveTab("aktivitas");
    }
  }, []);

  const readCount = Math.max(0, totalCount - unreadCount);

  const filteredNotifications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((n) => {
      if (readFilter === "unread" && n.is_read) return false;
      if (readFilter === "read" && !n.is_read) return false;
      if (categoryFilter !== "semua" && n.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        (n.session_title || "").toLowerCase().includes(q) ||
        (n.actor_name || "").toLowerCase().includes(q)
      );
    });
  }, [items, readFilter, categoryFilter, searchQuery]);

  const handleOpenNotification = (notif: ApiUserNotification) => {
    if (!notif.is_read) {
      void notificationStore.markAsRead(notif.id);
    }
    if (notif.link_url) {
      router.push(notif.link_url);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f6f9] text-[#111927]">
      <AppNavbar />

      {/* Hero Header */}
      <section className="bg-gradient-to-br from-[#0a2540] via-[#103258] to-[#0a2540] text-white border-b border-slate-800/40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2 text-xs text-blue-200">
                <Link
                  href="/dashboard"
                  className="hover:text-white transition-colors"
                >
                  Beranda
                </Link>
                <span>/</span>
                <span className="text-white font-medium">
                  Notifikasi & Aktivitas User
                </span>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                  Pusat Notifikasi & Log Aktivitas
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    streamStatus === "live"
                      ? "bg-emerald-500/20 border-emerald-400/40 text-emerald-200"
                      : streamStatus === "connecting" ||
                          streamStatus === "reconnecting"
                        ? "bg-amber-500/20 border-amber-400/40 text-amber-200"
                        : "bg-white/10 border-white/20 text-slate-200"
                  }`}
                >
                  <Radio
                    className={`size-3 ${streamStatus === "live" ? "animate-pulse" : ""}`}
                  />
                  {streamStatus === "live"
                    ? "Real-Time WebSocket Aktif"
                    : streamStatus === "connecting"
                      ? "Menghubungkan..."
                      : streamStatus === "reconnecting"
                        ? "Menyambung Ulang..."
                        : "Siap"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
                Pantau seluruh pemberitahuan sesi secara real-time (belum dibaca
                maupun arsip sudah dibaca) serta catatan kronologis aktivitas
                Anda.
              </p>
            </div>

            {/* Summary KPI Badges */}
            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl px-3.5 py-2.5">
                <div className="text-[10.5px] uppercase tracking-wider text-blue-200 font-semibold">
                  Belum Dibaca
                </div>
                <div className="text-xl font-bold mt-0.5">{unreadCount}</div>
              </div>
              <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl px-3.5 py-2.5">
                <div className="text-[10.5px] uppercase tracking-wider text-emerald-200 font-semibold">
                  Sudah Dibaca
                </div>
                <div className="text-xl font-bold mt-0.5">{readCount}</div>
              </div>
              <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl px-3.5 py-2.5">
                <div className="text-[10.5px] uppercase tracking-wider text-slate-200 font-semibold">
                  Total Tercatat
                </div>
                <div className="text-xl font-bold mt-0.5">{totalCount}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-5">
        {/* Primary Tab Bar: Notifikasi | Aktivitas User */}
        <div
          role="tablist"
          aria-label="Navigasi Notifikasi dan Aktivitas"
          className="bg-white border border-[#e2e6eb] rounded-xl p-1.5 shadow-xs flex items-center gap-1.5 self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "notifikasi"}
            onClick={() => setActiveTab("notifikasi")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "notifikasi"
                ? "bg-[#0a2540] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Bell className="size-4" />
            <span>Notifikasi</span>
            {unreadCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                  activeTab === "notifikasi"
                    ? "bg-red-500 text-white"
                    : "bg-red-100 text-red-700"
                }`}
              >
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "aktivitas"}
            onClick={() => setActiveTab("aktivitas")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "aktivitas"
                ? "bg-[#0a2540] text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Activity className="size-4" />
            <span>Aktivitas User</span>
          </button>
        </div>

        {/* Active Tab Content */}
        {activeTab === "notifikasi" ? (
          <div className="flex flex-col gap-4">
            {/* Filter & Action Toolbar */}
            <div className="bg-white border border-[#e2e6eb] rounded-xl p-4 shadow-xs flex flex-col gap-3">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                {/* Read Status Filter Pills */}
                <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start flex-wrap">
                  {(
                    [
                      { key: "all", label: `Semua (${totalCount})` },
                      { key: "unread", label: `Belum Dibaca (${unreadCount})` },
                      { key: "read", label: `Sudah Dibaca (${readCount})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setReadFilter(opt.key)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        readFilter === opt.key
                          ? "bg-white text-[#0a2540] shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => void notificationStore.refresh(false)}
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
                    onClick={() => void notificationStore.markAllAsRead()}
                    disabled={unreadCount === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0a2540] hover:bg-[#13385f] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <CheckCheck className="size-3.5" />
                    Tandai Semua Dibaca
                  </button>
                </div>
              </div>

              {/* Search & Category Select */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari notifikasi berdasarkan judul, isi pesan, nama sesi, atau pelaku..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:border-[#0a2540] focus:ring-2 focus:ring-[#0a2540]/10 outline-none"
                  />
                </div>
                <select
                  aria-label="Filter kategori notifikasi"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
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

            {/* Notification List */}
            <div className="bg-white border border-[#e2e6eb] rounded-xl shadow-xs overflow-hidden">
              {errorMsg ? (
                <div className="p-8 text-center">
                  <p className="text-sm font-semibold text-red-700">
                    {errorMsg}
                  </p>
                  <button
                    type="button"
                    onClick={() => void notificationStore.refresh(false)}
                    className="mt-3 px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                </div>
              ) : loading && items.length === 0 ? (
                <div className="p-6 flex flex-col gap-3 animate-pulse">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-20 bg-slate-100 rounded-lg" />
                  ))}
                </div>
              ) : filteredNotifications.length === 0 ? (
                <div className="p-12 text-center flex flex-col items-center gap-2">
                  <div className="size-11 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                    <Bell className="size-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">
                    {readFilter === "unread"
                      ? "Tidak ada notifikasi belum dibaca"
                      : readFilter === "read"
                        ? "Belum ada notifikasi yang sudah dibaca"
                        : "Belum ada notifikasi"}
                  </p>
                  <p className="text-xs text-slate-500 max-w-md">
                    Seluruh notifikasi pembuatan sesi, jadwal pertemuan, laporan
                    pertemuan, verifikasi sesi, serta pesan diskusi akan tampil
                    otomatis di sini.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredNotifications.map((notif) => {
                    const meta = getNotificationCategoryMeta(
                      notif.category,
                      notif.action,
                    );
                    const isDeclinedAction =
                      notif.action === "session_declined_by_practitioner";
                    const isAcceptedAction =
                      notif.action === "session_accepted_by_practitioner";
                    return (
                      <div
                        key={notif.id}
                        className={`p-4 sm:p-5 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                          !notif.is_read
                            ? isDeclinedAction
                              ? "bg-red-50/40 hover:bg-red-50/70 border-l-4 border-l-red-600"
                              : isAcceptedAction
                                ? "bg-emerald-50/40 hover:bg-emerald-50/70 border-l-4 border-l-emerald-600"
                                : "bg-blue-50/40 hover:bg-blue-50/70 border-l-4 border-l-blue-600"
                            : "bg-white hover:bg-slate-50/70 border-l-4 border-l-transparent"
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div
                            className={`size-2.5 rounded-full mt-1.5 shrink-0 ${
                              !notif.is_read ? meta.dotClass : "bg-slate-300"
                            }`}
                          />
                          <div className="min-w-0 flex-1 flex flex-col gap-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-sm leading-snug ${
                                  !notif.is_read
                                    ? "font-bold text-slate-900"
                                    : "font-semibold text-slate-700"
                                }`}
                              >
                                {notif.title}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>
                              {!notif.is_read ? (
                                <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">
                                  Belum Dibaca
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-semibold">
                                  <Check className="size-3" />
                                  Sudah Dibaca
                                  {notif.read_at
                                    ? ` • ${formatRelativeNotificationTime(notif.read_at)}`
                                    : ""}
                                </span>
                              )}
                            </div>

                            <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                              {notif.message}
                            </p>

                            <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500 mt-1">
                              {notif.session_title && (
                                <span className="font-medium text-slate-700">
                                  Sesi: {notif.session_title}
                                </span>
                              )}
                              {notif.actor_name && (
                                <>
                                  {notif.session_title && <span>•</span>}
                                  <span>
                                    Oleh: {notif.actor_name}
                                    {notif.actor_role
                                      ? ` (${notif.actor_role})`
                                      : ""}
                                  </span>
                                </>
                              )}
                              <span>•</span>
                              <span
                                title={formatFullTimestamp(notif.created_at)}
                                className="inline-flex items-center gap-1 text-slate-400"
                              >
                                <Clock className="size-3" />
                                {formatRelativeNotificationTime(
                                  notif.created_at,
                                )}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Item Actions */}
                        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                          {!notif.is_read && (
                            <button
                              type="button"
                              onClick={() =>
                                void notificationStore.markAsRead(notif.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-white hover:bg-blue-50 text-[11px] font-semibold text-blue-700 cursor-pointer"
                            >
                              <Check className="size-3.5" />
                              Tandai Dibaca
                            </button>
                          )}
                          {notif.link_url && (
                            <button
                              type="button"
                              onClick={() => handleOpenNotification(notif)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0a2540] hover:bg-[#13385f] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <span>Buka Sesi</span>
                              <ExternalLink className="size-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <UserActivityLogTab />
        )}
      </main>

      <AppFooter />
    </div>
  );
}
