import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import SessionActivityLogSection from "@/components/sesi/detail/SessionActivityLogSection";
import type { ApiSession, ApiSessionActivityLog } from "@/lib/api";

const sampleSession: ApiSession = {
  id: "session-1",
  token: "CMC-2026-001",
  client_id: "client-1",
  type: "coaching",
  status: "completed",
  title: "Coaching Kepemimpinan",
  session_format: "1-on-group",
  current_jp: 4,
  target_jp: 6,
  atasan_nama: "Dr. Verifikator Utama",
  atasan_nip: "197501011999031001",
  created_at: "2026-11-01T08:00:00Z",
  updated_at: "2026-11-10T10:00:00Z",
  client: {
    id: "client-1",
    nip: "199001012015031001",
    email: "peserta@kemenhub.go.id",
    full_name: "Andi Pratama",
    role: "pegawai",
  },
  practitioner: {
    id: "coach-1",
    nip: "198001012005011001",
    email: "coach@kemenhub.go.id",
    full_name: "Coach Budi Santoso",
    role: "coach",
  },
  pertemuan_list: [
    {
      id: "pertemuan-1",
      session_id: "session-1",
      meeting_number: 1,
      title: "Pertemuan Pembukaan",
      meeting_type: "Daring",
      status: "completed",
      created_at: "2026-11-02T09:00:00Z",
      catatan_list: [
        {
          id: "catatan-1",
          session_pertemuan_id: "pertemuan-1",
          session_id: "session-1",
          nip: "199001012015031001",
          nama: "Andi Pratama",
          pembahasan: "Diskusi rencana kerja",
          jp_collected: 2,
          status: "completed",
          created_at: "2026-11-02T11:00:00Z",
        },
      ],
    },
  ],
};

const sampleActivities: ApiSessionActivityLog[] = [
  {
    id: "log-1",
    session_id: "session-1",
    category: "pembuatan_sesi",
    action: "session_created",
    title: "Sesi Coaching Dibuat",
    description: 'Sesi "Coaching Kepemimpinan" dibuat dan langsung memasuki tahap pelaksanaan.',
    actor_name: "Andi Pratama",
    actor_nip: "199001012015031001",
    actor_role: "Peserta",
    target_label: "Coaching Kepemimpinan",
    created_at: "2026-11-01T08:00:00Z",
  },
  {
    id: "log-2",
    session_id: "session-1",
    category: "pertemuan",
    action: "meeting_created",
    title: "Pertemuan #1 Ditambahkan",
    description: 'Pertemuan #1 "Pertemuan Pembukaan" dijadwalkan secara Daring.',
    actor_name: "Coach Budi Santoso",
    actor_nip: "198001012005011001",
    actor_role: "Coach",
    target_label: "Pertemuan #1",
    metadata: JSON.stringify({
      meeting_number: 1,
      meeting_type: "Daring",
      jp_collected: 2,
    }),
    created_at: "2026-11-02T09:00:00Z",
  },
  {
    id: "log-3",
    session_id: "session-1",
    category: "verifikasi",
    action: "session_approved_early",
    title: "Sesi Disetujui Lebih Awal oleh Verifikator",
    description: "Verifikator menyetujui sesi lebih awal dan sertifikat diterbitkan.",
    actor_name: "Dr. Verifikator Utama",
    actor_nip: "197501011999031001",
    actor_role: "Verifikator (Atasan Langsung)",
    metadata: JSON.stringify({
      status_from: "confirmed",
      status_to: "completed",
    }),
    created_at: "2026-11-10T10:00:00Z",
  },
];

describe("SessionActivityLogSection", () => {
  it("renders activity logs, metadata chips, and supports category & search filtering", () => {
    render(
      <SessionActivityLogSection
        session={sampleSession}
        activities={sampleActivities}
      />,
    );

    expect(screen.getByText("Log Aktivitas & Tracking Sesi")).toBeDefined();
    expect(screen.getByText("3 aktivitas")).toBeDefined();
    expect(screen.getByText("Sesi Coaching Dibuat")).toBeDefined();
    expect(screen.getByText("Pertemuan #1 Ditambahkan")).toBeDefined();
    expect(screen.getByText("Sesi Disetujui Lebih Awal oleh Verifikator")).toBeDefined();
    expect(screen.getByText(/confirmed → completed/)).toBeDefined();

    // Filter by Verifikasi category
    const verifikasiTab = screen.getByRole("button", { name: /Verifikasi/i });
    fireEvent.click(verifikasiTab);

    expect(screen.getByText("Sesi Disetujui Lebih Awal oleh Verifikator")).toBeDefined();
    expect(screen.queryByText("Sesi Coaching Dibuat")).toBeNull();

    // Reset to Semua and test search query
    const semuaTab = screen.getByRole("button", { name: /Semua/i });
    fireEvent.click(semuaTab);

    const searchInput = screen.getByPlaceholderText(/Cari aktivitas/i);
    fireEvent.change(searchInput, { target: { value: "Coach Budi" } });

    expect(screen.getByText("Pertemuan #1 Ditambahkan")).toBeDefined();
    expect(screen.queryByText("Sesi Coaching Dibuat")).toBeNull();
    expect(screen.queryByText("Sesi Disetujui Lebih Awal oleh Verifikator")).toBeNull();
  });

  it("reconstructs fallback activity logs for legacy sessions without persisted logs", () => {
    render(
      <SessionActivityLogSection
        session={sampleSession}
        activities={[]}
      />,
    );

    expect(screen.getByText("4 aktivitas")).toBeDefined();
    expect(screen.getByText("Sesi Dibuat (Rekonstruksi Data)")).toBeDefined();
    expect(screen.getByText("Pertemuan #1 Dibuat")).toBeDefined();
    expect(screen.getByText("Laporan Pertemuan #1 Diisi")).toBeDefined();
    expect(screen.getByText("Sesi Disetujui Verifikator & Sertifikat Diterbitkan")).toBeDefined();
  });

  it("renders practitioner accept and decline verification logs with distinct badges and decision metadata", () => {
    const decisionLogs: ApiSessionActivityLog[] = [
      {
        id: "log-accept",
        session_id: "session-1",
        category: "verifikasi",
        action: "session_accepted_by_practitioner",
        title: "Sesi Diterima Coach & Mulai Berlangsung",
        description: 'Coach (Coach Budi Santoso) menerima pengajuan sesi dengan catatan: "Siap mulai minggu depan".',
        actor_name: "Coach Budi Santoso",
        actor_nip: "198001012005011001",
        actor_role: "Coach",
        metadata: JSON.stringify({
          status_from: "awaiting_practitioner",
          status_to: "confirmed",
          decision: "accepted",
          practitioner_note: "Siap mulai minggu depan",
        }),
        created_at: "2026-11-01T09:00:00Z",
      },
      {
        id: "log-decline",
        session_id: "session-1",
        category: "verifikasi",
        action: "session_declined_by_practitioner",
        title: "Pengajuan Sesi Ditolak oleh Coach",
        description: 'Coach (Coach Budi Santoso) menolak pengajuan sesi dengan catatan: "Jadwal sedang penuh".',
        actor_name: "Coach Budi Santoso",
        actor_nip: "198001012005011001",
        actor_role: "Coach",
        metadata: JSON.stringify({
          status_from: "awaiting_practitioner",
          status_to: "declined",
          decision: "declined",
          practitioner_note: "Jadwal sedang penuh",
        }),
        created_at: "2026-11-01T10:00:00Z",
      },
    ];

    render(
      <SessionActivityLogSection
        session={sampleSession}
        activities={decisionLogs}
      />,
    );

    expect(screen.getByText("Verifikasi • Diterima")).toBeDefined();
    expect(screen.getByText("Verifikasi • Ditolak")).toBeDefined();
    expect(screen.getByText("Diterima")).toBeDefined();
    expect(screen.getByText("Ditolak")).toBeDefined();
    expect(screen.getByText("Siap mulai minggu depan")).toBeDefined();
    expect(screen.getByText("Jadwal sedang penuh")).toBeDefined();
  });

  it("reconstructs declined practitioner verification entry in fallback mode", () => {
    const declinedSession: ApiSession = {
      ...sampleSession,
      status: "declined",
      practitioner_decision: "declined",
      practitioner_note: "Kuota bimbingan bulan ini sudah terpenuhi",
      practitioner_decided_by: "Coach Budi Santoso",
      practitioner_decided_at: "2026-11-01T11:00:00Z",
      pertemuan_list: [],
    };

    render(
      <SessionActivityLogSection session={declinedSession} activities={[]} />,
    );

    expect(screen.getByText("Pengajuan Sesi Ditolak oleh Coach")).toBeDefined();
    expect(screen.getByText("Verifikasi • Ditolak")).toBeDefined();
    expect(
      screen.getAllByText(/Kuota bimbingan bulan ini sudah terpenuhi/).length,
    ).toBeGreaterThanOrEqual(1);
  });
});
