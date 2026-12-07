import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import PejabatPenilaiModal from "@/components/sesi/baru/PejabatPenilaiModal";
import * as sikApi from "@/lib/api/sik";
import * as orgApi from "@/lib/api/organization";

vi.mock("@/lib/api/sik", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api/sik")>(
    "@/lib/api/sik",
  );
  return {
    ...actual,
    searchSikPegawai: vi.fn(),
  };
});

vi.mock("@/lib/api/organization", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/api/organization")
  >("@/lib/api/organization");
  return {
    ...actual,
    fetchUnitKerjaList: vi.fn(),
  };
});

describe("PejabatPenilaiModal - Pembatasan Verifikator Hanya Pejabat Struktural / Pimpinan", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(orgApi.fetchUnitKerjaList).mockResolvedValue([]);
  });

  it("meminta data dengan structuralOnly=true dan menyaring pegawai non-struktural / fungsional", async () => {
    vi.mocked(sikApi.searchSikPegawai).mockResolvedValue({
      items: [
        {
          nip: "197501012000031001",
          nama: "ALI FIKRI",
          gelar_depan: "Dr.",
          gelar_belakang: "SH. M.Kn",
          jabatan: "Kepala Pusat Pengembangan SDM Aparatur Perhubungan",
          jenis_jabatan: "Struktural",
          eselon: "II.a",
          unit_kerja: "Pusat Pengembangan SDM Aparatur Perhubungan",
          pangkat: "Pembina Utama Muda",
          golongan_ruang: "IV/c",
        },
        {
          nip: "198002022005011002",
          nama: "ANDHI KURNIAWAN",
          jabatan: "Kepala Bagian Umum",
          jenis_jabatan: "Struktural",
          eselon: "III.a",
          unit_kerja: "Pusat Pengembangan SDM Aparatur Perhubungan",
          pangkat: "Pembina",
          golongan_ruang: "IV/a",
        },
        {
          nip: "198503032010011003",
          nama: "AHMAD HIDAYAT",
          jabatan: "Inspektur Kelautan Ahli Utama (Coach Maritim)",
          jenis_jabatan: "Fungsional Tertentu",
          eselon: "Non-Eselon",
          unit_kerja: "Pusat Pengembangan SDM Aparatur Perhubungan",
          pangkat: "Pembina Utama",
          golongan_ruang: "IV/e",
        },
        {
          nip: "199204042019022004",
          nama: "SITI WAHYUNI",
          jabatan: "Analis SDM Aparatur Ahli Pertama",
          jenis_jabatan: "Fungsional",
          eselon: "",
          unit_kerja: "Pusat Pengembangan SDM Aparatur Perhubungan",
          pangkat: "Penata Muda Tk. I",
          golongan_ruang: "III/b",
        },
      ],
      total: 4,
    });

    const onSelectPejabat = vi.fn();
    const onClose = vi.fn();

    render(
      <PejabatPenilaiModal
        isOpen={true}
        onClose={onClose}
        onSelectPejabat={onSelectPejabat}
        unitKerjaNama="Pusat Pengembangan SDM Aparatur Perhubungan"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Dr\. ALI FIKRI, SH\. M\.Kn/i)).toBeInTheDocument();
      expect(screen.getByText(/ANDHI KURNIAWAN/i)).toBeInTheDocument();
    });

    // Pastikan API dipanggil dengan opsi structuralOnly: true
    expect(sikApi.searchSikPegawai).toHaveBeenCalledWith(
      "",
      100,
      0,
      "Pusat Pengembangan SDM Aparatur Perhubungan",
      "",
      "",
      "",
      { structuralOnly: true },
    );

    // Pegawai Fungsional (termasuk "Inspektur Kelautan Ahli Utama" yang Fungsional Tertentu) TIDAK boleh muncul
    expect(screen.queryByText(/AHMAD HIDAYAT/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/SITI WAHYUNI/i)).not.toBeInTheDocument();

    // Badge jumlah menampilkan tepat 2 Pejabat Struktural / Pimpinan
    expect(
      screen.getByText(/2 Pejabat Struktural \/ Pimpinan/i),
    ).toBeInTheDocument();

    // Memilih pejabat struktural memanggil onSelectPejabat dan menutup modal
    fireEvent.click(screen.getByText(/Dr\. ALI FIKRI, SH\. M\.Kn/i));
    expect(onSelectPejabat).toHaveBeenCalledWith(
      expect.objectContaining({
        nip: "197501012000031001",
        jabatan: "Kepala Pusat Pengembangan SDM Aparatur Perhubungan",
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("mengizinkan pejabat pelaksana tugas (Plt. Kepala) dan pimpinan tinggi sebagai verifikator", async () => {
    vi.mocked(sikApi.searchSikPegawai).mockResolvedValue({
      items: [
        {
          nip: "197801012002121001",
          nama: "RUDI SETIAWAN",
          jabatan: "Plt. Kepala Bidang Pelatihan",
          jenis_jabatan: "Fungsional",
          eselon: "",
          unit_kerja: "Pusat Pengembangan SDM Aparatur Perhubungan",
        },
        {
          nip: "199501012020121009",
          nama: "BUDI PELAKSANA",
          jabatan: "Pengelola Data Kepegawaian",
          jenis_jabatan: "Fungsional Umum / Pelaksana",
          eselon: "Non-Eselon",
          unit_kerja: "Pusat Pengembangan SDM Aparatur Perhubungan",
        },
      ],
      total: 2,
    });

    render(
      <PejabatPenilaiModal
        isOpen={true}
        onClose={vi.fn()}
        onSelectPejabat={vi.fn()}
        unitKerjaNama="Pusat Pengembangan SDM Aparatur Perhubungan"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/RUDI SETIAWAN/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/BUDI PELAKSANA/i)).not.toBeInTheDocument();
  });
});
