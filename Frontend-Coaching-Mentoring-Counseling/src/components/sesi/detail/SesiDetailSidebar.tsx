"use client";

import React from "react";
import Link from "next/link";
import { SessionLiveChatCard } from "./SessionLiveChatCard";

interface SesiDetailSidebarProps {
  sessionId?: string;
  currentUserId?: string;
  currentUserName?: string;
  currentUserRoleLabel?: string;
  copiedToken: boolean;
  onCopyToken: () => void;
  onResendNotification: () => void;
  onCancelSession?: () => void;
  onApproveSession?: () => void;
  onRejectSession?: () => void;
  onEditSession?: () => void;
  isPending?: boolean;
  isCompleted?: boolean;
  token?: string;
  practitionerName?: string;
  practitionerRole?: string;
  practitionerInitials?: string;
  clientName?: string;
  clientNip?: string;
  clientJabatan?: string;
  sessionFormat?: string;
  verifikatorName?: string;
  verifikatorJabatan?: string;
}

export function SesiDetailSidebar({
  sessionId,
  currentUserId,
  currentUserName,
  currentUserRoleLabel,
  copiedToken,
  onCopyToken,
  onResendNotification,
  onCancelSession,
  onApproveSession,
  onRejectSession,
  onEditSession,
  isPending = false,
  isCompleted = false,
  token = "CMC-4821-7X9A",
  practitionerRole = "Coach",
  verifikatorName = "Dr. Budi Hartono, M.Si.",
}: SesiDetailSidebarProps) {
  return (
    <aside className="w-full lg:w-[360px] shrink-0 flex flex-col gap-4">
      {/* CARD 3: AKSI SESI */}
      <div className="bg-white border border-[#e2e6eb] rounded-[10px] p-5 flex flex-col gap-3 shadow-xs">
        <div className="flex items-center gap-2 pb-3 border-b border-[#eef1f5] -mx-5 px-5">
          <svg
            className="size-4 text-[#0a2540]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          <h3 className="text-[13.5px] font-bold text-[#0f172a]">Aksi Sesi</h3>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          {/* Status Selesai & Disetujui: Akses cepat ke Sertifikat */}
          {isCompleted && (
            <Link
              href="/sertifikat"
              className="h-[36px] px-3 rounded-[8px] bg-[#067647] hover:bg-[#05603a] text-white font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 transition-colors shadow-xs"
            >
              <svg
                className="size-4 text-white"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"
                />
              </svg>
              <span>Lihat & Unduh Sertifikat</span>
            </Link>
          )}

          {/* Info Status Menunggu Persetujuan Verifikator untuk non-Verifikator */}
          {isPending && !onApproveSession && (
            <div className="p-3 bg-amber-50/80 border border-amber-200/90 rounded-[8px] flex items-start gap-2.5 mb-1">
              <svg
                className="size-4 text-amber-600 shrink-0 mt-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <div className="flex flex-col gap-0.5">
                <span className="text-[12px] font-semibold text-amber-900">
                  Menunggu Persetujuan Verifikator
                </span>
                <span className="text-[11.5px] text-amber-700 leading-snug">
                  Sesi telah ditandai selesai oleh {practitionerRole} dan
                  menunggu persetujuan Verifikator ({verifikatorName}) agar
                  sertifikat diterbitkan.
                </span>
              </div>
            </div>
          )}

          {/* Tombol Edit Sesi Khusus Admin */}
          {onEditSession && (
            <button
              type="button"
              onClick={onEditSession}
              className="h-[34px] px-3 rounded-[8px] bg-[#0a2540] hover:bg-[#13396b] text-white font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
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
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>
              <span>Edit Data Sesi (Admin)</span>
            </button>
          )}

          {/* Tombol Persetujuan Khusus Atasan / Verifikator (dapat menyetujui lebih awal maupun setelah sesi ditandai selesai) */}
          {!isCompleted && onApproveSession && (
            <>
              {!isPending && (
                <div className="p-2.5 bg-emerald-50/70 border border-emerald-200/80 rounded-[8px] text-[11px] text-emerald-800 leading-snug">
                  Sebagai Verifikator, Anda dapat menyetujui sesi ini{" "}
                  <strong>lebih awal</strong> meskipun belum ditandai selesai.
                </div>
              )}
              <button
                type="button"
                onClick={onApproveSession}
                className="h-[36px] px-3 rounded-[8px] bg-[#067647] hover:bg-[#05603a] text-white font-semibold text-[12.5px] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <svg
                  className="size-4 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth="2.5"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                <span>
                  {isPending ? "Terbitkan Sertifikat" : "Setujui Lebih Awal"}
                </span>
              </button>
            </>
          )}

          {!isCompleted && onRejectSession && (
            <button
              type="button"
              onClick={onRejectSession}
              className="h-[32px] px-3 rounded-[8px] bg-red-50 hover:bg-red-100 border border-red-200 text-[#b42318] font-medium text-[12.5px] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              Kembalikan untuk Perbaikan
            </button>
          )}

          {token && (
            <button
              type="button"
              onClick={onCopyToken}
              className="h-[32px] px-3 rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-[#f8fafc] text-[#334155] font-medium text-[12.5px] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <svg
                className="size-3.5 text-[#64748b]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"
                />
              </svg>
              <span>{copiedToken ? "Tersalin!" : "Salin Token"}</span>
            </button>
          )}

          {!isCompleted && (
            <button
              type="button"
              onClick={onResendNotification}
              className="h-[32px] px-3 rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-[#f8fafc] text-[#334155] font-medium text-[12.5px] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              Kirim Ulang Notifikasi
            </button>
          )}

          {/* Batal Sesi hanya bisa dilakukan oleh Coach/Mentor/Consultant, Verifikator, atau Admin */}
          {!isCompleted && onCancelSession && (
            <button
              type="button"
              onClick={onCancelSession}
              className="h-[32px] px-3 rounded-[8px] bg-white border border-[#e2e6eb] hover:bg-red-50 text-[#b42318] font-medium text-[12.5px] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              Batalkan Sesi
            </button>
          )}
        </div>
      </div>

      {/* CARD 2: DISKUSI / LIVE CHAT REAL-TIME */}
      <SessionLiveChatCard
        sessionId={sessionId}
        currentUserId={currentUserId}
        currentUserName={currentUserName}
        currentUserRoleLabel={currentUserRoleLabel}
        practitionerRole={practitionerRole}
      />
    </aside>
  );
}
