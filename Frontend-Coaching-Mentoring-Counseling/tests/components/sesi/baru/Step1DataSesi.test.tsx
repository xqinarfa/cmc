import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Step1DataSesi from "@/components/sesi/baru/Step1DataSesi";

describe("Step1DataSesi Component", () => {
  it("renders form elements and triggers callback on change", () => {
    const handleJenisChange = vi.fn();
    const handleTipeChange = vi.fn();
    const handleTopikChange = vi.fn();
    const handleTujuanChange = vi.fn();

    render(
      <Step1DataSesi
        jenisKegiatan="coaching"
        onJenisKegiatanChange={handleJenisChange}
        tipeSesi="1-on-1"
        onTipeSesiChange={handleTipeChange}
        topik="Peningkatan Kinerja"
        onTopikChange={handleTopikChange}
        tujuan="Mencapai target output triwulan"
        onTujuanChange={handleTujuanChange}
      />
    );

    expect(screen.getByText("Jenis Kegiatan")).toBeInTheDocument();
    expect(screen.getByText("Coaching")).toBeInTheDocument();
    expect(screen.getByText("Mentoring")).toBeInTheDocument();
    expect(screen.getByText("Counseling")).toBeInTheDocument();

    const mentoringOption = screen.getByText("Mentoring");
    fireEvent.click(mentoringOption);
    expect(handleJenisChange).toHaveBeenCalledWith("mentoring");

    const counselingOption = screen.getByText("Counseling");
    fireEvent.click(counselingOption);
    expect(handleJenisChange).toHaveBeenCalledWith("counseling");

    const topikInput = screen.getByDisplayValue("Peningkatan Kinerja");
    fireEvent.change(topikInput, { target: { value: "Topik Diubah" } });
    expect(handleTopikChange).toHaveBeenCalledWith("Topik Diubah");

    const tujuanInput = screen.getByDisplayValue("Mencapai target output triwulan");
    fireEvent.change(tujuanInput, { target: { value: "Tujuan Diubah" } });
    expect(handleTujuanChange).toHaveBeenCalledWith("Tujuan Diubah");
  });

  it("hides Tipe Sesi and forces 1-on-1 for regular non-structural pegawai", () => {
    const handleTipeChange = vi.fn();

    render(
      <Step1DataSesi
        jenisKegiatan="coaching"
        onJenisKegiatanChange={vi.fn()}
        tipeSesi="1-on-group"
        onTipeSesiChange={handleTipeChange}
        topik="Topik"
        onTopikChange={vi.fn()}
        tujuan="Tujuan"
        onTujuanChange={vi.fn()}
        userData={{
          full_name: "Pegawai Pelaksana",
          nip: "199501012020011001",
          role: "pegawai",
          jenis_jabatan: "Pelaksana",
          eselon: "-",
          is_coach: false,
          is_mentor: false,
          is_consultant: false,
        }}
      />
    );

    expect(screen.queryByText("Tipe Sesi")).not.toBeInTheDocument();
    expect(screen.queryByText("1-on-Group")).not.toBeInTheDocument();
    expect(handleTipeChange).toHaveBeenCalledWith("1-on-1");
  });

  it("shows Tipe Sesi selector for Pejabat Struktural, Admin, and Coach / Mentor / Consultant", () => {
    const { rerender } = render(
      <Step1DataSesi
        jenisKegiatan="coaching"
        onJenisKegiatanChange={vi.fn()}
        tipeSesi="1-on-1"
        onTipeSesiChange={vi.fn()}
        topik="Topik"
        onTopikChange={vi.fn()}
        tujuan="Tujuan"
        onTujuanChange={vi.fn()}
        userData={{
          full_name: "Pejabat Struktural",
          role: "pegawai",
          jenis_jabatan: "Struktural",
          eselon: "III.a",
        }}
      />
    );
    expect(screen.getByText("Tipe Sesi")).toBeInTheDocument();
    expect(screen.getByText("1-on-Group")).toBeInTheDocument();

    rerender(
      <Step1DataSesi
        jenisKegiatan="coaching"
        onJenisKegiatanChange={vi.fn()}
        tipeSesi="1-on-1"
        onTipeSesiChange={vi.fn()}
        topik="Topik"
        onTopikChange={vi.fn()}
        tujuan="Tujuan"
        onTujuanChange={vi.fn()}
        userData={{
          full_name: "Coach Resmi",
          role: "pegawai",
          jenis_jabatan: "Fungsional",
          is_coach: true,
        }}
      />
    );
    expect(screen.getByText("Tipe Sesi")).toBeInTheDocument();
  });
});

