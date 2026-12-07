import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Step2Pendamping from "@/components/sesi/baru/Step2Pendamping";

vi.mock("@/lib/api/organization", () => ({
  fetchUnitKerjaList: vi.fn().mockResolvedValue([]),
  fetchPegawaiByUnitKerja: vi.fn().mockResolvedValue([]),
}));

vi.mock("@/lib/api/sik", () => ({
  searchSikPegawai: vi.fn().mockResolvedValue([]),
  fetchSikPegawai: vi.fn().mockResolvedValue(null),
}));

describe("Step2Pendamping - Hak Akses Penugasan Peserta Lain", () => {
  const baseProps = {
    selectedCoach: "",
    onSelectCoach: vi.fn(),
    onOpenCoachModal: vi.fn(),
    atasanLangsung: "Dr. Atasan",
    jabatanAtasan: "Kepala Bagian",
    embedded: true,
  };

  it("menyembunyikan tombol Tugaskan Pegawai Lain untuk pegawai pelaksana biasa", () => {
    render(
      <Step2Pendamping
        {...baseProps}
        tipeSesi="1-on-1"
        userData={{
          full_name: "Pegawai Biasa",
          nip: "199501012020011001",
          role: "pegawai",
          jenis_jabatan: "Pelaksana",
          eselon: "-",
          is_coach: false,
          is_mentor: false,
          is_consultant: false,
        }}
      />,
    );

    expect(
      screen.queryByRole("button", { name: /Tugaskan Pegawai Lain/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Peserta: Diri Sendiri/i)).toBeInTheDocument();
  });

  it("menampilkan tombol Tugaskan Pegawai Lain untuk Pejabat Struktural, Admin, dan Coach/Mentor/Consultant", () => {
    const { rerender } = render(
      <Step2Pendamping
        {...baseProps}
        tipeSesi="1-on-1"
        userData={{
          full_name: "Pejabat Struktural",
          nip: "197501011999031001",
          role: "pegawai",
          jenis_jabatan: "Struktural",
          eselon: "III.a",
        }}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Tugaskan Pegawai Lain/i }),
    ).toBeInTheDocument();

    rerender(
      <Step2Pendamping
        {...baseProps}
        tipeSesi="1-on-1"
        userData={{
          full_name: "Admin Unit",
          nip: "198501012010011001",
          role: "admin",
        }}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Tugaskan Pegawai Lain/i }),
    ).toBeInTheDocument();

    rerender(
      <Step2Pendamping
        {...baseProps}
        tipeSesi="1-on-1"
        userData={{
          full_name: "Coach Resmi",
          nip: "198201012008011002",
          role: "pegawai",
          jenis_jabatan: "Fungsional",
          is_coach: true,
        }}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Tugaskan Pegawai Lain/i }),
    ).toBeInTheDocument();
  });
});
