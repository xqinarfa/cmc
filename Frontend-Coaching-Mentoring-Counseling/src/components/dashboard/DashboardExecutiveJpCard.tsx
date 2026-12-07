"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Plus, Check } from "lucide-react";
import { JpProgressSummary, calculateJpSummary } from "@/lib/jpCalculations";
import { fetchSessions } from "@/lib/api";

interface DashboardExecutiveJpCardProps {
  showJpBreakdown?: boolean;
  onToggleJpBreakdown?: () => void;
  sessions?: any[];
  jpSummary?: JpProgressSummary;
}

export function DashboardExecutiveJpCard({
  sessions: initialSessions,
  jpSummary: initialSummary,
}: DashboardExecutiveJpCardProps) {
  const [loadedSessions, setLoadedSessions] = useState<any[]>(
    initialSessions || [],
  );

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

  const summary = initialSummary || calculateJpSummary(loadedSessions);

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
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
              Capaian Jam Pelajaran (JP) 2026
            </span>
            {/* <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold text-[10.5px]">
              Target SKP
            </span> */}
          </div>
        </div>

        {/* Real Numbers: Capaian / Target JP with Percentage Badge */}
        <div className="flex items-baseline flex-wrap gap-2">
          <span className="text-[34px] font-extrabold text-[#0f172a] leading-none tracking-[-1px]">
            {summary.totalJp}
          </span>
          <span className="text-[22px] text-[#94a3b8] font-light">/</span>
          <span className="text-[20px] font-semibold text-[#64748b]">
            {summary.targetJp}
          </span>
          <span className="text-[13.5px] font-semibold text-[#64748b] ml-0.5">
            JP
          </span>
          {/* <span
            className={`ml-2 px-2.5 py-0.5 rounded-full font-bold text-[11.5px] border inline-flex items-center gap-1 ${
              summary.percentage >= 100
                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                : summary.percentage > 0
                  ? "bg-blue-50 text-blue-800 border-blue-200/80"
                  : "bg-slate-50 text-slate-600 border-slate-200"
            }`}
          >
            {summary.percentage > 0 ? (
              <Check className="size-3 text-emerald-600 shrink-0 stroke-[3]" />
            ) : null}
            <span>{summary.percentage}% Tercapai</span>
          </span> */}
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

        {/* Overall JP Target Status */}
        {/* <div className="flex items-center gap-1.5 text-[12.5px]">
          <Check className="size-3.5 text-[#067647] shrink-0 stroke-[2.5]" />
          {summary.sisaJp > 0 ? (
            <p className="text-[#64748b]">
              <span className="font-semibold text-[#067647]">
                Butuh {summary.sisaJp} JP lagi
              </span>{" "}
              untuk memenuhi target pengembangan kompetensi tahunan (
              {summary.targetJp} JP).
            </p>
          ) : (
            <p className="text-[#64748b]">
              <span className="font-semibold text-[#067647]">
                Target {summary.targetJp} JP Telah Terpenuhi!
              </span>{" "}
              Seluruh kebutuhan pengembangan kompetensi tahunan telah tercapai.
            </p>
          )}
        </div> */}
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
