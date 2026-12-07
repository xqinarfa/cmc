"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Minus, Send } from "lucide-react";
import { FAQ_ITEMS } from "@/lib/tentangData";

export default function FaqSection() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [faqFilter, setFaqFilter] = useState<
    "semua" | "umum" | "jp" | "teknis"
  >("semua");

  const filteredFaqs =
    faqFilter === "semua"
      ? FAQ_ITEMS
      : FAQ_ITEMS.filter((f) => f.category === faqFilter);

  return (
    <section
      id="faq"
      className="py-20 sm:py-24 w-full mx-auto px-6 sm:px-12 lg:px-18 xl:px-24"
    >
      <div className="text-center max-w-2xl mx-auto mb-12">
        <span className="text-xs sm:text-[13px] 2xl:text-[15px] font-extrabold uppercase tracking-[1.2px] text-[#64748b]">
          PUSAT INFORMASI &amp; FAQ
        </span>
        <h2 className="text-3xl sm:text-4xl font-extrabold text-[#0b1c38] tracking-tight mt-2 leading-tight">
          Pertanyaan yang Sering Diajukan
        </h2>
        <p className="text-base sm:text-lg text-[#475569] mt-3 leading-relaxed">
          Pedoman ringkas terkait mekanisme jam pelajaran, konfidensialitas, dan
          teknis platform.
        </p>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center justify-center gap-2.5 mb-10 flex-wrap">
        {[
          { id: "semua", label: "Semua Kategori" },
          { id: "jp", label: "Jam Pelajaran (JP)" },
          { id: "umum", label: "Prinsip Layanan" },
          { id: "teknis", label: "Teknis & SIASN" },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setFaqFilter(f.id as "semua" | "umum" | "jp" | "teknis");
              setOpenFaqIndex(0);
            }}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              faqFilter === f.id
                ? "bg-[#0b1c38] text-white shadow-sm"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Accordion Items */}
      <div className="space-y-4">
        {filteredFaqs.map((faq, idx) => {
          const isOpen = openFaqIndex === idx;
          return (
            <div
              key={idx}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs"
            >
              <button
                type="button"
                onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                className="w-full p-5 sm:p-6 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="text-base sm:text-lg font-bold text-[#0b1c38] leading-snug">
                  {faq.question}
                </span>
                <span className="text-slate-400 shrink-0">
                  {isOpen ? (
                    <Minus className="w-5 h-5" />
                  ) : (
                    <Plus className="w-5 h-5" />
                  )}
                </span>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 sm:px-6 pb-6 pt-4 text-sm sm:text-base text-[#475569] leading-relaxed border-t border-slate-100">
                      {faq.answer}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Action Row */}
      <div className="mt-12 p-6 sm:p-8 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
        <div className="text-left">
          <h4 className="text-base sm:text-lg font-bold text-[#0b1c38]">
            Masih memiliki pertanyaan terkait sesi Anda?
          </h4>
          <p className="text-sm sm:text-base text-[#475569] mt-1">
            Hubungi Helpdesk BPSDMP Kemenhub untuk informasi lebih lanjut.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0b1c38] hover:bg-[#142d54] text-white text-sm sm:text-base font-semibold transition-all shadow-sm shrink-0"
        >
          <span>Hubungi Kami</span>
          <Send className="w-4 h-4 shrink-0" />
        </Link>
      </div>
    </section>
  );
}
