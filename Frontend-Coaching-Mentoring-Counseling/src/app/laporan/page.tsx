"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  Loader2,
  Search,
  Trophy,
  Users,
} from "lucide-react";
import { AppNavbar, AppFooter } from "@/components/common";
import {
  fetchSessionReporting,
  ApiSessionReporting,
} from "@/lib/api/sessions";

const MONTH_OPTIONS = [
  { value: "", label: "Semua Bulan" },
  { value: "01", label: "Januari" },
  { value: "02", label: "Februari" },
  { value: "03", label: "Maret" },
  { value: "04", label: "April" },
  { value: "05", label: "Mei" },
  { value: "06", label: "Juni" },
  { value: "07", label: "Juli" },
  { value: "08", label: "Agustus" },
  { value: "09", label: "September" },
  { value: "10", label: "Oktober" },
  { value: "11", label: "November" },
  { value: "12", label: "Desember" },
];

export default function LaporanReportingPage() {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<number>(currentYear);
  const [monthNum, setMonthNum] = useState<string>("");
  const [sessionType, setSessionType] = useState<string>("");
  const [activeTab, setActiveTab] = useState<
    "practitioners" | "participants" | "units"
  >("practitioners");
  const [searchQuery, setSearchQuery] = useState("");
  const [data, setData] = useState<ApiSessionReporting | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    const monthParam = monthNum ? `${year}-${monthNum}` : undefined;
    fetchSessionReporting({
      year,
      month: monthParam,
      type: sessionType || undefined,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : "Gagal memuat data laporan keaktifan CMC.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, monthNum, sessionType]);

  const filteredPractitioners = useMemo(() => {
    const list = data?.practitioner_leaderboard || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.nama.toLowerCase().includes(q) ||
        item.nip.toLowerCase().includes(q) ||
        (item.unit_kerja || "").toLowerCase().includes(q) ||
        item.roles.toLowerCase().includes(q),
    );
  }, [data, searchQuery]);

  const filteredParticipants = useMemo(() => {
    const list = data?.participant_leaderboard || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (item) =>
        item.nama.toLowerCase().includes(q) ||
        item.nip.toLowerCase().includes(q) ||
        (item.unit_kerja || "").toLowerCase().includes(q),
    );
  }, [data, searchQuery]);

  const filteredUnits = useMemo(() => {
    const list = data?.unit_summary || [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u) => u.unit_kerja.toLowerCase().includes(q));
  }, [data, searchQuery]);

  const handleExportCsv = () => {
    if (!data) return;
    let headers: string[] = [];
    let rows: (string | number)[][] = [];
    let filename = `laporan-cmc-${year}.csv`;

    if (activeTab === "practitioners") {
      filename = `laporan-reward-praktisi-cmc-${year}${monthNum ? `-${monthNum}` : ""}.csv`;
      headers = [
        "Peringkat",
        "NIP",
        "Nama Praktisi",
        "Peran",
        "Unit Kerja",
        "Total Sesi",
        "Sesi Selesai",
        "Total Pertemuan",
        "Peserta Dibimbing",
        "Total JP",
        "Kategori Reward",
      ];
      rows = filteredPractitioners.map((p) => [
        p.rank,
        `'${p.nip}`,
        p.nama,
        p.roles,
        p.unit_kerja || "-",
        p.total_sessions,
        p.completed_sessions,
        p.total_meetings,
        p.unique_participants,
        p.total_jp,
        p.reward_tier,
      ]);
    } else if (activeTab === "participants") {
      filename = `laporan-keaktifan-peserta-cmc-${year}${monthNum ? `-${monthNum}` : ""}.csv`;
      headers = [
        "Peringkat",
        "NIP",
        "Nama Pegawai",
        "Unit Kerja",
        "Total Sesi",
        "Sesi Selesai",
        "Total Pertemuan",
        "Total JP",
        "Sertifikat",
      ];
      rows = filteredParticipants.map((p) => [
        p.rank,
        `'${p.nip}`,
        p.nama,
        p.unit_kerja || "-",
        p.total_sessions,
        p.completed_sessions,
        p.total_meetings,
        p.total_jp,
        p.total_certificates,
      ]);
    } else {
      filename = `laporan-rekap-unit-cmc-${year}${monthNum ? `-${monthNum}` : ""}.csv`;
      headers = [
        "Unit Kerja",
        "Total Sesi",
        "Sesi Selesai",
        "Peserta Aktif",
        "Total JP",
      ];
      rows = filteredUnits.map((u) => [
        u.unit_kerja,
        u.total_sessions,
        u.completed_sessions,
        u.active_participants,
        u.total_jp,
      ]);
    }

    const csvEscape = (v: string | number) =>
      `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csvContent =
      "\uFEFF" +
      [headers, ...rows]
        .map((row) => row.map(csvEscape).join(","))
        .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const topThreePractitioners = (data?.practitioner_leaderboard || []).slice(
    0,
    3,
  );

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased flex flex-col justify-between">
      <AppNavbar />

      {/* Hero Header */}
      <section
        className="relative w-full overflow-hidden pt-8 pb-20 text-white shadow-[0px_12px_28px_0px_rgba(15,23,42,0.08)]"
        style={{
          backgroundImage:
            "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
          borderBottomLeftRadius: "24px",
          borderBottomRightRadius: "24px",
        }}
      >
        <div className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <nav className="flex items-center gap-2 text-xs text-white/70">
              <Link href="/dashboard" className="hover:text-white">
                Beranda
              </Link>
              <span>/</span>
              <span className="text-white font-semibold">
                Laporan &amp; Reward CMC
              </span>
            </nav>
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-[-0.4px]">
              Reporting Keaktifan Coaching &amp; Reward Praktisi
            </h1>
            <p className="text-[13.5px] text-white/85 max-w-2xl">
              Pantau pegawai paling aktif mengikuti Coaching, Mentoring, dan
              Counseling serta peringkat Coach/Mentor/Counselor untuk evaluasi
              reward kinerja.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!data || loading}
            className="h-9.5 px-4 rounded-[9px] bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors shrink-0 self-start md:self-auto"
          >
            <Download className="size-4" />
            <span>Unduh Laporan CSV</span>
          </button>
        </div>
      </section>

      {/* Main Content */}
      <main className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-12 relative z-20 pb-16 flex-1 flex flex-col gap-5">
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white border border-[#e2e6eb] rounded-[12px] p-4 shadow-xs flex items-center gap-3.5">
            <div className="size-10 rounded-[10px] bg-blue-50 text-[#0a2540] flex items-center justify-center shrink-0">
              <BarChart3 className="size-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Total Sesi
              </div>
              <div className="text-2xl font-extrabold text-[#0f172a] tabular-nums">
                {data?.summary.total_sessions ?? 0}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#e2e6eb] rounded-[12px] p-4 shadow-xs flex items-center gap-3.5">
            <div className="size-10 rounded-[10px] bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="size-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Sesi Selesai
              </div>
              <div className="text-2xl font-extrabold text-[#0f172a] tabular-nums">
                {data?.summary.completed_sessions ?? 0}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#e2e6eb] rounded-[12px] p-4 shadow-xs flex items-center gap-3.5">
            <div className="size-10 rounded-[10px] bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Trophy className="size-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Praktisi Aktif
              </div>
              <div className="text-2xl font-extrabold text-[#0f172a] tabular-nums">
                {data?.summary.total_active_practitioners ?? 0}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#e2e6eb] rounded-[12px] p-4 shadow-xs flex items-center gap-3.5">
            <div className="size-10 rounded-[10px] bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
              <Users className="size-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Peserta Aktif
              </div>
              <div className="text-2xl font-extrabold text-[#0f172a] tabular-nums">
                {data?.summary.total_active_participants ?? 0}
              </div>
            </div>
          </div>
        </div>

        {/* Top 3 Coach / Mentor / Counselor Reward Podium */}
        {!loading && topThreePractitioners.length > 0 && (
          <section className="bg-white border border-[#e2e6eb] rounded-[12px] p-5 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Award className="size-4.5 text-amber-600" />
                <h2 className="text-sm font-bold text-[#0f172a]">
                  Top 3 Rekomendasi Reward Coach / Mentor / Counselor ({year})
                </h2>
              </div>
              <span className="text-[11.5px] text-slate-500">
                Diurutkan berdasarkan sesi selesai, total sesi, pertemuan &amp; JP
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {topThreePractitioners.map((p, idx) => {
                const medalStyles = [
                  "bg-amber-50 border-amber-300 text-amber-900",
                  "bg-slate-50 border-slate-300 text-slate-800",
                  "bg-orange-50/70 border-orange-200 text-orange-900",
                ];
                return (
                  <div
                    key={p.nip || p.nama}
                    className={`rounded-[12px] border p-4 flex flex-col gap-2 ${medalStyles[idx] || "bg-white border-slate-200"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#0a2540] text-white text-[11px] font-bold">
                        Peringkat #{p.rank}
                      </span>
                      <span className="text-[11px] font-semibold opacity-80">
                        {p.roles}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{p.nama}</div>
                      <div className="text-[11px] font-mono opacity-75">
                        NIP. {p.nip || "-"}
                      </div>
                      {p.unit_kerja && (
                        <div className="text-[11px] opacity-80 truncate mt-0.5">
                          {p.unit_kerja}
                        </div>
                      )}
                    </div>
                    <div className="pt-2 border-t border-black/10 grid grid-cols-3 gap-2 text-center text-xs">
                      <div>
                        <div className="font-extrabold text-sm tabular-nums">
                          {p.completed_sessions}/{p.total_sessions}
                        </div>
                        <div className="text-[10px] opacity-75">Selesai</div>
                      </div>
                      <div>
                        <div className="font-extrabold text-sm tabular-nums">
                          {p.unique_participants}
                        </div>
                        <div className="text-[10px] opacity-75">Peserta</div>
                      </div>
                      <div>
                        <div className="font-extrabold text-sm tabular-nums">
                          {p.total_jp} JP
                        </div>
                        <div className="text-[10px] opacity-75">Total JP</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Filter & Tabs Bar */}
        <div className="bg-white border border-[#e2e6eb] rounded-[12px] p-4 shadow-2xs flex flex-col gap-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveTab("practitioners")}
                className={`h-9 px-3.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === "practitioners"
                    ? "bg-[#0a2540] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Trophy className="size-3.5" />
                <span>
                  Reward Praktisi ({data?.practitioner_leaderboard.length ?? 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("participants")}
                className={`h-9 px-3.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === "participants"
                    ? "bg-[#0a2540] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Users className="size-3.5" />
                <span>
                  Pegawai Aktif Coaching (
                  {data?.participant_leaderboard.length ?? 0})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("units")}
                className={`h-9 px-3.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  activeTab === "units"
                    ? "bg-[#0a2540] text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Building2 className="size-3.5" />
                <span>Rekap Unit Kerja ({data?.unit_summary.length ?? 0})</span>
              </button>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="size-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, NIP, unit..."
                  className="h-9 pl-8 pr-3 rounded-[8px] border border-[#e2e6eb] text-xs bg-white focus:outline-none focus:border-[#0a2540] w-48"
                />
              </div>

              <select
                aria-label="Pilih Tahun"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="h-9 px-2.5 rounded-[8px] border border-[#e2e6eb] text-xs bg-white focus:outline-none focus:border-[#0a2540]"
              >
                {[currentYear, currentYear - 1, currentYear - 2].map((y) => (
                  <option key={y} value={y}>
                    Tahun {y}
                  </option>
                ))}
              </select>

              <select
                aria-label="Pilih Bulan"
                value={monthNum}
                onChange={(e) => setMonthNum(e.target.value)}
                className="h-9 px-2.5 rounded-[8px] border border-[#e2e6eb] text-xs bg-white focus:outline-none focus:border-[#0a2540]"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value || "all"} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Pilih Jenis Kegiatan"
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value)}
                className="h-9 px-2.5 rounded-[8px] border border-[#e2e6eb] text-xs bg-white focus:outline-none focus:border-[#0a2540]"
              >
                <option value="">Semua Jenis</option>
                <option value="coaching">Coaching</option>
                <option value="mentoring">Mentoring</option>
                <option value="counseling">Counseling</option>
              </select>
            </div>
          </div>

          {/* Table Content */}
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500 text-xs">
              <Loader2 className="size-6 animate-spin text-[#0a2540]" />
              <span>Memuat data reporting CMC...</span>
            </div>
          ) : errorMsg ? (
            <div className="py-8 text-center text-xs text-rose-700 font-medium">
              {errorMsg}
            </div>
          ) : activeTab === "practitioners" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-slate-50/80">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Coach / Mentor / Counselor</th>
                    <th className="py-2.5 px-3">Peran</th>
                    <th className="py-2.5 px-3">Unit Kerja</th>
                    <th className="py-2.5 px-3 text-center">Sesi</th>
                    <th className="py-2.5 px-3 text-center">Selesai</th>
                    <th className="py-2.5 px-3 text-center">Pertemuan</th>
                    <th className="py-2.5 px-3 text-center">Peserta</th>
                    <th className="py-2.5 px-3 text-center">JP</th>
                    <th className="py-2.5 px-3">Status Reward</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPractitioners.length === 0 ? (
                    <tr>
                      <td
                        colSpan={10}
                        className="py-8 text-center text-slate-400"
                      >
                        Belum ada aktivitas praktisi pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    filteredPractitioners.map((p) => (
                      <tr
                        key={`${p.nip}-${p.rank}`}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="py-3 px-3 font-bold text-[#0a2540]">
                          #{p.rank}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#0f172a]">
                            {p.nama}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {p.nip || "-"}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-semibold">
                            {p.roles}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-600 max-w-[220px] truncate">
                          {p.unit_kerja || "-"}
                        </td>
                        <td className="py-3 px-3 text-center font-semibold tabular-nums">
                          {p.total_sessions}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-emerald-700 tabular-nums">
                          {p.completed_sessions}
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {p.total_meetings}
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {p.unique_participants}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-[#0a2540] tabular-nums">
                          {p.total_jp} JP
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              p.reward_tier.includes("Prioritas")
                                ? "bg-amber-50 border-amber-300 text-amber-800"
                                : p.reward_tier === "Sangat Aktif"
                                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                  : "bg-slate-50 border-slate-200 text-slate-600"
                            }`}
                          >
                            {p.reward_tier}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : activeTab === "participants" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-slate-50/80">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Pegawai / Peserta</th>
                    <th className="py-2.5 px-3">Unit Kerja</th>
                    <th className="py-2.5 px-3 text-center">Total Sesi</th>
                    <th className="py-2.5 px-3 text-center">Selesai</th>
                    <th className="py-2.5 px-3 text-center">Pertemuan</th>
                    <th className="py-2.5 px-3 text-center">Total JP</th>
                    <th className="py-2.5 px-3 text-center">Sertifikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredParticipants.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 text-center text-slate-400"
                      >
                        Belum ada peserta aktif pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    filteredParticipants.map((p) => (
                      <tr
                        key={`${p.nip}-${p.rank}`}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="py-3 px-3 font-bold text-[#0a2540]">
                          #{p.rank}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-semibold text-[#0f172a]">
                            {p.nama}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {p.nip || "-"}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 max-w-[240px] truncate">
                          {p.unit_kerja || "-"}
                        </td>
                        <td className="py-3 px-3 text-center font-semibold tabular-nums">
                          {p.total_sessions}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-emerald-700 tabular-nums">
                          {p.completed_sessions}
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {p.total_meetings}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-[#0a2540] tabular-nums">
                          {p.total_jp} JP
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {p.total_certificates}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-slate-50/80">
                    <th className="py-2.5 px-3">Unit Kerja</th>
                    <th className="py-2.5 px-3 text-center">Total Sesi</th>
                    <th className="py-2.5 px-3 text-center">Sesi Selesai</th>
                    <th className="py-2.5 px-3 text-center">Peserta Aktif</th>
                    <th className="py-2.5 px-3 text-center">Total JP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUnits.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-slate-400"
                      >
                        Belum ada data unit kerja pada periode ini.
                      </td>
                    </tr>
                  ) : (
                    filteredUnits.map((u) => (
                      <tr key={u.unit_kerja} className="hover:bg-slate-50/70">
                        <td className="py-3 px-3 font-semibold text-[#0f172a]">
                          {u.unit_kerja}
                        </td>
                        <td className="py-3 px-3 text-center font-semibold tabular-nums">
                          {u.total_sessions}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-emerald-700 tabular-nums">
                          {u.completed_sessions}
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {u.active_participants}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-[#0a2540] tabular-nums">
                          {u.total_jp} JP
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <AppFooter />
    </div>
  );
}
