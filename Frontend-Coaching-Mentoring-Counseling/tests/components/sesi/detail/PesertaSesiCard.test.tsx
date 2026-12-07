import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import PesertaSesiCard from "@/components/sesi/detail/PesertaSesiCard";
import type { ApiSession } from "@/lib/api";

describe("PesertaSesiCard Component", () => {
  it("renders 1-on-1 participant information correctly", () => {
    const mockSession: ApiSession = {
      id: "test-session-1",
      client_id: "client-1",
      type: "coaching",
      status: "confirmed",
      title: "Coaching Kepemimpinan",
      session_format: "1-on-1",
      current_jp: 2,
      target_jp: 6,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      client: {
        id: "client-1",
        nip: "199403302025052001",
        email: "desy@kemenhub.go.id",
        full_name: "Desy Manurung, S.Tr.Pel.",
        role: "pegawai",
        jabatan: "Pengelola Kepegawaian",
        unit_kerja: "Biro Kepegawaian dan Organisasi",
      },
    };

    render(<PesertaSesiCard session={mockSession} />);

    expect(screen.getByText("Informasi Peserta Sesi")).toBeDefined();
    expect(screen.getByText("Desy Manurung, S.Tr.Pel.")).toBeDefined();
    expect(screen.getByText(/199403302025052001/)).toBeDefined();
    expect(screen.getByText(/^2\s*JP$/)).toBeDefined();
  });

  it("renders icon-only moderator toggle button on 1-on-1 session", () => {
    const handleSetModerator = vi.fn();
    const mockSession: ApiSession = {
      id: "test-session-1-mod",
      client_id: "client-1",
      type: "coaching",
      status: "confirmed",
      title: "Coaching Kepemimpinan",
      session_format: "1-on-1",
      current_jp: 2,
      target_jp: 6,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      peserta_list: [
        {
          id: "peserta-1",
          session_id: "test-session-1-mod",
          nip: "199403302025052001",
          nama: "Desy Manurung, S.Tr.Pel.",
          role_in_session: "utama",
          is_moderator: false,
        },
      ],
    };

    render(
      <PesertaSesiCard
        session={mockSession}
        canManageModerator={true}
        onSetModerator={handleSetModerator}
      />
    );

    const assignBtn = screen.getByRole("button", {
      name: /Tunjuk sebagai Moderator Sesi Ini/i,
    });
    fireEvent.click(assignBtn);
    expect(handleSetModerator).toHaveBeenCalledWith("peserta-1");
  });

  it("renders 1-on-group participants information correctly", () => {
    const mockGroupSession: ApiSession = {
      id: "test-session-group",
      client_id: "client-1",
      type: "mentoring",
      status: "confirmed",
      title: "Mentoring Bersama",
      session_format: "1-on-group",
      current_jp: 4,
      target_jp: 6,
      notes:
        "Daftar Peserta Kelompok (Total 2 orang):\n1. Ahmad Fauzi (NIP: 198501012010121001)\n2. Siti Rahmawati (NIP: 199002022015032002)",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      client: {
        id: "client-1",
        nip: "198501012010121001",
        email: "ahmad@kemenhub.go.id",
        full_name: "Ahmad Fauzi",
        role: "pegawai",
      },
    };

    render(<PesertaSesiCard session={mockGroupSession} />);

    expect(screen.getByText("Informasi Peserta Sesi")).toBeDefined();
    expect(screen.getByText("Ahmad Fauzi")).toBeDefined();
    expect(screen.getByText("Siti Rahmawati")).toBeDefined();
    expect(screen.getByText(/199002022015032002/)).toBeDefined();
  });

  it("prompts confirmation before switching moderator so only 1 moderator exists per session", () => {
    const handleSetModerator = vi.fn();
    const mockGroupSession: ApiSession = {
      id: "test-session-group-mod",
      client_id: "client-1",
      type: "mentoring",
      status: "confirmed",
      title: "Mentoring Kelompok",
      session_format: "1-on-group",
      current_jp: 0,
      target_jp: 6,
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
      peserta_list: [
        {
          id: "peserta-1",
          session_id: "test-session-group-mod",
          nip: "198501012010121001",
          nama: "Ahmad Fauzi",
          role_in_session: "utama",
          is_moderator: true,
        },
        {
          id: "peserta-2",
          session_id: "test-session-group-mod",
          nip: "199002022015032002",
          nama: "Siti Rahmawati",
          role_in_session: "anggota",
          is_moderator: false,
        },
      ],
    };

    render(
      <PesertaSesiCard
        session={mockGroupSession}
        canManageModerator={true}
        practitionerRole="Mentor"
        onSetModerator={handleSetModerator}
      />
    );

    const switchBtn = screen.getByRole("button", {
      name: /Pindahkan Moderator/i,
    });
    fireEvent.click(switchBtn);

    // Must ask confirmation before replacing existing moderator
    expect(handleSetModerator).not.toHaveBeenCalled();
    expect(screen.getByText(/Pindahkan Moderator Sesi\?/i)).toBeInTheDocument();
    expect(screen.getAllByText(/otomatis dicabut/i).length).toBeGreaterThan(0);

    const confirmBtn = screen.getByRole("button", {
      name: /Ya, Pindahkan Moderator/i,
    });
    fireEvent.click(confirmBtn);
    expect(handleSetModerator).toHaveBeenCalledWith("peserta-2");
  });
});
