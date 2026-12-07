"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, CheckCheck, ArrowRight, Radio } from "lucide-react";
import {
  formatRelativeNotificationTime,
  getNotificationCategoryMeta,
  type ApiUserNotification,
} from "@/lib/api/notifications";
import {
  notificationStore,
  useNotifications,
} from "@/lib/stores/notificationStore";

export function NavbarNotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { items, unreadCount, totalCount, loading, streamStatus } =
    useNotifications();

  // Navbar popover ONLY shows unread notifications; read notifications remain archived in /notifikasi
  const unreadItems = items.filter((n) => !n.is_read).slice(0, 15);
  const archivedReadCount = Math.max(0, totalCount - unreadCount);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void notificationStore.refresh(true);
    }
  };

  const handleClickItem = (notif: ApiUserNotification) => {
    void notificationStore.markAsRead(notif.id);
    setOpen(false);
    router.push(notif.link_url || "/notifikasi");
  };

  return (
    <div className="relative" ref={containerRef}>
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={handleToggle}
        aria-label={`Notifikasi (${unreadCount} belum dibaca)`}
        aria-expanded={open}
        className="relative size-[34px] rounded-[6px] hover:bg-slate-100 flex items-center justify-center transition-colors cursor-pointer outline-none"
      >
        <Bell className="size-[17px] text-[#334155]" />
        {unreadCount > 0 && (
          <span
            data-testid="navbar-unread-badge"
            className="absolute -right-0.5 -top-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#b42318] border border-white text-white text-[9.5px] font-bold flex items-center justify-center leading-none"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ type: "spring", duration: 0.22, bounce: 0 }}
            className="absolute right-0 top-full mt-2 w-[calc(100vw-32px)] max-w-sm sm:w-[390px] bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden z-50 origin-top-right"
          >
            {/* Header */}
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-bold text-slate-900 text-xs truncate">
                  Notifikasi Belum Dibaca
                </span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[10px] font-bold shrink-0">
                    {unreadCount} Baru
                  </span>
                )}
                {streamStatus === "live" && (
                  <span
                    title="Terhubung real-time via WebSocket"
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[9.5px] font-semibold shrink-0"
                  >
                    <Radio className="size-2.5 animate-pulse" />
                    Live
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void notificationStore.markAllAsRead()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-800 cursor-pointer shrink-0"
                >
                  <CheckCheck className="size-3.5" />
                  Tandai semua
                </button>
              )}
            </div>

            {/* Unread Notifications List */}
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {loading && unreadItems.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Memuat notifikasi terbaru...
                </div>
              ) : unreadItems.length === 0 ? (
                <div className="p-6 text-center flex flex-col items-center gap-1.5">
                  <div className="size-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                    <Bell className="size-4" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700">
                    Tidak ada notifikasi belum dibaca
                  </p>
                  <p className="text-[11px] text-slate-500 leading-relaxed max-w-[260px]">
                    {archivedReadCount > 0
                      ? `${archivedReadCount} notifikasi yang sudah dibaca tetap tercatat di halaman Notifikasi.`
                      : "Semua aktivitas sesi, jadwal pertemuan, laporan, verifikasi, dan diskusi akan tampil real-time di sini."}
                  </p>
                </div>
              ) : (
                unreadItems.map((notif) => {
                  const meta = getNotificationCategoryMeta(
                    notif.category,
                    notif.action,
                  );
                  return (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => handleClickItem(notif)}
                      className="w-full text-left p-3.5 flex items-start gap-3 bg-blue-50/35 hover:bg-blue-50/80 transition-colors cursor-pointer"
                    >
                      <div
                        className={`size-2 rounded-full mt-1.5 shrink-0 ${meta.dotClass}`}
                      />
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-xs text-slate-900 leading-snug truncate">
                            {notif.title}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[9.5px] font-semibold shrink-0 ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <span className="text-[11.5px] text-slate-600 leading-relaxed line-clamp-2">
                          {notif.message}
                        </span>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-1">
                          {notif.actor_name && (
                            <>
                              <span className="font-medium text-slate-500 truncate max-w-[140px]">
                                {notif.actor_name}
                              </span>
                              <span>•</span>
                            </>
                          )}
                          <span>
                            {formatRelativeNotificationTime(notif.created_at)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="px-3.5 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
              <Link
                href="/notifikasi"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0a2540] hover:text-blue-700 transition-colors"
              >
                <span>Lihat Semua Notifikasi & Aktivitas</span>
                <ArrowRight className="size-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
