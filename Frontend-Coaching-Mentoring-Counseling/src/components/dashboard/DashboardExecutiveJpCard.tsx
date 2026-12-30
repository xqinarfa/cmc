"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus } from "lucide-react";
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

  const targetJp = employeeJp?.target_annual_jp || fallbackSummary.targetJp || 20;
  const coachingJp = employeeJp ? employeeJp.coaching_jp : fallbackSummary.coachingJp;
  const mentoringJp = employeeJp ? employeeJp.mentoring_jp : fallbackSummary.mentoringJp;
  const counselingJp = employeeJp
    ? employeeJp.counseling_jp
    : fallbackSummary.counselingJp;
  const totalJp = employeeJp ? employeeJp.annual_jp : fallbackSummary.totalJp;
  const monthlyJp = employeeJp ? employeeJp.monthly_jp : fallbackSummary.monthlyJp;
  const monthlyMaxJp =
    employeeJp?.max_monthly_jp ||
    fallbackSummary.monthlyMaxJp ||
    MAX_MONTHLY_JP_PER_PERSON;
  const percentage = Math.min(100, Math.round((totalJp / targetJp) * 100));

  const coachingWidth = Math.min(100, (coachingJp / targetJp) * 100);
  const mentoringWidth = Math.min(
    Math.max(0, 100 - coachingWidth),
    (mentoringJp / targetJp) * 100,
  );
  const counselingWidth = Math.min(
    Math.max(0, 100 - coachingWidth - mentoringWidth),
    (counselingJp / targetJp) * 100,
  );

  const currentYear = employeeJp?.year || new Date().getFullYear();

  const jpCategories = [
    {
      id: "coaching",
      label: "Coaching",
      jp: coachingJp,
      dotColor: "bg-[#0a1d4e]",
    },
    {
      id: "mentoring",
      label: "Mentoring",
      jp: mentoringJp,
      dotColor: "bg-[#129664]",
    },
    {
      id: "counseling",
      label: "Counseling",
      jp: counselingJp,
      dotColor: "bg-[#8b6df0]",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      className="flex flex-col md:flex-row items-stretch gap-4 w-full"
    >
      {/* Left Card: Capaian Jam Pelajaran (JP) */}
      <div className="flex-1 min-w-0 bg-white border border-[#e5eaf1] rounded-[18px] p-6 sm:p-7 shadow-[0px_10px_28px_rgba(15,23,42,0.06)] flex flex-col justify-between gap-5">
        {/* Header Title */}
        <h2 className="text-[15px] sm:text-[16px] font-extrabold tracking-[0.2px] uppercase text-[#0f1c3f] leading-tight">
          CAPAIAN JAM PELAJARAN (JP)
        </h2>

        {/* Dual KPI Row: Bulan ini & Tahun berjalan */}
        <div className="grid grid-cols-2 max-w-[540px] gap-6 sm:gap-12">
          {/* Bulan ini */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-normal text-[#64748b]">
              Bulan ini
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[36px] sm:text-[38px] font-extrabold text-[#0b1736] leading-none tracking-[-1px] tabular-nums">
                {monthlyJp}
              </span>
              <span className="text-[16px] sm:text-[17px] font-medium text-[#64748b] tabular-nums">
                / {monthlyMaxJp} JP
              </span>
            </div>
          </div>

          {/* Tahun berjalan */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-normal text-[#64748b]">
              Tahun {currentYear}
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[36px] sm:text-[38px] font-extrabold text-[#0b1736] leading-none tracking-[-1px] tabular-nums">
                {totalJp}
              </span>
              <span className="text-[16px] sm:text-[17px] font-medium text-[#64748b] tabular-nums">
                / {targetJp} JP
              </span>
            </div>
          </div>
        </div>

        {/* Stacked Multi-Segment Progress Bar + Category Pills */}
        <div className="flex flex-col gap-3">
          <span className="text-[13.5px] font-bold text-[#0f1c3f]">
            Progres target JP tahunan
          </span>

          <div className="flex items-center gap-3.5">
            <div
              className="flex-1 h-[10px] rounded-full bg-[#e2e7f0] overflow-hidden flex gap-[2px]"
              role="progressbar"
              aria-label="Progres target JP tahunan"
              aria-valuenow={totalJp}
              aria-valuemin={0}
              aria-valuemax={targetJp}
            >
              {coachingWidth > 0 && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${coachingWidth}%` }}
                  transition={{ duration: 0.7, ease: "easeOut" }}
                  className="h-full bg-[#0a1d4e] first:rounded-l-full"
                  title={`Coaching: ${coachingJp} JP`}
                />
              )}
              {mentoringWidth > 0 && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${mentoringWidth}%` }}
                  transition={{ duration: 0.7, delay: 0.1, ease: "easeOut" }}
                  className="h-full bg-[#129664] first:rounded-l-full"
                  title={`Mentoring: ${mentoringJp} JP`}
                />
              )}
              {counselingWidth > 0 && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${counselingWidth}%` }}
                  transition={{ duration: 0.7, delay: 0.2, ease: "easeOut" }}
                  className="h-full bg-[#8b6df0] first:rounded-l-full"
                  title={`Counseling: ${counselingJp} JP`}
                />
              )}
            </div>
            <span className="text-[14px] font-extrabold text-[#0f1c3f] tabular-nums shrink-0">
              {percentage}%
            </span>
          </div>

          {/* 3 Category Pill Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-0.5">
            {jpCategories.map((cat) => (
              <div
                key={cat.id}
                className="bg-white border border-[#e5eaf1] rounded-[12px] px-4 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`size-2 rounded-full ${cat.dotColor} shrink-0`}
                  />
                  <span className="text-[13.5px] font-medium text-[#334155] truncate">
                    {cat.label}
                  </span>
                </div>
                {cat.id === "counseling" && cat.jp === 0 ? (
                  <span className="text-[10.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full shrink-0">
                    Segera Hadir
                  </span>
                ) : (
                  <span className="text-[13.5px] font-extrabold text-[#0f1c3f] tabular-nums shrink-0">
                    {cat.jp} JP
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right CTA Card: Ajukan Sesi Baru */}
      <Link
        href="/sesi/baru"
        className="w-full md:w-[275px] lg:w-[295px] shrink-0 bg-[#0a1d4e] hover:bg-[#0f2766] p-6 sm:p-7 rounded-[18px] shadow-[0px_10px_28px_rgba(10,29,78,0.18)] flex flex-col justify-center items-center text-center gap-3.5 transition-all duration-300 hover:shadow-xl hover:-translate-y-0.5 group min-h-[190px] no-underline"
      >
        <div className="size-14 flex items-center justify-center bg-white rounded-full group-hover:scale-105 transition-transform duration-300 shadow-sm">
          <Plus className="size-6 text-[#0a1d4e] stroke-[2.2] group-hover:rotate-90 transition-transform duration-300" />
        </div>
        <div className="flex flex-col items-center gap-1">
          <h3 className="text-[18px] font-bold text-white leading-snug">
            Ajukan Sesi Baru
          </h3>
          <p className="text-white/80 text-[13px] leading-relaxed max-w-[205px]">
            Mulai Coaching, Mentoring &amp; Counseling
          </p>
        </div>
      </Link>
    </motion.div>
  );
}
