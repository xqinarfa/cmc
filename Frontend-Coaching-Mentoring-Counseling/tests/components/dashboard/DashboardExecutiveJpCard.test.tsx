import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { DashboardExecutiveJpCard } from "@/components/dashboard/DashboardExecutiveJpCard";
import { fetchSessions } from "@/lib/api";

// Mock fetchSessions API
vi.mock("@/lib/api", () => ({
  fetchSessions: vi.fn().mockResolvedValue([]),
}));

describe("DashboardExecutiveJpCard Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders 3 separate JP bars (Coaching, Mentoring, Counseling) and Ajukan Sesi Baru CTA", () => {
    const mockSessions = [
      {
        category: "Coaching",
        currentJp: 8,
        status: "berlangsung",
        section: "berlangsung",
      },
      {
        category: "Mentoring",
        currentJp: 6,
        status: "pending",
        section: "perlu_tindakan",
      },
    ];

    render(<DashboardExecutiveJpCard sessions={mockSessions} />);

    // Total 14 JP / 20 JP
    expect(screen.getByText("14")).toBeInTheDocument();
    expect(screen.getByText("20")).toBeInTheDocument();

    // 3 separate category bars
    expect(screen.getByText("Coaching")).toBeInTheDocument();
    expect(screen.getByText("8 JP")).toBeInTheDocument();
    expect(screen.getByText("Mentoring")).toBeInTheDocument();
    expect(screen.getByText("6 JP")).toBeInTheDocument();
    expect(screen.getByText("Counseling")).toBeInTheDocument();
    expect(screen.getByText("0 JP")).toBeInTheDocument();

    // No breakdown toggle
    expect(screen.queryByText(/Lihat Rincian JP/i)).not.toBeInTheDocument();

    // Right CTA card button
    const ctaLink = screen.getByRole("link", { name: /Ajukan Sesi Baru/i });
    expect(ctaLink).toHaveAttribute("href", "/sesi/baru");
  });

  it("shows 22 JP from Coaching while Mentoring and Counseling remain 0 JP", () => {
    const mockSessions = [
      {
        category: "Coaching",
        currentJp: 22,
        status: "completed",
        section: "selesai",
      },
    ];

    render(<DashboardExecutiveJpCard sessions={mockSessions} />);

    expect(screen.getByText("22")).toBeInTheDocument();
    expect(screen.getByText("22 JP")).toBeInTheDocument();
    expect(screen.getAllByText("0 JP")).toHaveLength(2);
  });

  it("does not trigger unfiltered fetchSessions when parent passes an empty user session list", () => {
    render(<DashboardExecutiveJpCard sessions={[]} />);

    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.getAllByText("0 JP")).toHaveLength(3);
    expect(fetchSessions).not.toHaveBeenCalled();
  });
});
