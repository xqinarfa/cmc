# Alur Sesi Coaching, Mentoring, & Counseling (CMC) Hingga Penerbitan Sertifikat

Dokumen ini menjelaskan siklus hidup lengkap sesi **Coaching, Mentoring, dan Counseling (CMC)** Kementerian Perhubungan, mulai dari pembuatan sesi, konfirmasi praktisi, pelaksanaan pertemuan & dokumentasi, pengisian hasil peserta, persetujuan verifikator, hingga penerbitan dan verifikasi sertifikat unik per peserta.

---

## 1. Diagram Alur Sesi (Flowchart)

```mermaid
flowchart TD
    Start(["Mulai: Pembuatan Sesi CMC"]) --> Create["1. Buat Sesi Baru\nPilih Jenis (Coaching / Mentoring / Counseling),\nPraktisi, Peserta, Verifikator & Jadwal"]

    Create --> CheckCreator{"Dibuat langsung\noleh Praktisi?"}
    CheckCreator -- "Ya" --> Confirmed
    CheckCreator -- "Tidak" --> AwaitingPrac["Status: awaiting_practitioner\nMenunggu Konfirmasi Kesediaan\nCoach / Mentor / Konselor"]

    AwaitingPrac --> PracDecision{"Keputusan Praktisi"}
    PracDecision -- "Tolak + Catatan" --> Declined["Status: declined\nSesi Ditolak Praktisi"]
    Declined --> ResubmitOrCancel{"Tindak Lanjut\nPembuat Sesi"}
    ResubmitOrCancel -- "Ubah Praktisi / Jadwal" --> AwaitingPrac
    ResubmitOrCancel -- "Batalkan" --> Cancelled(["Status: cancelled\nSesi Dibatalkan"])

    PracDecision -- "Terima" --> Confirmed["Status: confirmed\nSesi Aktif & Berlangsung"]

    subgraph Execution ["2. Pelaksanaan Sesi & Dokumentasi"]
        Confirmed --> Meetings["Jadwalkan & Laksanakan Pertemuan\n(Tambah / Kelola Pertemuan)"]
        Meetings --> Discussion["Live Chat / Diskusi Sesi\n& Lampiran Dokumen / Media"]
        Discussion --> Notes["Input Catatan Pertemuan\n(Topik, Tindak Lanjut, Bukti Foto)"]
        Notes --> MoreMeetings{"Masih ada\npertemuan lagi?"}
        MoreMeetings -- "Ya" --> Meetings
        MoreMeetings -- "Tidak (Sesi Selesai Dilaksanakan)" --> FinishExec["Selesaikan Pelaksanaan Sesi"]
    end

    FinishExec --> AwaitingResult["Status: awaiting_participant_result\nMenunggu Peserta Mengisi\nHasil Coaching / Tindak Lanjut / Dampak Kinerja"]

    AwaitingResult --> SubmitResult["3. Peserta Submit Hasil Coaching\n(Untuk Setiap Peserta Sesi)"]
    SubmitResult --> PendingVerif["Status: pending\nMenunggu Persetujuan Akhir\nVerifikator (Pejabat Struktural)"]

    PendingVerif --> VerifDecision{"Keputusan Verifikator"}
    VerifDecision -- "Kembalikan / Revisi" --> Rejected["Status: rejected\nDikembalikan untuk Perbaikan"]
    Rejected --> Revise["Perbaiki Catatan / Hasil Sesi\n& Ajukan Ulang"]
    Revise --> PendingVerif

    VerifDecision -- "Setujui" --> Completed["Status: completed\nSesi Selesai & Terverifikasi"]

    subgraph Certificate ["4. Penerbitan & Verifikasi Sertifikat"]
        Completed --> GenCert["Sistem Otomatis Terbitkan\nSertifikat Unik per Peserta\n(Nomor, Kredit JP & Kode QR Unik)"]
        GenCert --> Notify["Notifikasi Real-Time ke Peserta\n& Praktisi"]
        Notify --> Download["Peserta Lihat / Unduh Sertifikat\ndi Halaman Sertifikat"]
        Download --> VerifyQR(["Scan QR / Verifikasi Keaslian\nvia /verify/:code"])
    end
```

---

## 2. Diagram Interaksi Antar Aktor (Sequence Diagram)

```mermaid
sequenceDiagram
    actor Pembuat as Pembuat Sesi / Peserta
    actor Praktisi as Coach / Mentor / Konselor
    participant Sistem as Sistem CMC
    actor Verifikator as Verifikator (Pejabat Struktural)

    Pembuat->>Sistem: Buat Sesi (Jenis, Praktisi, Peserta, Verifikator, Jadwal)
    alt Dibuat Langsung oleh Coach / Mentor / Consultant yang Bertugas
        Sistem->>Sistem: Otomatis Terkonfirmasi (status: confirmed)
        Sistem-->>Pembuat: Sesi Langsung Berlangsung Tanpa Approval Praktisi
    else Dibuat oleh Peserta / Pihak Lain
        Sistem-->>Praktisi: Notifikasi Permintaan Sesi (awaiting_practitioner)
        alt Praktisi Menolak
            Praktisi->>Sistem: Tolak Sesi + Catatan Penolakan (declined)
            Sistem-->>Pembuat: Notifikasi Penolakan (Ubah Praktisi / Batalkan)
        else Praktisi Menerima
            Praktisi->>Sistem: Terima Sesi (confirmed)
            Sistem-->>Pembuat: Notifikasi Sesi Diterima & Aktif
        end
    end

    rect rgb(248, 250, 252)
        Note over Pembuat,Verifikator: Sesi Berlangsung (status: confirmed)
        loop Pelaksanaan Pertemuan
            Praktisi->>Sistem: Tambah / Kelola Jadwal Pertemuan
            Pembuat->>Sistem: Diskusi Live Chat & Input Catatan / Bukti Dokumentasi
            Praktisi->>Sistem: Verifikasi Catatan Pertemuan
        end

        Praktisi->>Sistem: Tandai Pelaksanaan Sesi Selesai (awaiting_participant_result)
        Sistem-->>Pembuat: Notifikasi Isi Hasil Coaching

        Pembuat->>Sistem: Submit Hasil Coaching, Tindak Lanjut & Dampak Kinerja
        Sistem->>Verifikator: Ajukan Persetujuan Akhir (pending)

        alt Verifikator Meminta Revisi
            Verifikator->>Sistem: Kembalikan Sesi + Catatan (rejected)
            Sistem-->>Pembuat: Notifikasi Perbaikan & Pengajuan Ulang
        else Verifikator Menyetujui
            Verifikator->>Sistem: Setujui Sesi (completed)
            Sistem->>Sistem: Terbitkan Sertifikat Unik per Peserta (Nomor, JP & QR)
            Sistem-->>Pembuat: Notifikasi Sertifikat Tersedia di /sertifikat
            Sistem-->>Praktisi: Notifikasi Sesi Selesai & Terverifikasi
        end
    end
```

---

## 3. Referensi Status Sesi

| Status | Keterangan | Aktor Penanggung Jawab |
| --- | --- | --- |
| `awaiting_practitioner` | Menunggu verifikasi kesediaan Coach / Mentor / Konselor. | Praktisi |
| `declined` | Ditolak oleh Praktisi disertai catatan penolakan. | Pembuat Sesi (ubah praktisi / batalkan) |
| `confirmed` | Diterima oleh Praktisi; sesi aktif dan sedang berlangsung. | Praktisi & Peserta |
| `awaiting_participant_result` | Pelaksanaan pertemuan selesai; menunggu peserta mengisi hasil coaching, tindak lanjut, dan dampak kinerja. | Peserta |
| `pending` | Hasil sesi telah diajukan dan menunggu persetujuan akhir Verifikator. | Verifikator (Pejabat Struktural) |
| `rejected` | Dikembalikan oleh Verifikator untuk perbaikan/revisi sebelum diajukan ulang. | Peserta / Praktisi |
| `completed` | Disetujui Verifikator; sesi selesai dan sertifikat unik per peserta otomatis diterbitkan. | Sistem (otomatis) |
| `cancelled` | Sesi dibatalkan sebelum selesai. | Pembuat Sesi / Admin |

---

## 4. Penerbitan & Verifikasi Sertifikat

1. Saat Verifikator menyetujui sesi (`completed`), sistem secara otomatis menghasilkan **sertifikat unik untuk setiap peserta** yang terdaftar dalam sesi tersebut.
2. Setiap sertifikat memuat identitas peserta, detail sesi, kredit **Jam Pelajaran (JP)** (mendukung target pengembangan kompetensi **20 JP/tahun**), nomor sertifikat, dan **kode QR verifikasi unik**.
3. Peserta dapat melihat dan mengunduh sertifikat melalui halaman `/sertifikat`.
4. Keaslian sertifikat dapat diperiksa secara publik dengan memindai QR atau mengakses halaman `/verify/:code`.
