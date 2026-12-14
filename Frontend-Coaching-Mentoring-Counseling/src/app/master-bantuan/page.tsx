"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  BookOpen,
  ExternalLink,
  HelpCircle,
  Home,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Video,
} from "lucide-react";
import { AppNavbar, AppFooter, AdminGuard } from "@/components/common";
import {
  DEFAULT_HELP_CENTER_CONFIG,
  HelpCenterConfig,
  loadHelpCenterConfig,
  resetHelpCenterConfig,
  saveHelpCenterConfig,
} from "@/lib/helpCenterData";

type ManageTab = "umum" | "alur" | "panduan" | "video" | "faq";

function MasterBantuanContent() {
  const [config, setConfig] = useState<HelpCenterConfig>(
    DEFAULT_HELP_CENTER_CONFIG,
  );
  const [activeTab, setActiveTab] = useState<ManageTab>("faq");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setConfig(loadHelpCenterConfig());
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleSave = () => {
    saveHelpCenterConfig(config);
    showToast("Perubahan Pusat Bantuan berhasil disimpan!");
  };

  const handleReset = () => {
    const restored = resetHelpCenterConfig();
    setConfig(restored);
    showToast("Konten Pusat Bantuan dikembalikan ke pengaturan bawaan.");
  };

  return (
    <div className="min-h-dvh w-full bg-[#f7f9fb] text-[#0f172a] font-sans antialiased selection:bg-[#0a2540] selection:text-white flex flex-col justify-between">
      <AppNavbar />

      {/* Hero Section */}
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
            <Link
              href="/master"
              className="text-white/60 hover:text-white transition-colors"
            >
              Master Data
            </Link>
            <span className="text-white/40">/</span>
            <span className="text-white font-semibold">
              Master Pusat Bantuan
            </span>
          </nav>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-1 pb-1">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="flex flex-col gap-1.5 max-w-2xl"
            >
              <h1 className="text-[26px] sm:text-[28px] font-bold leading-tight text-white tracking-[-0.4px]">
                Master Pusat Bantuan, Panduan &amp; FAQ
              </h1>
              <p className="text-[13.5px] font-normal leading-[21px] text-white/90">
                Kelola konten Alur Sistem, Panduan Peran, Video Tutorial, dan
                FAQ yang tampil di halaman Pusat Bantuan pengguna.
              </p>
            </motion.div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/bantuan"
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[12px] font-semibold transition-all backdrop-blur-md"
              >
                <ExternalLink className="size-3.5" />
                <span>Lihat Halaman Bantuan</span>
              </Link>
              <button
                type="button"
                onClick={handleReset}
                className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-white/10 hover:bg-white/20 border border-white/15 text-white text-[12px] font-semibold transition-all cursor-pointer"
              >
                <RotateCcw className="size-3.5" />
                <span>Reset Default</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded-[8px] bg-emerald-500 hover:bg-emerald-600 text-white text-[12px] font-semibold transition-all shadow-2xs cursor-pointer"
              >
                <Save className="size-3.5" />
                <span>Simpan Perubahan</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 -mt-10 relative z-20 pb-16 flex-1 flex flex-col gap-5">
        {toast && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-[12px] text-xs font-semibold shadow-xs">
            {toast}
          </div>
        )}

        {/* Tab Bar */}
        <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-3 shadow-xs flex flex-wrap items-center gap-2">
          {[
            { id: "faq" as const, label: `FAQ (${config.faqs.length})`, icon: HelpCircle },
            { id: "video" as const, label: `Video Tutorial (${config.videos.length})`, icon: Video },
            { id: "panduan" as const, label: `Panduan Peran (${config.guides.length})`, icon: BookOpen },
            { id: "alur" as const, label: `Alur Sistem (${config.timeline.length})`, icon: Sparkles },
            { id: "umum" as const, label: "Judul & Deskripsi", icon: Home },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`h-9 px-3.5 rounded-[8px] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === t.id
                    ? "bg-[#0a2244] text-white"
                    : "bg-slate-50 text-slate-700 border border-[#e2e6eb] hover:bg-slate-100"
                }`}
              >
                <Icon className="size-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab: Umum */}
        {activeTab === "umum" && (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 shadow-xs space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Hero Pusat Bantuan
              </label>
              <input
                type="text"
                value={config.heroTitle}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, heroTitle: e.target.value }))
                }
                className="w-full h-9 px-3 rounded-[8px] border border-[#e2e6eb] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subjudul / Deskripsi Hero
              </label>
              <textarea
                rows={3}
                value={config.heroSubtitle}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    heroSubtitle: e.target.value,
                  }))
                }
                className="w-full p-3 rounded-[8px] border border-[#e2e6eb] text-xs resize-none"
              />
            </div>
          </div>
        )}

        {/* Tab: FAQ */}
        {activeTab === "faq" && (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0f172a]">Daftar FAQ</h2>
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    faqs: [
                      ...prev.faqs,
                      {
                        id: `faq-${Date.now()}`,
                        category: "Umum",
                        question: "Pertanyaan baru...",
                        answer: "Jawaban...",
                      },
                    ],
                  }))
                }
                className="h-8.5 px-3 rounded-[8px] bg-[#0a2244] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Tambah FAQ</span>
              </button>
            </div>

            <div className="space-y-3">
              {config.faqs.map((faq, idx) => (
                <div
                  key={faq.id}
                  className="p-4 rounded-[12px] border border-[#e2e6eb] bg-slate-50/50 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={faq.category}
                      onChange={(e) => {
                        const next = [...config.faqs];
                        next[idx] = { ...faq, category: e.target.value };
                        setConfig((prev) => ({ ...prev, faqs: next }));
                      }}
                      placeholder="Kategori"
                      className="w-36 h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) => {
                        const next = [...config.faqs];
                        next[idx] = { ...faq, question: e.target.value };
                        setConfig((prev) => ({ ...prev, faqs: next }));
                      }}
                      placeholder="Pertanyaan"
                      className="flex-1 h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({
                          ...prev,
                          faqs: prev.faqs.filter((f) => f.id !== faq.id),
                        }))
                      }
                      className="p-1.5 rounded-[8px] text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Hapus FAQ"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    value={faq.answer}
                    onChange={(e) => {
                      const next = [...config.faqs];
                      next[idx] = { ...faq, answer: e.target.value };
                      setConfig((prev) => ({ ...prev, faqs: next }));
                    }}
                    placeholder="Jawaban"
                    className="w-full p-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs resize-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab: Video Tutorial */}
        {activeTab === "video" && (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0f172a]">
                Daftar Video Tutorial
              </h2>
              <button
                type="button"
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    videos: [
                      ...prev.videos,
                      {
                        id: `vid-${Date.now()}`,
                        title: "Judul Video Baru",
                        duration: "03:00",
                        audience: "Semua Pengguna",
                        summary: "Ringkasan video tutorial...",
                        videoUrl: "",
                        highlights: [],
                      },
                    ],
                  }))
                }
                className="h-8.5 px-3 rounded-[8px] bg-[#0a2244] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Tambah Video</span>
              </button>
            </div>

            <div className="space-y-3">
              {config.videos.map((vid, idx) => (
                <div
                  key={vid.id}
                  className="p-4 rounded-[12px] border border-[#e2e6eb] bg-slate-50/50 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={vid.title}
                      onChange={(e) => {
                        const next = [...config.videos];
                        next[idx] = { ...vid, title: e.target.value };
                        setConfig((prev) => ({ ...prev, videos: next }));
                      }}
                      placeholder="Judul Video"
                      className="sm:col-span-2 h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={vid.audience}
                      onChange={(e) => {
                        const next = [...config.videos];
                        next[idx] = { ...vid, audience: e.target.value };
                        setConfig((prev) => ({ ...prev, videos: next }));
                      }}
                      placeholder="Target Peran"
                      className="h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={vid.duration}
                        onChange={(e) => {
                          const next = [...config.videos];
                          next[idx] = { ...vid, duration: e.target.value };
                          setConfig((prev) => ({ ...prev, videos: next }));
                        }}
                        placeholder="Durasi (03:45)"
                        className="flex-1 h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((prev) => ({
                            ...prev,
                            videos: prev.videos.filter((v) => v.id !== vid.id),
                          }))
                        }
                        className="p-1.5 rounded-[8px] text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Hapus Video"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="url"
                    value={vid.videoUrl}
                    onChange={(e) => {
                      const next = [...config.videos];
                      next[idx] = { ...vid, videoUrl: e.target.value };
                      setConfig((prev) => ({ ...prev, videos: next }));
                    }}
                    placeholder="URL Video (YouTube / Google Drive / MP4)"
                    className="w-full h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs font-mono"
                  />
                  <textarea
                    rows={2}
                    value={vid.summary}
                    onChange={(e) => {
                      const next = [...config.videos];
                      next[idx] = { ...vid, summary: e.target.value };
                      setConfig((prev) => ({ ...prev, videos: next }));
                    }}
                    placeholder="Ringkasan video"
                    className="w-full p-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs resize-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab: Panduan Peran */}
        {activeTab === "panduan" && (
          <div className="space-y-4">
            {config.guides.map((guide, gIdx) => (
              <div
                key={guide.id}
                className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={guide.label}
                    onChange={(e) => {
                      const next = [...config.guides];
                      next[gIdx] = { ...guide, label: e.target.value };
                      setConfig((prev) => ({ ...prev, guides: next }));
                    }}
                    className="h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] text-xs font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...config.guides];
                      next[gIdx] = {
                        ...guide,
                        steps: [
                          ...guide.steps,
                          {
                            title: `${guide.steps.length + 1}. Langkah Baru`,
                            detail: "Penjelasan langkah...",
                          },
                        ],
                      };
                      setConfig((prev) => ({ ...prev, guides: next }));
                    }}
                    className="h-8 px-2.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="size-3.5" />
                    <span>Tambah Langkah</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={guide.intro}
                  onChange={(e) => {
                    const next = [...config.guides];
                    next[gIdx] = { ...guide, intro: e.target.value };
                    setConfig((prev) => ({ ...prev, guides: next }));
                  }}
                  className="w-full p-2.5 rounded-[8px] border border-[#e2e6eb] text-xs resize-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={guide.pdfLabel || ""}
                    onChange={(e) => {
                      const next = [...config.guides];
                      next[gIdx] = { ...guide, pdfLabel: e.target.value };
                      setConfig((prev) => ({ ...prev, guides: next }));
                    }}
                    placeholder="Label Tombol PDF (misal: Buku Panduan Peserta PDF)"
                    className="h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-slate-50 text-xs"
                  />
                  <input
                    type="url"
                    value={guide.pdfUrl || ""}
                    onChange={(e) => {
                      const next = [...config.guides];
                      next[gIdx] = { ...guide, pdfUrl: e.target.value };
                      setConfig((prev) => ({ ...prev, guides: next }));
                    }}
                    placeholder="URL Dokumen Panduan PDF (https://.../panduan.pdf)"
                    className="sm:col-span-2 h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-slate-50 text-xs font-mono"
                  />
                </div>
                <div className="space-y-2">
                  {guide.steps.map((step, sIdx) => (
                    <div
                      key={sIdx}
                      className="p-3 rounded-[10px] border border-[#e2e6eb] bg-slate-50/50 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={step.title}
                          onChange={(e) => {
                            const next = [...config.guides];
                            const steps = [...guide.steps];
                            steps[sIdx] = { ...step, title: e.target.value };
                            next[gIdx] = { ...guide, steps };
                            setConfig((prev) => ({ ...prev, guides: next }));
                          }}
                          className="flex-1 h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...config.guides];
                            next[gIdx] = {
                              ...guide,
                              steps: guide.steps.filter((_, i) => i !== sIdx),
                            };
                            setConfig((prev) => ({ ...prev, guides: next }));
                          }}
                          className="p-1.5 rounded-[8px] text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={step.detail}
                        onChange={(e) => {
                          const next = [...config.guides];
                          const steps = [...guide.steps];
                          steps[sIdx] = { ...step, detail: e.target.value };
                          next[gIdx] = { ...guide, steps };
                          setConfig((prev) => ({ ...prev, guides: next }));
                        }}
                        className="w-full p-2 rounded-[8px] border border-[#e2e6eb] bg-white text-xs resize-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab: Alur Sistem */}
        {activeTab === "alur" && (
          <div className="bg-white border border-[#e2e6eb] rounded-[14px] p-5 shadow-xs space-y-3">
            {config.timeline.map((stage, idx) => (
              <div
                key={stage.id}
                className="p-4 rounded-[12px] border border-[#e2e6eb] bg-slate-50/50 space-y-2"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={stage.title}
                    onChange={(e) => {
                      const next = [...config.timeline];
                      next[idx] = { ...stage, title: e.target.value };
                      setConfig((prev) => ({ ...prev, timeline: next }));
                    }}
                    className="h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={stage.actor}
                    onChange={(e) => {
                      const next = [...config.timeline];
                      next[idx] = { ...stage, actor: e.target.value };
                      setConfig((prev) => ({ ...prev, timeline: next }));
                    }}
                    className="h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={stage.statusBadge}
                    onChange={(e) => {
                      const next = [...config.timeline];
                      next[idx] = { ...stage, statusBadge: e.target.value };
                      setConfig((prev) => ({ ...prev, timeline: next }));
                    }}
                    className="h-8 px-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={stage.description}
                  onChange={(e) => {
                    const next = [...config.timeline];
                    next[idx] = { ...stage, description: e.target.value };
                    setConfig((prev) => ({ ...prev, timeline: next }));
                  }}
                  className="w-full p-2.5 rounded-[8px] border border-[#e2e6eb] bg-white text-xs resize-none"
                />
              </div>
            ))}
          </div>
        )}
      </main>

      <AppFooter />
    </div>
  );
}

export default function MasterBantuanPage() {
  return (
    <AdminGuard>
      <MasterBantuanContent />
    </AdminGuard>
  );
}
