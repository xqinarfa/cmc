"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus, Check, Calendar } from "lucide-react";
import {
  JpProgressSummary,
  calculateJpSummary,
  MAX_MONTHLY_JP_PER_PERSON,
} from "@/lib/jpCalculations";
import {
  fetchSessions,
  fetchMyJpSummary,
  type ApiEmployeeJPSummary,
} from "@/lib/api";

interface DashboardExecutiveJpCardProps {
  showJpBreakdown?: boolean;
  onToggleJpBreakdown?: () => void;
  sessions?: any[];
  jpSummary?: JpProgressSummary;
  currentUserNip?: string;
}

export function DashboardExecutiveJpCard({
  sessions: initialSessions,
  jpSummary: initialSummary,
  currentUserNip,
}: DashboardExecutiveJpCardProps) {
  const [loadedSessions, setLoadedSessions] = useState<any[]>(
    initialSessions || [],
  );
  const [resolvedNip, setResolvedNip] = useState<string | undefined>(
    currentUserNip,
  );
  const [employeeJp, setEmployeeJp] = useState<ApiEmployeeJPSummary | null>(
    null,
  );

  useEffect(() => {
    let mounted = true;
    fetchMyJpSummary()
      .then((res) => {
        if (mounted && res) {
          setEmployeeJp(res);
        }
      })
      .catch(() => {
        // Fallback to local calculation if unauthenticated/offline
      });
    return () => {
      mounted = false;
    };
  }, [initialSessions]);

  useEffect(() => {
    if (currentUserNip) {
      setResolvedNip(currentUserNip);
      return;
    }
    try {
      const stored =
        typeof window !== "undefined"
          ? localStorage.getItem("user") || localStorage.getItem("cmc_user")
          : null;
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.nip) setResolvedNip(String(parsed.nip).trim());
      }
    } catch {}
  }, [currentUserNip]);

  useEffect(() => {
    if (initialSessions !== undefined) {
      setLoadedSessions(initialSessions);
      return;
    }

    // Auto-fetch user-scoped sessions only when not provided by parent
    let isMounted = true;
    async function loadData() {
      try {
        const data = await fetchSessions({ scope: "mine" });
        if (isMounted && data && Array.isArray(data)) {
          setLoadedSessions(data);
        }
      } catch {
        // Silently handle if unauthenticated or error; state remains clean
      }
    }
    loadData();

    return () => {
      isMounted = false;
    };
  }, [initialSessions]);

  const fallbackSummary =
    initialSummary || calculateJpSummary(loadedSessions, 20, resolvedNip);

  const summary: JpProgressSummary = employeeJp
    ? {
        ...fallbackSummary,
        totalJp: employeeJp.annual_jp,
        monthlyJp: employeeJp.monthly_jp,
        monthlyMaxJp: employeeJp.max_monthly_jp || MAX_MONTHLY_JP_PER_PERSON,
        targetJp: employeeJp.target_annual_jp || 20,
        sisaJp: employeeJp.remaining_annual_jp,
        percentage: Math.min(
          100,
          Math.round(
            (employeeJp.annual_jp / (employeeJp.target_annual_jp || 20)) * 100,
          ),
        ),
        coachingJp: employeeJp.coaching_jp,
        mentoringJp: employeeJp.mentoring_jp,
        counselingJp: employeeJp.counseling_jp,
      }
    : fallbackSummary;

  const currentYear = employeeJp?.year || new Date().getFullYear();
  const isMonthlyQuotaFull =
    employeeJp?.is_monthly_quota_reached ??
    summary.monthlyJp >= summary.monthlyMaxJp;

  // Each bar shows its own JP contribution against the annual target (independent bars)
  const jpCategories = [
    {
      id: "coaching",
      label: "Coaching",
      jp: summary.coachingJp,
      percent: Math.min(
        100,
        Math.round((summary.coachingJp / (summary.targetJp || 20)) * 100),
      ),
      dotColor: "bg-[#0a2540]",
      barColor: "bg-[#0a2540]",
    },
    {
      id: "mentoring",
      label: "Mentoring",
      jp: summary.mentoringJp,
      percent: Math.min(
        100,
        Math.round((summary.mentoringJp / (summary.targetJp || 20)) * 100),
      ),
      dotColor: "bg-[#10b981]",
      barColor: "bg-[#10b981]",
    },
    {
      id: "counseling",
      label: "Counseling",
      jp: summary.counselingJp,
      percent: Math.min(
        100,
        Math.round((summary.counselingJp / (summary.targetJp || 20)) * 100),
      ),
      dotColor: "bg-[#6366f1]",
      barColor: "bg-[#6366f1]",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="bg-gray-100 border border-[#e2e6eb] rounded-[14px] p-5.5 shadow-[0px_12px_24px_rgba(0,0,0,0.09)] flex flex-col md:flex-row items-stretch md:items-center gap-6 w-full relative overflow-hidden transition-all"
    >
      {/* Background Pattern Image (halus di atas kartu putih) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-[0.06] invert rounded-[14px] overflow-hidden pointer-events-none"
        style={{
          backgroundImage: 'url("/hero-background.svg")',
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />

      {/* Left Progress Section */}
      <div className="relative z-10 flex-1 w-full min-w-0 flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
              Capaian Jam Pelajaran (JP) {currentYear}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full font-bold text-[10.5px] border inline-flex items-center gap-1 ${
                summary.percentage >= 100
                  ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                  : summary.percentage > 0
                    ? "bg-blue-50 text-blue-800 border-blue-200/80"
                    : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              {summary.percentage > 0 ? (
                <Check className="size-3 text-emerald-600 shrink-0 stroke-[3]" />
              ) : null}
              <span>{summary.percentage}% Tercapai</span>
            </span>
          </div>
          <span className="text-[11px] font-medium text-slate-500 inline-flex items-center gap-1.5 flex-wrap">
            <Calendar className="size-3 text-slate-400" />
            <span>
              Kuota {summary.currentMonthLabel}: maks. {MAX_MONTHLY_JP_PER_PERSON} JP/bln
            </span>
            {isMonthlyQuotaFull && (
              <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold text-[10px]">
                Kuota Bulan Ini Penuh
              </span>
            )}
          </span>
        </div>

        {/* Real Numbers: Jumlah JP / JP Bulan Ini / Target JP */}
        <div className="flex items-end flex-wrap gap-x-3 gap-y-2">
          {/* 1. Jumlah JP (Kumulatif) */}
          <div className="flex flex-col">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.4px] text-[#64748b]">
              Jumlah JP
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-[32px] font-extrabold text-[#0f172a] leading-none tracking-[-1px] tabular-nums">
                {summary.totalJp}
              </span>
              <span className="text-[12px] font-semibold text-[#64748b]">
                JP
              </span>
            </div>
          </div>

          <span className="text-[24px] text-[#cbd5e1] font-light leading-none pb-1 select-none">
            /
          </span>

          {/* 2. JP Bulan Ini (Maks. 4 JP/bulan lintas sesi) */}
          <div className="flex flex-col">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.4px] text-[#64748b]">
              JP Bulan Ini
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span
                className={`text-[26px] font-extrabold leading-none tracking-[-0.6px] tabular-nums ${
                  isMonthlyQuotaFull
                    ? "text-[#067647]"
                    : summary.monthlyJp > 0
                      ? "text-[#1e5fa8]"
                      : "text-[#334155]"
                }`}
              >
                {summary.monthlyJp}
              </span>
              <span className="text-[12px] font-semibold text-[#64748b]">
                / {summary.monthlyMaxJp} JP
              </span>
            </div>
          </div>

          <span className="text-[24px] text-[#cbd5e1] font-light leading-none pb-1 select-none">
            /
          </span>

          {/* 3. Target JP (Tahunan) */}
          <div className="flex flex-col">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.4px] text-[#64748b]">
              Target JP
            </span>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span className="text-[26px] font-bold text-[#475569] leading-none tracking-[-0.5px] tabular-nums">
                {summary.targetJp}
              </span>
              <span className="text-[12px] font-semibold text-[#64748b]">
                JP
              </span>
            </div>
          </div>
        </div>

        {/* 3 Separate JP Progress Bars: Coaching, Mentoring, Counseling */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
          {jpCategories.map((cat, idx) => (
            <div
              key={cat.id}
              className="flex flex-col gap-1.5 bg-slate-50/80 backdrop-blur-[1px] border border-slate-200/80 rounded-xl px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`size-2 rounded-full ${cat.dotColor} shrink-0`} />
                  <span className="font-semibold text-slate-700 truncate">
                    {cat.label}
                  </span>
                </div>
                <span className="font-bold text-slate-900 tabular-nums shrink-0">
                  {cat.jp} JP
                </span>
              </div>

              <div
                className="h-2 w-full bg-[#e6ebf1] rounded-full overflow-hidden"
                role="progressbar"
                aria-label={`Capaian JP ${cat.label}`}
                aria-valuenow={cat.jp}
                aria-valuemin={0}
                aria-valuemax={summary.targetJp}
              >
                {cat.percent > 0 && (
                  <motion.div
                    className={`h-full rounded-full ${cat.barColor}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${cat.percent}%` }}
                    transition={{
                      duration: 0.8,
                      delay: 0.1 + idx * 0.12,
                      ease: "easeOut",
                    }}
                  />
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Regulation & Progress Helper */}
        <div className="flex items-center justify-between flex-wrap gap-2 text-[11.5px] text-[#64748b]">
          <span>
            {summary.sisaJp > 0 ? (
              <>
                Sisa{" "}
                <strong className="font-semibold text-[#067647]">
                  {summary.sisaJp} JP lagi
                </strong>{" "}
                menuju target tahunan ({summary.targetJp} JP).
              </>
            ) : (
              <strong className="font-semibold text-[#067647]">
                Target {summary.targetJp} JP tahunan telah terpenuhi!
              </strong>
            )}
          </span>
          <span className="text-[11px] text-slate-500">
            {employeeJp && employeeJp.practitioner_jp > 0 ? (
              <>
                Termasuk{" "}
                <strong className="font-semibold text-slate-700">
                  {employeeJp.peserta_jp} JP Peserta
                </strong>{" "}
                &amp;{" "}
                <strong className="font-semibold text-slate-700">
                  {employeeJp.practitioner_jp} JP Pendamping
                </strong>{" "}
                ·{" "}
              </>
            ) : null}
            1 pertemuan = 2 JP · Maks. 4 JP/sesi &amp; 4 JP/bln lintas sesi (Peserta &amp; Pendamping)
          </span>
        </div>
      </div>

      {/* Middle Vertical Divider */}
      <div className="relative z-10 w-px bg-[#eef1f5] self-stretch hidden md:block" />

      {/* Right CTA Card: Ajukan Sesi Baru */}
      <Link
        href="/sesi/baru"
        className="w-full md:w-[290px] shrink-0 relative z-10 bg-[#0B1C4F] hover:bg-[#12286b] p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-center items-center gap-3 transition-all duration-300 hover:shadow-lg hover:-translate-y-1 group min-h-[140px] overflow-hidden no-underline"
      >
        {/* Background Image */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-10 rounded-2xl overflow-hidden pointer-events-none"
          style={{
            backgroundImage: 'url("/hero-background.svg")',
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        />

        {/* Content */}
        <div className="relative z-10 flex flex-col items-center gap-3">
          <div className="w-12 h-12 flex items-center justify-center bg-white rounded-full group-hover:scale-110 transition-transform duration-300 shadow-sm">
            <Plus className="w-5 h-5 text-[#0e1937] group-hover:rotate-90 transition-transform duration-300" />
          </div>
          <div className="text-center">
            <h2 className="text-lg font-bold text-white leading-snug">
              Ajukan Sesi Baru
            </h2>
            <p className="text-slate-300 text-xs sm:text-sm mt-0.5">
              Mulai Coaching, Mentoring &amp; Counseling
            </p>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
