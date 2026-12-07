import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import CatatSesiBaruPage from "@/app/sesi/baru/page";

const mockPush = vi.fn();
const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
  }),
  usePathname: () => "/sesi/baru",
  useSearchParams: () => new URLSearchParams(),
}));

describe("CatatSesiBaruPage Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("auth_token", "test-mock-token");
    localStorage.setItem(
      "user",
      JSON.stringify({
        full_name: "Test User",
        nip: "199001012015011001",
        unit_kerja: "Balai Pengujian",
        role: "admin",
      })
    );
  });

  it("renders and handles typing in inputs without freezing", () => {
    render(<CatatSesiBaruPage />);

    expect(screen.getAllByText("Catat Sesi Baru")[0]).toBeInTheDocument();
    expect(screen.getByText("Jenis Kegiatan")).toBeInTheDocument();
    expect(screen.getByText(/Data Diri Pegawai/i)).toBeInTheDocument();
    expect(screen.getByText("Data Sesi & Pendamping")).toBeInTheDocument();
    expect(screen.getByText("Konfirmasi")).toBeInTheDocument();

    const topikInput = screen.getByPlaceholderText(/Misal: Peningkatan kemampuan/i);
    fireEvent.change(topikInput, { target: { value: "Topik Baru Test" } });
    expect(topikInput).toHaveValue("Topik Baru Test");

    const tujuanInput = screen.getByPlaceholderText(/Apa yang ingin Anda capai/i);
    fireEvent.change(tujuanInput, { target: { value: "Tujuan Baru Test" } });
    expect(tujuanInput).toHaveValue("Tujuan Baru Test");

    // Step 1 action button opens coach modal when coach not yet selected
    const nextBtn = screen.getByText("Lanjut ke Konfirmasi");
    expect(nextBtn).toBeInTheDocument();
    fireEvent.click(nextBtn);

    // Modal should lock body scroll while open, then restore it completely when closed
    expect(document.body.style.overflow).toBe("hidden");
    const closeModalBtn = screen.getByTitle("Tutup Modal");
    fireEvent.click(closeModalBtn);
    expect(document.body.style.overflow).not.toBe("hidden");

    // Clicking Step 2 in stepper directly while on Step 1 should behave identically without locking scroll permanently
    const step2Btn = screen.getByText("Konfirmasi");
    fireEvent.click(step2Btn);
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  it("persists form inputs to localStorage and restores them after reload", () => {
    const { unmount } = render(<CatatSesiBaruPage />);

    // Select Mentoring & 1-on-Group and fill Topik & Tujuan
    fireEvent.click(screen.getByText("Mentoring"));
    fireEvent.click(screen.getByText("1-on-Group"));

    const topikInput = screen.getByPlaceholderText(/Misal: Peningkatan kemampuan/i);
    fireEvent.change(topikInput, { target: { value: "Topik Draft Tersimpan" } });

    const tujuanInput = screen.getByPlaceholderText(/Apa yang ingin Anda capai/i);
    fireEvent.change(tujuanInput, { target: { value: "Tujuan Draft Tersimpan" } });

    // Simulate page reload (unmount + fresh mount)
    unmount();
    render(<CatatSesiBaruPage />);

    expect(screen.getByPlaceholderText(/Misal: Peningkatan kemampuan/i)).toHaveValue(
      "Topik Draft Tersimpan",
    );
    expect(screen.getByPlaceholderText(/Apa yang ingin Anda capai/i)).toHaveValue(
      "Tujuan Draft Tersimpan",
    );
    // Mentoring radio & 1-on-Group radio remain checked
    expect(screen.getByText("Mentoring").closest('[role="radio"]')).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByText("1-on-Group").closest('[role="radio"]')).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});
