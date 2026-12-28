"use client";

import { withBasePath } from "@/lib/basePath";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpen,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  Home,
  PlayCircle,
  Search,
  Settings2,
  Sparkles,
  Video,
  CheckCircle2,
} from "lucide-react";
import { AppNavbar, AppFooter } from "@/components/common";
import {
  DEFAULT_HELP_CENTER_CONFIG,
  HelpCenterConfig,
  loadHelpCenterConfig,
} from "@/lib/helpCenterData";
import { isSuperAdmin } from "@/lib/authGuard";

type ActiveTab = "alur" | "panduan" | "video" | "faq";

function getBadgeClass(tone: string) {
  switch (tone) {
    case "amber":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "emerald":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "purple":
      return "bg-purple-50 text-purple-800 border-purple-200";
    case "blue":
      return "bg-blue-50 text-blue-800 border-blue-200";
    case "solid-emerald":
      return "bg-emerald-600 text-white border-emerald-600";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export default function BantuanPage() {
  const [config, setConfig] = useState<HelpCenterConfig>(
    DEFAULT_HELP_CENTER_CONFIG,
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>("alur");
  const [selectedGuideId, setSelectedGuideId] = useState<string>("peserta");
  const [faqQuery, setFaqQuery] = useState("");
  const [openFaqId, setOpenFaqId] = useState<string | null>(null);
  const [canManage, setCanManage] = useState(false);

  useEffect(() => {
    const loaded = loadHelpCenterConfig();
    setConfig(loaded);
    if (loaded.guides[0]) setSelectedGuideId(loaded.guides[0].id);
    if (loaded.faqs[0]) setOpenFaqId(loaded.faqs[0].id);

    try {
      const raw =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isSuperAdmin(parsed?.role) || parsed?.role === "admin") {
          setCanManage(true);
        }
      }
    } catch {}

    const onUpdate = () => {
      setConfig(loadHelpCenterConfig());
    };
    window.addEventListener("cmc_help_center_updated", onUpdate);
    return () =>
      window.removeEventListener("cmc_help_center_updated", onUpdate);
  }, []);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return config.faqs;
    return config.faqs.filter(
      (f) =>
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q),
    );
  }, [config.faqs, faqQuery]);

  const activeGuide =
    config.guides.find((g) => g.id === selectedGuideId) || config.guides[0];

  const tabs: { id: ActiveTab; label: string; count: number; icon: typeof BookOpen }[] = [
    { id: "alur", label: "Alur Sistem", count: config.timeline.length, icon: Sparkles },
    { id: "panduan", label: "Panduan Peran", count: config.guides.length, icon: BookOpen },
    { id: "video", label: "Video Tutorial", count: config.videos.length, icon: Video },
    { id: "faq", label: "FAQ", count: config.faqs.length, icon: HelpCircle },
  ];

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased selection:bg-[#0a2540] selection:text-white flex flex-col justify-between">
      <AppNavbar />

      {/* Full-Bleed Hero Section */}
      <section
        className="relative w-full overflow-hidden pt-24 pb-28 text-white shadow-[0px_12px_28px_0px_rgba(15,23,42,0.08)]"
        style={{
          backgroundImage:
            "linear-gradient(134.65deg, rgb(10, 34, 68) 0%, rgb(13, 44, 84) 45%, rgb(11, 58, 107) 100%)",
          borderBottomLeftRadius: "24px",
          borderBottomRightRadius: "24px",
        }}
      >
        <div
          aria-hidden="true"
          className="absolute opacity-90 -right-[100px] -top-[100px] size-[500px] rounded-full pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(37,99,235,0.35) 0%, rgba(37,99,235,0) 65%)",
          }}
        />
        <div
          aria-hidden="true"
          className="absolute right-0 top-0 bottom-0 w-[55%] pointer-events-none overflow-hidden hidden md:block opacity-45 mix-blend-luminosity"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={withBasePath("/assets/kemenhub_hero.png")}
            alt="Kementerian Perhubungan"
            className="w-full h-full object-cover object-left"
            style={{
              maskImage:
                "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 30%, rgba(0,0,0,1) 85%)",
              WebkitMaskImage:
                "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.4) 30%, rgba(0,0,0,1) 85%)",
            }}
          />
        </div>

        <div className="w-full mx-auto px-6 sm:px-12 lg:px-18 xl:px-24 relative z-10">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-2 text-[12px] text-white/70 font-medium mb-2.5"
          >
            <Link
              href="/dashboard"
              className="text-white/60 hover:text-white transition-colors inline-flex items-center gap-1"
            >
              <Home className="size-3.5" strokeWidth={2} />
              <span>Beranda</span>
            </Link>
            <span className="text-white/40">/</span>
            <span className="text-white font-semibold">Pusat Bantuan</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1 pb-1">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="flex flex-col gap-1.5 max-w-2xl"
            >
              <h1 className="text-[26px] sm:text-[28px] font-bold leading-tight text-white tracking-[-0.4px]">
                {config.heroTitle}
              </h1>
              <p className="text-[13.5px] font-normal leading-[21px] text-white/90">
                {config.heroSubtitle}
              </p>
            </motion.div>

            {canManage && (
              <Link
                href="/master-bantuan"
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-white text-[#0a2244] hover:bg-slate-100 font-semibold text-[12px] transition-all shadow-2xs self-start sm:self-auto"
              >
                <Settings2 className="size-3.5" strokeWidth={2} />
                <span>Kelola Pusat Bantuan</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-10 relative z-20 pb-16 flex-1 flex flex-col gap-5">
        {/* Floating Tab Switcher Bar */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="bg-gray-100 border border-[#e2e6eb] rounded-[14px] p-3 sm:p-4 shadow-[0px_12px_24px_rgba(0,0,0,0.09)] relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-[0.06] invert rounded-[14px] pointer-events-none"
            style={{
              backgroundImage: `url("${withBasePath("/hero-background.svg")}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          />
          <div className="relative z-10 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-between gap-2 px-4 py-3 rounded-[10px] border text-left transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#0a2244] text-white border-[#0a2244] shadow-xs"
                      : "bg-white/90 hover:bg-white text-[#334155] border-[#e2e6eb]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="size-4 shrink-0" strokeWidth={2} />
                    <span className="text-[13px] font-semibold truncate">
                      {tab.label}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Tab 1: Alur Sistem */}
        {activeTab === "alur" && (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 sm:p-6 shadow-xs">
            <div className="flex items-center gap-2.5 mb-5">
              <span className="text-[11.5px] font-bold tracking-[0.6px] uppercase text-[#64748b]">
                Alur Pelaksanaan CMC End-to-End
              </span>
              <div className="flex-1 h-px bg-[#e2e6eb]" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {config.timeline.map((stage) => (
                <div
                  key={stage.id}
                  className="p-4 rounded-[12px] border border-[#e2e6eb] bg-slate-50/50 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center justify-center size-7 rounded-lg bg-[#0a2244] text-white text-xs font-bold">
                      {stage.step}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${getBadgeClass(stage.badgeTone)}`}
                    >
                      {stage.statusBadge}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-bold text-[#0f172a]">
                    {stage.title}
                  </h3>
                  <div className="text-[11.5px] font-medium text-[#0a2540]">
                    Aktor: {stage.actor}
                  </div>
                  <p className="text-[12.5px] text-[#475569] leading-relaxed">
                    {stage.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Panduan Peran */}
        {activeTab === "panduan" && (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 sm:p-6 shadow-xs flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              {config.guides.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGuideId(g.id)}
                  className={`h-9 px-3.5 rounded-[8px] text-xs font-semibold border transition-colors cursor-pointer ${
                    activeGuide?.id === g.id
                      ? "bg-[#0a2244] text-white border-[#0a2244]"
                      : "bg-slate-50 text-slate-700 border-[#e2e6eb] hover:bg-slate-100"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {activeGuide && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-[#e2e6eb] rounded-[10px] p-3.5">
                  <p className="text-[13px] text-[#475569] leading-relaxed">
                    {activeGuide.intro}
                  </p>
                  {activeGuide.pdfUrl?.trim() && (
                    <a
                      href={activeGuide.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3.5 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors shadow-2xs"
                    >
                      <FileText className="size-3.5" />
                      <span>
                        {activeGuide.pdfLabel?.trim() || "Unduh Panduan (PDF)"}
                      </span>
                      <Download className="size-3.5" />
                    </a>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {activeGuide.steps.map((step, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-[12px] border border-[#e2e6eb] bg-white flex flex-col gap-1.5"
                    >
                      <h4 className="text-[13.5px] font-bold text-[#0f172a]">
                        {step.title}
                      </h4>
                      <p className="text-[12.5px] text-[#475569] leading-relaxed">
                        {step.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Video Tutorial */}
        {activeTab === "video" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {config.videos.map((vid) => (
              <div
                key={vid.id}
                className="bg-white border border-[#e2e6eb] rounded-[14px] overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <div className="p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#0a2540] border border-blue-200">
                      {vid.audience}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-slate-500 font-medium">
                      <Clock className="size-3.5" />
                      {vid.duration}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-bold text-[#0f172a]">
                    {vid.title}
                  </h3>
                  <p className="text-[12.5px] text-[#475569] leading-relaxed">
                    {vid.summary}
                  </p>
                  {vid.highlights.length > 0 && (
                    <ul className="space-y-1.5 pt-1">
                      {vid.highlights.map((h, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-[12px] text-[#334155]"
                        >
                          <CheckCircle2 className="size-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="px-5 py-3.5 bg-slate-50 border-t border-[#e2e6eb]">
                  {vid.videoUrl ? (
                    <a
                      href={vid.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full h-9 px-3 rounded-[8px] bg-[#0a2244] hover:bg-[#13396b] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <PlayCircle className="size-4" />
                      <span>Tonton Video Tutorial</span>
                      <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    <div className="w-full h-9 px-3 rounded-[8px] bg-slate-100 text-slate-500 text-xs font-medium inline-flex items-center justify-center gap-1.5">
                      <PlayCircle className="size-4" />
                      <span>Tautan video belum diatur Admin</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 4: FAQ */}
        {activeTab === "faq" && (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 sm:p-6 shadow-xs flex flex-col gap-4">
            <div className="relative max-w-md">
              <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder="Cari pertanyaan atau topik FAQ..."
                className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-[#e2e6eb] rounded-[8px] focus:bg-white focus:border-[#0a2540]/40 outline-none"
              />
            </div>

            <div className="divide-y divide-[#e2e6eb] border border-[#e2e6eb] rounded-[12px] overflow-hidden">
              {filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-slate-100 text-slate-600 shrink-0">
                          {faq.category}
                        </span>
                        <span className="text-[13px] font-semibold text-[#0f172a]">
                          {faq.question}
                        </span>
                      </div>
                      <ChevronDown
                        className={`size-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 text-[12.5px] text-[#475569] leading-relaxed bg-slate-50/40 border-t border-slate-100">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredFaqs.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-500">
                  Tidak ada FAQ yang cocok dengan kata kunci &quot;{faqQuery}&quot;.
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <AppFooter />
    </div>
  );
}
