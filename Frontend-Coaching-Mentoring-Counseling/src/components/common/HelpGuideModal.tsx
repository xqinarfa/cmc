"use client";

import { withBasePath } from "@/lib/basePath";
import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Award,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileText,
  HelpCircle,
  Play,
  PlayCircle,
  Search,
  Send,
  ShieldCheck,
  Users,
  Video,
  X,
} from "lucide-react";

interface HelpGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface TimelineStage {
  step: number;
  title: string;
  actor: string;
  statusBadge: string;
  badgeClass: string;
  description: string;
  icon: React.ReactNode;
}

interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

interface GuideSection {
  id: "peserta" | "coach" | "verifikator" | "admin";
  label: string;
  badgeClass: string;
  intro: string;
  steps: { title: string; detail: string }[];
}

interface VideoTutorialItem {
  id: string;
  title: string;
  duration: string;
  audience: string;
  summary: string;
  videoUrl: string;
  posterUrl: string;
  highlights: string[];
}

const SYSTEM_TIMELINE: TimelineStage[] = [
  {
    step: 1,
    title: "Pembuatan & Pengajuan Sesi Baru",
    actor: "Peserta / Pejabat Struktural / Coach / Admin",
    statusBadge: "Pengajuan Awal",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    description:
      "Pengguna memilih Data Pegawai, Pendamping (Coach / Mentor / Consultant), Verifikator (Pejabat Struktural/Pimpinan), Jenis Kegiatan, dan Topik Pengembangan. Token pairing dibuat otomatis.",
    icon: <Send className="size-4" />,
  },
  {
    step: 2,
    title: "Verifikasi Kesediaan Coach / Mentor / Consultant",
    actor: "Coach / Mentor / Consultant",
    statusBadge: "Menunggu Verifikasi Pendamping",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    description:
      "Pendamping yang dipilih wajib memverifikasi pengajuan sesi: Terima dengan Catatan agar sesi dapat dimulai, atau Tolak dengan Catatan jika belum dapat dilaksanakan. Keputusan tercatat di Log Aktivitas dan notifikasi real-time.",
    icon: <ClipboardCheck className="size-4" />,
  },
  {
    step: 3,
    title: "Pelaksanaan & Pencatatan Pertemuan",
    actor: "Peserta & Coach / Mentor / Consultant",
    statusBadge: "Berlangsung",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    description:
      "Peserta maupun Coach dapat menambahkan jadwal pertemuan (Luring/Daring/Hybrid). Coach / Mentor / Consultant mengisi form catatan pertemuan beserta pembahasan, umpan balik, rencana tindak lanjut, dan dokumentasi (1 pertemuan = 2 JP, maks. 2 pertemuan/bulan = 4 JP per orang lintas sesi).",
    icon: <CalendarPlus className="size-4" />,
  },
  {
    step: 4,
    title: "Penutupan Sesi & Pengisian Hasil Coaching Peserta",
    actor: "Coach (Tutup Sesi) → Peserta (Isi Hasil)",
    statusBadge: "Menunggu Hasil Peserta",
    badgeClass: "bg-purple-50 text-purple-800 border-purple-200",
    description:
      "Setelah seluruh pertemuan selesai, Coach / Moderator menandai sesi selesai. Peserta diharuskan mengisi Hasil Coaching (ringkasan capaian, rencana tindak lanjut, & dampak kinerja) agar sesi otomatis diteruskan ke Verifikator.",
    icon: <FileCheck2 className="size-4" />,
  },
  {
    step: 5,
    title: "Pemeriksaan & Persetujuan Verifikator",
    actor: "Verifikator (Pejabat Struktural / Atasan Langsung)",
    statusBadge: "Menunggu Verifikasi Verifikator",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    description:
      "Verifikator meninjau riwayat pertemuan dan Hasil Coaching yang telah diisi Peserta, lalu memilih Setujui & Terbitkan Sertifikat atau Kembalikan untuk Perbaikan jika masih perlu dilengkapi.",
    icon: <ShieldCheck className="size-4" />,
  },
  {
    step: 6,
    title: "Selesai & Penerbitan Sertifikat Digital",
    actor: "Sistem Otomatis",
    statusBadge: "Selesai",
    badgeClass: "bg-emerald-600 text-white border-emerald-600",
    description:
      "Sertifikat resmi unik per peserta (dilengkapi QR Code & Barcode tracking keaslian) otomatis diterbitkan dan dapat diunduh pada menu Sertifikat, serta jam pelajaran (JP) terakumulasi ke capaian tahunan.",
    icon: <Award className="size-4" />,
  },
];

const ROLE_MATRIX = [
  {
    role: "Peserta (Pegawai)",
    color: "bg-blue-50 border-blue-200 text-blue-900",
    duties:
      "Mengajukan sesi (1-on-1), menambah jadwal pertemuan, berdiskusi di Live Chat, mengisi Hasil Coaching saat sesi selesai, dan mengunduh sertifikat.",
  },
  {
    role: "Coach / Mentor / Consultant",
    color: "bg-emerald-50 border-emerald-200 text-emerald-900",
    duties:
      "Memverifikasi pengajuan sesi (terima/tolak dengan catatan), menambah jadwal pertemuan, mengisi form catatan pertemuan, menunjuk moderator (1-on-Group), dan menandai sesi selesai.",
  },
  {
    role: "Verifikator (Pejabat Struktural)",
    color: "bg-amber-50 border-amber-200 text-amber-900",
    duties:
      "Memantau sesi bawahan sesuai jenjang eselon, meninjau catatan pertemuan & Hasil Coaching peserta, serta menyetujui penerbitan sertifikat atau mengembalikan untuk revisi.",
  },
  {
    role: "Admin / Super Admin",
    color: "bg-slate-100 border-slate-200 text-slate-900",
    duties:
      "Mengelola Master Pegawai & SIK, menetapkan Coach/Mentor/Consultant (satuan maupun impor Excel massal), serta memantau seluruh sesi sesuai cakupan unit/instansi.",
  },
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "diff-cmc",
    category: "Umum",
    question: "Apa perbedaan Coaching, Mentoring, dan Counseling di sistem ini?",
    answer:
      "Coaching berfokus pada pembimbingan oleh Coach untuk menggali potensi dan solusi peningkatan kinerja. Mentoring adalah transfer pengetahuan dan pengalaman dari Mentor yang lebih senior/berpengalaman. Counseling adalah konsultasi pendampingan bersama Consultant untuk penyelesaian permasalahan kerja atau pengembangan karier.",
  },
  {
    id: "awaiting-practitioner",
    category: "Alur Sesi",
    question: "Mengapa sesi yang baru dibuat belum langsung berstatus Berlangsung?",
    answer:
      "Setiap pengajuan sesi baru masuk ke status 'Menunggu Verifikasi Coach / Mentor / Consultant'. Pendamping yang dipilih harus mengonfirmasi kesediaannya dengan memilih Terima dengan Catatan agar sesi berubah menjadi Berlangsung, atau Tolak dengan Catatan apabila belum dapat dilaksanakan.",
  },
  {
    id: "waiting-statuses",
    category: "Dashboard",
    question: "Apa perbedaan status 'Menunggu' berwarna Amber, Ungu, dan Biru di Dashboard?",
    answer:
      "Amber ('Menunggu Verifikasi Coach/Mentor/Consultant') berarti sesi baru diajukan dan menunggu konfirmasi kesediaan pendamping. Ungu ('Menunggu Hasil Peserta') berarti sesi sudah ditandai selesai oleh Coach dan Peserta wajib mengisi Hasil Coaching. Biru ('Menunggu Verifikasi Verifikator') berarti Hasil Coaching sudah diisi dan menunggu persetujuan Verifikator untuk penerbitan sertifikat.",
  },
  {
    id: "who-adds-and-fills-meeting",
    category: "Pertemuan",
    question: "Siapa yang membuat jadwal pertemuan dan siapa yang mengisi form pertemuan?",
    answer:
      "Penambahan jadwal pertemuan (Tambah Pertemuan) dapat dilakukan oleh Peserta terdaftar maupun Coach / Mentor / Consultant (serta Admin). Sedangkan pengisian form catatan pertemuan (Data & Tujuan, Pembahasan, Umpan Balik, dan Rencana Tindak Lanjut) dilakukan oleh Coach / Mentor / Consultant pada sesi tersebut (atau Admin).",
  },
  {
    id: "hasil-coaching",
    category: "Hasil & Verifikasi",
    question: "Apa yang harus dilakukan Peserta setelah sesi ditandai selesai oleh Coach?",
    answer:
      "Saat Coach menandai sesi selesai, Peserta akan menerima notifikasi dan melihat tombol 'Isi Hasil Coaching' pada halaman Detail Sesi. Peserta wajib mengisi Ringkasan Hasil & Capaian serta Rencana Tindak Lanjut. Begitu disimpan, sesi otomatis diteruskan ke Verifikator untuk persetujuan dan penerbitan sertifikat.",
  },
  {
    id: "verifikator-rule",
    category: "Verifikasi",
    question: "Siapa saja yang dapat dipilih sebagai Verifikator (Pejabat Penilai)?",
    answer:
      "Hanya Pejabat Struktural atau Pimpinan yang dapat menjadi Verifikator. Sistem secara otomatis mendeteksi atasan langsung/pimpinan unit kerja dari data SIK, dan pencarian modal Verifikator juga difilter khusus untuk Pejabat Struktural/Pimpinan.",
  },
  {
    id: "jp-calculation",
    category: "Capaian JP",
    question: "Bagaimana perhitungan Jam Pelajaran (JP) dan batas pertemuan per bulan?",
    answer:
      "Setiap 1 kali pertemuan yang tercatat bernilai 2 JP, dengan batas maksimal 2 kali pertemuan per bulan per sesi dan maksimal 4 JP per orang per bulan lintas seluruh sesi yang disetujui Verifikator untuk penerbitan sertifikat.",
  },
  {
    id: "certificate-verify",
    category: "Sertifikat",
    question: "Bagaimana cara mengunduh dan memverifikasi keaslian sertifikat?",
    answer:
      "Setelah Verifikator menyetujui sesi, sertifikat otomatis tersedia di menu Sertifikat maupun di tab Ringkasan pada Detail Sesi. Setiap peserta mendapatkan nomor sertifikat unik dilengkapi QR Code dan Barcode 128 yang dapat dipindai untuk memverifikasi keasliannya secara publik.",
  },
  {
    id: "import-excel-coach",
    category: "Admin",
    question: "Bagaimana cara Admin menambahkan banyak Coach / Mentor sekaligus?",
    answer:
      "Admin/Super Admin dapat membuka menu Master Pegawai lalu klik tombol 'Impor Coach (Excel)'. Unduh template .xlsx resmi, isi kolom NIP dan peran (Coach/Mentor/Consultant: Ya/Tidak), lalu unggah kembali file tersebut untuk menetapkan praktisi secara massal.",
  },
];

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "peserta",
    label: "Peserta (Pegawai)",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    intro:
      "Panduan langkah demi langkah bagi Pegawai ASN untuk mengajukan sesi, mengikuti pertemuan, mengisi hasil coaching, hingga mengunduh sertifikat.",
    steps: [
      {
        title: "1. Ajukan Sesi Baru",
        detail:
          "Buka menu Sesi → Catat Sesi Baru. Pastikan Data Pegawai, Pendamping (Coach/Mentor/Consultant), dan Verifikator (Pejabat Struktural) sudah sesuai, lalu pilih Jenis Kegiatan dan isi Topik Pengembangan.",
      },
      {
        title: "2. Tunggu Verifikasi Kesediaan Pendamping",
        detail:
          "Sesi yang baru diajukan berstatus Menunggu Verifikasi Coach/Mentor/Consultant (badge amber). Pantau notifikasi real-time pada ikon lonceng di navbar untuk mengetahui apakah sesi diterima atau ditolak beserta catatannya.",
      },
      {
        title: "3. Jadwalkan & Ikuti Pertemuan",
        detail:
          "Setelah sesi diterima (Berlangsung), Anda maupun Coach dapat klik Tambah Pertemuan (Luring/Daring/Hybrid) pada tab Pertemuan. Gunakan tab Diskusi untuk koordinasi langsung secara real-time.",
      },
      {
        title: "4. Isi Hasil Coaching Setelah Sesi Selesai",
        detail:
          "Begitu Coach menandai sesi selesai (Menunggu Hasil Peserta), klik tombol Isi Hasil Coaching di halaman Detail Sesi. Lengkapi Ringkasan Hasil & Capaian, Rencana Tindak Lanjut, dan Dampak Kinerja agar sesi otomatis diteruskan ke Verifikator.",
      },
      {
        title: "5. Unduh Sertifikat Digital",
        detail:
          "Setelah Verifikator menyetujui sesi, sertifikat resmi dengan QR Code & Barcode tracking langsung tersedia di menu Sertifikat dan tab Ringkasan Detail Sesi.",
      },
    ],
  },
  {
    id: "coach",
    label: "Coach / Mentor / Consultant",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    intro:
      "Panduan bagi Coach, Mentor, atau Consultant dalam merespons pengajuan sesi, mencatat hasil pertemuan, dan menyelesaikan sesi.",
    steps: [
      {
        title: "1. Atur Status Ketersediaan",
        detail:
          "Gunakan sakelar Tersedia / Belum Tersedia di navbar atas agar pegawai mengetahui apakah Anda sedang siap menerima pengajuan sesi baru.",
      },
      {
        title: "2. Verifikasi Pengajuan Sesi (Terima / Tolak dengan Catatan)",
        detail:
          "Buka Dashboard (bagian Perlu Tindakan) atau Detail Sesi. Klik Terima atau Tolak lalu wajib isi catatan kesediaan/alasan penolakan. Sesi baru dapat berjalan setelah diterima.",
      },
      {
        title: "3. Tambah Pertemuan & Isi Form Pertemuan",
        detail:
          "Pada tab Pertemuan, tambahkan jadwal pertemuan dan klik Isi Form Pertemuan. Lengkapi urutan 3 tahap: (1) Data & Tujuan Pertemuan, (2) Identifikasi Kebutuhan, Pembahasan, Umpan Balik & Kesepakatan Solusi, serta (3) Rencana Tindak Lanjut & Dokumentasi.",
      },
      {
        title: "4. Kelola Moderator (Khusus 1-on-Group) & Tutup Sesi",
        detail:
          "Pada sesi kelompok, Anda dapat menunjuk 1 peserta sebagai Moderator sesi. Setelah seluruh pertemuan terlaksana, klik Tandai Sesi Selesai agar Peserta mengisi Hasil Coaching untuk diteruskan ke Verifikator.",
      },
    ],
  },
  {
    id: "verifikator",
    label: "Verifikator (Pejabat Struktural)",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    intro:
      "Panduan bagi Pejabat Struktural / Atasan Langsung untuk memantau sesi bawahan serta memeriksa dan menyetujui penerbitan sertifikat.",
    steps: [
      {
        title: "1. Pantau Cakupan Bawahan di Dashboard",
        detail:
          "Gunakan toggle cakupan di sebelah bar filter (Bawahan & Saya / Unit Kerja / Satuan Kerja vs Terkait Saya Saja) untuk memantau progres sesi seluruh pegawai di bawah kewenangan Anda.",
      },
      {
        title: "2. Tinjau Sesi Berstatus Menunggu Verifikasi Verifikator (Biru)",
        detail:
          "Buka Detail Sesi yang telah selesai diisi Hasil Coaching oleh Peserta. Periksa daftar pertemuan, catatan Coach, serta kartu Hasil Coaching Peserta.",
      },
      {
        title: "3. Setujui & Terbitkan Sertifikat atau Kembalikan Revisi",
        detail:
          "Klik Setujui & Terbitkan Sertifikat jika seluruh dokumentasi sesuai ketentuan, atau pilih Kembalikan untuk Perbaikan apabila masih ada data/laporan yang perlu dilengkapi.",
      },
    ],
  },
  {
    id: "admin",
    label: "Admin / Super Admin",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-200",
    intro:
      "Panduan pengelolaan Master Data Pegawai SIK, penetapan Coach/Mentor/Consultant massal via Excel, dan monitoring sesi.",
    steps: [
      {
        title: "1. Sinkronisasi Master Pegawai SIK",
        detail:
          "Buka menu Master Pegawai untuk mencari pegawai, sinkronisasi individual (Nama/NIP), maupun sinkronisasi per unit kerja dari SIK Kemenhub.",
      },
      {
        title: "2. Penetapan Coach / Mentor / Consultant via Impor Excel",
        detail:
          "Klik tombol Impor Coach (Excel) di Master Pegawai → unduh Template .xlsx resmi → isi NIP & status peran (Coach/Mentor/Consultant: Ya/Tidak) → unggah kembali untuk penetapan massal.",
      },
      {
        title: "3. Monitoring & Audit Log Aktivitas",
        detail:
          "Pantau seluruh sesi sesuai cakupan (Super Admin: semua instansi; Admin: satu unit kerja), periksa tab Aktivitas untuk rekam jejak lengkap, dan ekspor CSV bila diperlukan.",
      },
    ],
  },
];

const VIDEO_TUTORIALS: VideoTutorialItem[] = [
  {
    id: "intro-cmc",
    title: "1. Pengenalan Sistem CMC Kemenhub & Alur Lengkap Sesi",
    duration: "03:15",
    audience: "Semua Pengguna",
    summary:
      "Gambaran umum platform Coaching, Mentoring & Counseling Kemenhub dari pengajuan sesi, verifikasi Coach, pencatatan pertemuan, pengisian hasil peserta, hingga sertifikat digital.",
    videoUrl: withBasePath("/assets/asn_coaching_video.mp4"),
    posterUrl: withBasePath("/assets/asn_coaching_background.jpg"),
    highlights: [
      "Navigasi Dashboard & capaian JP tahunan",
      "Memahami 3 status menunggu (Pendamping, Hasil Peserta, Verifikator)",
      "Notifikasi real-time & log aktivitas sesi",
    ],
  },
  {
    id: "pengajuan-sesi",
    title: "2. Cara Mengajukan Sesi Baru & Memilih Coach / Verifikator",
    duration: "02:40",
    audience: "Peserta & Struktural",
    summary:
      "Langkah cepat mengisi form Catat Sesi Baru: memastikan Data Pegawai & Pendamping di bagian awal, memilih Pejabat Struktural sebagai Verifikator, dan menyalin token pairing.",
    videoUrl: withBasePath("/assets/asn_coaching_video.mp4"),
    posterUrl: withBasePath("/assets/asn_coaching_background.jpg"),
    highlights: [
      "Posisi Data Pegawai, Pendamping & Verifikator di bagian awal",
      "Pemilihan tipe sesi 1-on-1 vs 1-on-Group sesuai peran",
      "Pengiriman notifikasi otomatis ke Coach / Mentor / Consultant",
    ],
  },
  {
    id: "verifikasi-coach-pertemuan",
    title: "3. Verifikasi Coach (Terima/Tolak) & Pengisian Form Pertemuan",
    duration: "04:05",
    audience: "Coach / Mentor / Consultant",
    summary:
      "Panduan bagi Coach/Mentor/Consultant untuk menyetujui atau menolak sesi dengan catatan wajib, menambahkan jadwal pertemuan bersama peserta, dan mengisi form catatan pertemuan.",
    videoUrl: withBasePath("/assets/asn_coaching_video.mp4"),
    posterUrl: withBasePath("/assets/asn_coaching_background.jpg"),
    highlights: [
      "Konfirmasi Terima / Tolak dengan catatan langsung dari Dashboard atau Detail Sesi",
      "Tambah Pertemuan oleh Peserta & Coach (maks. 2 pertemuan/bulan = 4 JP)",
      "Pengisian 3 tahap Form Pertemuan oleh Coach & menandai sesi selesai",
    ],
  },
  {
    id: "hasil-dan-sertifikat",
    title: "4. Pengisian Hasil Coaching Peserta & Verifikasi Sertifikat",
    duration: "03:20",
    audience: "Peserta & Verifikator",
    summary:
      "Cara Peserta mengisi Hasil Coaching setelah sesi selesai dan bagaimana Verifikator meninjau hasil tersebut sebelum menerbitkan sertifikat ber-QR Code & Barcode.",
    videoUrl: withBasePath("/assets/asn_coaching_video.mp4"),
    posterUrl: withBasePath("/assets/asn_coaching_background.jpg"),
    highlights: [
      "Mengisi Ringkasan Hasil, Rencana Tindak Lanjut & Dampak Kinerja",
      "Tinjauan Verifikator dan persetujuan penerbitan sertifikat",
      "Unduh sertifikat & verifikasi keaslian via scan QR/Barcode",
    ],
  },
  {
    id: "admin-impor-excel",
    title: "5. Impor Massal Coach / Mentor via Excel untuk Admin",
    duration: "02:25",
    audience: "Admin & Super Admin",
    summary:
      "Tutorial singkat mengunduh template .xlsx resmi di Master Pegawai, mengisi daftar NIP Coach/Mentor/Consultant, dan memantau laporan hasil impor per baris.",
    videoUrl: withBasePath("/assets/asn_coaching_video.mp4"),
    posterUrl: withBasePath("/assets/asn_coaching_background.jpg"),
    highlights: [
      "Unduh Template_Impor_Coach_CMC.xlsx di Master Pegawai",
      "Format kolom NIP, Coach, Mentor, Consultant, dan Tersedia",
      "Validasi otomatis NIP SIK & ringkasan hasil impor",
    ],
  },
];

export function HelpGuideModal({ isOpen, onClose }: HelpGuideModalProps) {
  const [activeTab, setActiveTab] = useState<"alur" | "panduan" | "video" | "faq">("alur");
  const [selectedGuideRole, setSelectedGuideRole] = useState<GuideSection["id"]>("peserta");
  const [selectedVideoId, setSelectedVideoId] = useState<string>(VIDEO_TUTORIALS[0].id);
  const [faqQuery, setFaqQuery] = useState("");
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);

  const activeGuide = useMemo(
    () => GUIDE_SECTIONS.find((g) => g.id === selectedGuideRole) || GUIDE_SECTIONS[0],
    [selectedGuideRole],
  );

  const activeVideo = useMemo(
    () => VIDEO_TUTORIALS.find((v) => v.id === selectedVideoId) || VIDEO_TUTORIALS[0],
    [selectedVideoId],
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const filteredFaq = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    );
  }, [faqQuery]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-guide-modal-title"
        >
          <div className="fixed inset-0" onClick={onClose} />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="relative z-10 w-full max-w-3xl max-h-[88vh] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-[#0a2540] via-[#103258] to-[#0a2540] text-white flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                  <HelpCircle className="size-5 text-cyan-300" />
                </div>
                <div>
                  <h2
                    id="help-guide-modal-title"
                    className="text-base sm:text-lg font-bold leading-tight"
                  >
                    Pusat Bantuan, Panduan, Video Tutorial &amp; FAQ
                  </h2>
                  <p className="text-xs text-blue-200 mt-0.5">
                    Coaching, Mentoring &amp; Counseling — Kementerian Perhubungan
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup modal bantuan"
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="size-4.5" />
              </button>
            </div>

            {/* Tab Bar */}
            <div
              role="tablist"
              aria-label="Navigasi Panduan Bantuan"
              className="px-5 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "alur"}
                onClick={() => setActiveTab("alur")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "alur"
                    ? "bg-[#0a2540] text-white shadow-2xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <BookOpen className="size-3.5" />
                <span>Alur &amp; Timeline</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "panduan"}
                onClick={() => setActiveTab("panduan")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "panduan"
                    ? "bg-[#0a2540] text-white shadow-2xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <FileText className="size-3.5" />
                <span>Panduan</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "video"}
                onClick={() => setActiveTab("video")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "video"
                    ? "bg-[#0a2540] text-white shadow-2xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Video className="size-3.5" />
                <span>Video Tutorial ({VIDEO_TUTORIALS.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "faq"}
                onClick={() => setActiveTab("faq")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "faq"
                    ? "bg-[#0a2540] text-white shadow-2xs"
                    : "bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <HelpCircle className="size-3.5" />
                <span>FAQ ({FAQ_ITEMS.length})</span>
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 sm:p-6 overflow-y-auto flex-1 flex flex-col gap-5">
              {activeTab === "alur" ? (
                <>
                  {/* Timeline Section */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-sm font-bold text-[#0f172a]">
                        6 Tahapan Alur Pelaksanaan Sesi CMC
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-500">
                        Pengajuan → Sertifikat Digital
                      </span>
                    </div>

                    <ol className="relative border-l-2 border-slate-200 ml-3.5 space-y-4">
                      {SYSTEM_TIMELINE.map((item) => (
                        <li key={item.step} className="ml-6">
                          <span className="absolute -left-[13px] flex size-6 items-center justify-center rounded-full bg-[#0a2540] text-white text-[11px] font-bold ring-4 ring-white shadow-2xs">
                            {item.step}
                          </span>
                          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex flex-col gap-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-[#0a2540]">
                                {item.icon}
                                <h4 className="text-[13px] font-bold text-[#0f172a]">
                                  {item.title}
                                </h4>
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${item.badgeClass}`}
                              >
                                {item.statusBadge}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {item.description}
                            </p>
                            <div className="text-[11px] text-slate-500 pt-0.5 flex items-center gap-1.5">
                              <Users className="size-3 text-slate-400 shrink-0" />
                              <span>
                                Pelaku:{" "}
                                <strong className="text-slate-700">
                                  {item.actor}
                                </strong>
                              </span>
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Role Summary Matrix */}
                  <div className="pt-2 border-t border-slate-100">
                    <h3 className="text-sm font-bold text-[#0f172a] mb-3 flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600" />
                      <span>Ringkasan Peran Pengguna</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {ROLE_MATRIX.map((item) => (
                        <div
                          key={item.role}
                          className={`rounded-xl border p-3.5 flex flex-col gap-1 ${item.color}`}
                        >
                          <div className="text-xs font-bold">{item.role}</div>
                          <p className="text-[11.5px] leading-relaxed opacity-90">
                            {item.duties}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : activeTab === "panduan" ? (
                /* Panduan Pengguna Tab */
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-[#0f172a]">
                        Panduan Penggunaan Berdasarkan Peran
                      </h3>
                      <span className="text-[11px] text-slate-500">
                        Pilih peran Anda untuk melihat langkah kerja
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {GUIDE_SECTIONS.map((sec) => {
                        const selected = selectedGuideRole === sec.id;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => setSelectedGuideRole(sec.id)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
                              selected
                                ? "bg-[#0a2540] text-white border-[#0a2540] shadow-2xs"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"
                            }`}
                          >
                            {sec.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${activeGuide.badgeClass}`}>
                    <div className="text-xs font-bold mb-0.5">
                      Panduan {activeGuide.label}
                    </div>
                    <p className="text-xs leading-relaxed opacity-90">
                      {activeGuide.intro}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {activeGuide.steps.map((st) => (
                      <div
                        key={st.title}
                        className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col gap-1 shadow-2xs"
                      >
                        <div className="text-xs sm:text-[13px] font-bold text-[#0a2540]">
                          {st.title}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {st.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : activeTab === "video" ? (
                /* Video Tutorial Tab */
                <div className="flex flex-col gap-4">
                  {/* Featured Video Player */}
                  <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden shadow-sm">
                    <div className="relative aspect-video w-full bg-slate-900">
                      <video
                        key={activeVideo.id}
                        controls
                        preload="metadata"
                        poster={activeVideo.posterUrl}
                        className="w-full h-full object-cover"
                      >
                        <source src={activeVideo.videoUrl} type="video/mp4" />
                        Browser Anda tidak mendukung pemutaran video HTML5.
                      </video>
                    </div>
                    <div className="p-4 bg-white border-t border-slate-200 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[10.5px] font-semibold">
                              <PlayCircle className="size-3" />
                              {activeVideo.audience}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                              <Clock className="size-3" />
                              {activeVideo.duration}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-[#0f172a]">
                            {activeVideo.title}
                          </h3>
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {activeVideo.summary}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {activeVideo.highlights.map((hl) => (
                          <span
                            key={hl}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-700 font-medium"
                          >
                            <CheckCircle2 className="size-3 text-emerald-600 shrink-0" />
                            <span>{hl}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Playlist of Video Tutorials */}
                  <div className="flex flex-col gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Daftar Video Tutorial ({VIDEO_TUTORIALS.length} Materi)
                    </h4>
                    <div className="grid grid-cols-1 gap-2">
                      {VIDEO_TUTORIALS.map((vid) => {
                        const isSelected = vid.id === activeVideo.id;
                        return (
                          <button
                            key={vid.id}
                            type="button"
                            onClick={() => setSelectedVideoId(vid.id)}
                            className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                              isSelected
                                ? "bg-blue-50/70 border-[#0a2540]/40 ring-1 ring-[#0a2540]/15"
                                : "bg-white border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`size-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  isSelected
                                    ? "bg-[#0a2540] text-white"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                <Play className="size-3.5 fill-current" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#0f172a] truncate">
                                  {vid.title}
                                </div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                                  <span>{vid.audience}</span>
                                  <span>•</span>
                                  <span>{vid.duration}</span>
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <span className="px-2 py-0.5 rounded-full bg-[#0a2540] text-white text-[10px] font-semibold shrink-0">
                                Dipilih
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                /* FAQ Tab */
                <div className="flex flex-col gap-3.5">
                  <div className="relative">
                    <Search className="size-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={faqQuery}
                      onChange={(e) => setFaqQuery(e.target.value)}
                      placeholder="Cari pertanyaan (misal: verifikasi, hasil coaching, JP, sertifikat, excel)..."
                      className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0a2540]"
                    />
                    {faqQuery && (
                      <button
                        type="button"
                        onClick={() => setFaqQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                        aria-label="Hapus pencarian FAQ"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {filteredFaq.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                      Tidak ditemukan pertanyaan yang cocok dengan kata kunci &ldquo;{faqQuery}&rdquo;.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {filteredFaq.map((item) => {
                        const expanded = openFaqId === item.id;
                        return (
                          <div
                            key={item.id}
                            className={`rounded-xl border transition-colors overflow-hidden ${
                              expanded
                                ? "border-[#0a2540]/30 bg-blue-50/25"
                                : "border-slate-200 bg-white"
                            }`}
                          >
                            <button
                              type="button"
                              aria-expanded={expanded}
                              onClick={() =>
                                setOpenFaqId(expanded ? null : item.id)
                              }
                              className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/80 transition-colors"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">
                                  {item.category}
                                </span>
                                <span className="text-xs sm:text-[13px] font-semibold text-[#0f172a] leading-snug">
                                  {item.question}
                                </span>
                              </div>
                              <ChevronDown
                                className={`size-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                                  expanded ? "rotate-180 text-[#0a2540]" : ""
                                }`}
                              />
                            </button>
                            {expanded && (
                              <div className="px-4 pb-3.5 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100">
                                {item.answer}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-slate-500">
                Tekan <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-mono text-[10px]">Esc</kbd> untuk menutup panduan
              </span>
              <button
                type="button"
                onClick={onClose}
                className="h-8.5 px-4 rounded-lg bg-[#0a2540] hover:bg-[#13396b] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Mengerti, Tutup
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
