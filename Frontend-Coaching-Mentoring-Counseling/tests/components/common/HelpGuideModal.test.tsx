import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { HelpGuideModal } from "@/components/common/HelpGuideModal";

describe("HelpGuideModal", () => {
  it("renders system timeline, role guides, video tutorials, and searchable FAQ tabs", () => {
    const onClose = vi.fn();
    render(<HelpGuideModal isOpen={true} onClose={onClose} />);

    // Default tab: Alur Sistem & Timeline
    expect(
      screen.getByText(/Pusat Bantuan, Panduan, Video Tutorial & FAQ/i),
    ).toBeInTheDocument();
    expect(screen.getByText("6 Tahapan Alur Pelaksanaan Sesi CMC")).toBeInTheDocument();
    expect(screen.getByText("Verifikasi Kesediaan Coach / Mentor / Consultant")).toBeInTheDocument();
    expect(screen.getByText("Penutupan Sesi & Pengisian Hasil Coaching Peserta")).toBeInTheDocument();
    expect(screen.getByText("Pemeriksaan & Persetujuan Verifikator")).toBeInTheDocument();

    // Switch to Panduan tab & select Coach role
    fireEvent.click(screen.getByRole("tab", { name: /^Panduan$/i }));
    expect(screen.getByText("Panduan Penggunaan Berdasarkan Peran")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Coach \/ Mentor \/ Consultant/i }));
    expect(screen.getByText(/Verifikasi Pengajuan Sesi/i)).toBeInTheDocument();

    // Switch to Video Tutorial tab & pick episode
    fireEvent.click(screen.getByRole("tab", { name: /Video Tutorial/i }));
    expect(screen.getByText(/Daftar Video Tutorial/i)).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: /5\. Impor Massal Coach/i }),
    );
    expect(screen.getByText(/Template_Impor_Coach_CMC\.xlsx/i)).toBeInTheDocument();

    // Switch to FAQ tab
    const faqTab = screen.getByRole("tab", { name: /FAQ/i });
    fireEvent.click(faqTab);

    const searchInput = screen.getByPlaceholderText(/Cari pertanyaan/i);
    fireEvent.change(searchInput, { target: { value: "Excel" } });

    expect(
      screen.getByText(/Bagaimana cara Admin menambahkan banyak Coach/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Apa perbedaan Coaching, Mentoring/i),
    ).not.toBeInTheDocument();

    // Close modal
    fireEvent.click(screen.getByRole("button", { name: /Mengerti, Tutup/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
