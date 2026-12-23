export interface HelpTimelineStage {
  id: string;
  step: number;
  title: string;
  actor: string;
  statusBadge: string;
  badgeTone: "slate" | "amber" | "emerald" | "purple" | "blue" | "solid-emerald";
  description: string;
}

export interface HelpFaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface HelpGuideStep {
  title: string;
  detail: string;
}

export interface HelpGuideSection {
  id: string;
  label: string;
  tone: "blue" | "emerald" | "amber" | "slate";
  intro: string;
  pdfLabel?: string;
  pdfUrl?: string;
  steps: HelpGuideStep[];
}

export interface HelpVideoTutorial {
  id: string;
  title: string;
  duration: string;
  audience: string;
  summary: string;
  videoUrl: string;
  highlights: string[];
}

export interface HelpCenterConfig {
  heroTitle: string;
  heroSubtitle: string;
  timeline: HelpTimelineStage[];
  guides: HelpGuideSection[];
  videos: HelpVideoTutorial[];
  faqs: HelpFaqItem[];
  updatedAt: string;
}

const STORAGE_KEY = "cmc_help_center_config_v1";

export const DEFAULT_HELP_CENTER_CONFIG: HelpCenterConfig = {
  heroTitle: "Pusat Bantuan, Panduan & FAQ",
  heroSubtitle:
    "Pelajari alur lengkap Coaching, Mentoring & Counseling (CMC), panduan peran, video tutorial, serta jawaban atas pertanyaan yang sering diajukan.",
  timeline: [
    {
      id: "stage-1",
      step: 1,
      title: "Pembuatan & Pengajuan Sesi Baru",
      actor: "Peserta / Pejabat Struktural / Coach / Admin",
      statusBadge: "Pengajuan Awal",
      badgeTone: "slate",
      description:
        "Pengguna memilih Data Pegawai, Pendamping (Coach / Mentor / Consultant), Verifikator (Pejabat Struktural/Pimpinan), Jenis Kegiatan, dan Topik Pengembangan. Token pairing dibuat otomatis.",
    },
    {
      id: "stage-2",
      step: 2,
      title: "Verifikasi Kesediaan Coach / Mentor / Consultant",
      actor: "Coach / Mentor / Consultant",
      statusBadge: "Menunggu Verifikasi Pendamping",
      badgeTone: "amber",
      description:
        "Pendamping yang dipilih memverifikasi pengajuan sesi: Terima dengan Catatan agar sesi dimulai, atau Tolak dengan Catatan jika belum dapat dilaksanakan.",
    },
    {
      id: "stage-3",
      step: 3,
      title: "Pelaksanaan & Pencatatan Pertemuan",
      actor: "Peserta, Coach / Mentor / Consultant, Moderator",
      statusBadge: "Berlangsung",
      badgeTone: "emerald",
      description:
        "Peserta, Coach/Mentor/Consultant, maupun Moderator dapat menjadwalkan dan mencatat laporan pertemuan (1 pertemuan = 2 JP, maks. 2 pertemuan/bulan = 4 JP per orang lintas sesi).",
    },
    {
      id: "stage-4",
      step: 4,
      title: "Penutupan Sesi & Pengisian Hasil Sesi",
      actor: "Coach / Mentor / Consultant / Moderator / Peserta",
      statusBadge: "Penyelesaian Sesi",
      badgeTone: "purple",
      description:
        "Saat menandai sesi selesai atau menjadwalkan penyelesaian, Hasil Sesi (ringkasan capaian, rencana tindak lanjut, dan dampak kinerja) dapat langsung dilengkapi dalam 1 langkah untuk diteruskan ke Verifikator.",
    },
    {
      id: "stage-5",
      step: 5,
      title: "Pemeriksaan & Persetujuan Verifikator",
      actor: "Verifikator (Pejabat Struktural / Atasan Langsung)",
      statusBadge: "Menunggu Verifikasi Verifikator",
      badgeTone: "blue",
      description:
        "Verifikator meninjau riwayat pertemuan dan Hasil Sesi, lalu memilih Setujui & Terbitkan Sertifikat atau Kembalikan untuk Perbaikan.",
    },
    {
      id: "stage-6",
      step: 6,
      title: "Selesai & Penerbitan Sertifikat Digital",
      actor: "Sistem Otomatis",
      statusBadge: "Selesai",
      badgeTone: "solid-emerald",
      description:
        "Sertifikat resmi unik per peserta (dilengkapi QR Code & Barcode tracking keaslian) otomatis diterbitkan dan JP terakumulasi ke capaian tahunan.",
    },
  ],
  guides: [
    {
      id: "peserta",
      label: "Peserta (Pegawai)",
      tone: "blue",
      intro:
        "Panduan langkah demi langkah bagi Pegawai ASN untuk mengajukan sesi, mengikuti pertemuan, melengkapi hasil sesi, hingga mengunduh sertifikat.",
      steps: [
        {
          title: "1. Ajukan Sesi Baru",
          detail:
            "Buka menu Sesi → Catat Sesi Baru. Pilih Data Pegawai, Pendamping (Coach/Mentor/Consultant), dan Verifikator (Pejabat Struktural), lalu pilih Jenis Kegiatan dan Topik Pengembangan.",
        },
        {
          title: "2. Pantau Verifikasi Pendamping",
          detail:
            "Sesi baru berstatus Menunggu Verifikasi Pendamping. Pantau notifikasi real-time pada ikon lonceng di navbar untuk mengetahui apakah sesi diterima atau ditolak.",
        },
        {
          title: "3. Jadwalkan & Catat Pertemuan",
          detail:
            "Setelah sesi Berlangsung, jadwalkan pertemuan (Luring/Daring/Hybrid) pada tab Pertemuan dan lengkapi laporan pertemuan (+2 JP).",
        },
        {
          title: "4. Unduh Sertifikat Resmi",
          detail:
            "Setelah Verifikator menyetujui sesi, unduh sertifikat digital lengkap dengan QR Code & Barcode di menu Sertifikat.",
        },
      ],
    },
    {
      id: "coach",
      label: "Coach / Mentor / Consultant",
      tone: "emerald",
      intro:
        "Panduan bagi praktisi pendamping dalam memverifikasi kesediaan, mendampingi pertemuan, melengkapi laporan peserta, dan menutup sesi.",
      steps: [
        {
          title: "1. Konfirmasi Kesediaan Sesi",
          detail:
            "Terima atau tolak pengajuan sesi baru dengan catatan pada Dashboard atau Detail Sesi.",
        },
        {
          title: "2. Catat Laporan Pertemuan Peserta",
          detail:
            "Tambahkan jadwal pertemuan dan lengkapi laporan pertemuan untuk peserta sesi (termasuk memilih peserta pada sesi grup).",
        },
        {
          title: "3. Selesaikan Sesi & Lengkapi Hasil",
          detail:
            "Klik Selesaikan Sesi, lengkapi Ringkasan Hasil & Rencana Tindak Lanjut dalam 1 langkah agar langsung diteruskan ke Verifikator.",
        },
      ],
    },
    {
      id: "verifikator",
      label: "Verifikator (Pejabat Struktural)",
      tone: "amber",
      intro:
        "Panduan bagi Pejabat Struktural / Atasan Langsung untuk meninjau dan menyetujui penerbitan sertifikat CMC.",
      steps: [
        {
          title: "1. Tinjau Sesi Menunggu Verifikasi",
          detail:
            "Buka tab Menunggu Verifikator di Dashboard untuk melihat sesi bawahan yang telah selesai dilaksanakan.",
        },
        {
          title: "2. Periksa Catatan & Hasil Sesi",
          detail:
            "Review riwayat pertemuan dan Hasil Sesi yang telah dilengkapi pada halaman Detail Sesi.",
        },
        {
          title: "3. Setujui atau Kembalikan untuk Revisi",
          detail:
            "Pilih Setujui & Terbitkan Sertifikat jika sudah sesuai, atau Kembalikan untuk Perbaikan beserta catatan revisi.",
        },
      ],
    },
    {
      id: "admin",
      label: "Admin & Super Admin",
      tone: "slate",
      intro:
        "Panduan pengelolaan Master Data Pegawai, Master Instansi, penetapan praktisi, dan konfigurasi Pusat Bantuan.",
      steps: [
        {
          title: "1. Sinkronisasi Data SIK",
          detail:
            "Buka menu Master → Master Pegawai atau Master Instansi untuk menyinkronkan data ASN dan struktur organisasi dari SIK Dephub.",
        },
        {
          title: "2. Penetapan Coach / Mentor / Consultant",
          detail:
            "Tetapkan praktisi satuan atau impor massal via Excel (.xlsx) di halaman Master Pegawai.",
        },
        {
          title: "3. Kelola Pusat Bantuan",
          detail:
            "Gunakan menu Master → Master Pusat Bantuan untuk memperbarui Alur Sistem, Panduan, Video Tutorial, dan FAQ.",
        },
      ],
    },
  ],
  videos: [
    {
      id: "vid-pengajuan",
      title: "Cara Mengajukan & Memulai Sesi CMC",
      duration: "03:45",
      audience: "Peserta & Coach",
      summary:
        "Panduan cepat membuat sesi baru, memilih pendamping dan verifikator, hingga konfirmasi kesediaan.",
      videoUrl: "",
      highlights: [
        "Memilih jenis kegiatan (Coaching / Mentoring / Counseling)",
        "Pemilihan Pendamping & Verifikator otomatis dari SIK",
        "Konfirmasi kesediaan pendamping secara real-time",
      ],
    },
    {
      id: "vid-pertemuan",
      title: "Pencatatan Pertemuan & Pengisian Hasil Sesi",
      duration: "04:20",
      audience: "Peserta, Moderator & Coach",
      summary:
        "Langkah menjadwalkan pertemuan, mengisi laporan +2 JP, hingga menyelesaikan sesi dan mengajukan ke Verifikator.",
      videoUrl: "",
      highlights: [
        "Tambah jadwal pertemuan (Luring/Daring/Hybrid)",
        "Coach & Moderator membantu melengkapi laporan peserta",
        "Penyelesaian sesi 1 langkah sekaligus pengisian Hasil Sesi",
      ],
    },
    {
      id: "vid-verifikasi",
      title: "Verifikasi Pejabat & Penerbitan Sertifikat Digital",
      duration: "02:50",
      audience: "Verifikator & Admin",
      summary:
        "Cara memeriksa laporan sesi, memberikan persetujuan atau revisi, serta mengunduh & memverifikasi sertifikat.",
      videoUrl: "",
      highlights: [
        "Meninjau catatan pertemuan & hasil sesi",
        "Persetujuan penerbitan sertifikat otomatis",
        "Verifikasi keaslian QR Code & Barcode 128",
      ],
    },
  ],
  faqs: [
    {
      id: "diff-cmc",
      category: "Umum",
      question:
        "Apa perbedaan Coaching, Mentoring, dan Counseling di sistem ini?",
      answer:
        "Coaching berfokus pada pembimbingan oleh Coach untuk menggali potensi dan solusi peningkatan kinerja. Mentoring adalah transfer pengetahuan dan pengalaman dari Mentor yang lebih senior. Counseling adalah konsultasi pendampingan bersama Consultant untuk penyelesaian permasalahan kerja atau pengembangan karier.",
    },
    {
      id: "who-adds-and-fills-meeting",
      category: "Pertemuan",
      question:
        "Siapa yang dapat membuat jadwal dan mengisi laporan pertemuan?",
      answer:
        "Penambahan jadwal dan pengisian laporan pertemuan (+2 JP) dapat dilakukan oleh Peserta terdaftar, Coach / Mentor / Consultant sesi, Moderator (termasuk membantu peserta sesi lainnya), serta Admin.",
    },
    {
      id: "hasil-coaching",
      category: "Hasil & Verifikasi",
      question: "Bagaimana alur penyelesaian sesi dan pengisian Hasil Sesi?",
      answer:
        "Saat Coach / Mentor / Consultant atau Moderator memilih Selesaikan Sesi (atau Jadwalkan Penyelesaian), form Hasil Sesi langsung tersedia dalam 1 langkah. Setelah disimpan, sesi otomatis diteruskan ke Verifikator untuk persetujuan dan penerbitan sertifikat.",
    },
    {
      id: "jp-calculation",
      category: "Capaian JP",
      question:
        "Bagaimana perhitungan Jam Pelajaran (JP) dan batas pertemuan per bulan?",
      answer:
        "Setiap 1 kali pertemuan yang tercatat bernilai 2 JP, dengan batas maksimal 2 kali pertemuan per bulan per sesi dan maksimal 4 JP per orang per bulan lintas seluruh sesi yang disetujui Verifikator untuk penerbitan sertifikat.",
    },
    {
      id: "certificate-verify",
      category: "Sertifikat",
      question:
        "Bagaimana cara mengunduh dan memverifikasi keaslian sertifikat?",
      answer:
        "Setelah Verifikator menyetujui sesi, sertifikat otomatis tersedia di menu Sertifikat maupun di halaman Detail Sesi. Setiap peserta mendapatkan nomor sertifikat unik dilengkapi QR Code dan Barcode 128 yang dapat dipindai secara publik.",
    },
  ],
  updatedAt: new Date().toISOString(),
};

export function loadHelpCenterConfig(): HelpCenterConfig {
  if (typeof window === "undefined") return DEFAULT_HELP_CENTER_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_HELP_CENTER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<HelpCenterConfig>;
    return {
      heroTitle: parsed.heroTitle || DEFAULT_HELP_CENTER_CONFIG.heroTitle,
      heroSubtitle:
        parsed.heroSubtitle || DEFAULT_HELP_CENTER_CONFIG.heroSubtitle,
      timeline:
        Array.isArray(parsed.timeline) && parsed.timeline.length > 0
          ? parsed.timeline
          : DEFAULT_HELP_CENTER_CONFIG.timeline,
      guides:
        Array.isArray(parsed.guides) && parsed.guides.length > 0
          ? parsed.guides
          : DEFAULT_HELP_CENTER_CONFIG.guides,
      videos:
        Array.isArray(parsed.videos) && parsed.videos.length > 0
          ? parsed.videos
          : DEFAULT_HELP_CENTER_CONFIG.videos,
      faqs:
        Array.isArray(parsed.faqs) && parsed.faqs.length > 0
          ? parsed.faqs
          : DEFAULT_HELP_CENTER_CONFIG.faqs,
      updatedAt: parsed.updatedAt || DEFAULT_HELP_CENTER_CONFIG.updatedAt,
    };
  } catch {
    return DEFAULT_HELP_CENTER_CONFIG;
  }
}

export function saveHelpCenterConfig(config: HelpCenterConfig): void {
  if (typeof window === "undefined") return;
  const payload: HelpCenterConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  window.dispatchEvent(
    new CustomEvent("cmc_help_center_updated", { detail: payload }),
  );
}

export function resetHelpCenterConfig(): HelpCenterConfig {
  if (typeof window !== "undefined") {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(
      new CustomEvent("cmc_help_center_updated", {
        detail: DEFAULT_HELP_CENTER_CONFIG,
      }),
    );
  }
  return DEFAULT_HELP_CENTER_CONFIG;
}
