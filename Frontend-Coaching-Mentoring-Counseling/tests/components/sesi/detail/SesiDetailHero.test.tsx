import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import SesiDetailHero from "@/components/sesi/detail/SesiDetailHero";

describe("SesiDetailHero Component", () => {
  it("renders title on the left and session action buttons on the right of the header", () => {
    const onApprove = vi.fn();
    const onEdit = vi.fn();
    const onCopyToken = vi.fn();
    const onCancel = vi.fn();

    render(
      <SesiDetailHero
        token="CMC-2026-ABCD"
        isPending={false}
        isCompleted={false}
        isVerifikator={true}
        category="Coaching"
        sessionFormat="1-on-group"
        onApproveSession={onApprove}
        onEditSession={onEdit}
        onCopyToken={onCopyToken}
        onCancelSession={onCancel}
      />,
    );

    expect(screen.getByRole("heading", { name: "Detail Sesi" })).toBeDefined();
    expect(screen.getByLabelText("Informasi Jenis Kegiatan dan Tipe Sesi")).toBeDefined();
    expect(screen.getByText("Coaching")).toBeDefined();
    expect(screen.getByText("1-on-Group (Kelompok)")).toBeDefined();
    expect(screen.getByLabelText("Aksi Sesi")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /Setujui Lebih Awal/i }));
    expect(onApprove).toHaveBeenCalledTimes(1);

    // Edit button must NOT be shown when session is not declined
    expect(screen.queryByRole("button", { name: /^Edit$/i })).toBeNull();
    expect(onEdit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Salin Token/i }));
    expect(onCopyToken).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Batalkan Sesi/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("shows Edit and Ajukan Ulang buttons only when session is declined by practitioner", () => {
    const onEdit = vi.fn();
    const onResubmit = vi.fn();
    const { rerender } = render(
      <SesiDetailHero
        isAwaitingPractitioner={true}
        isDeclined={false}
        onEditSession={onEdit}
        onResubmitSession={onResubmit}
      />,
    );

    expect(screen.queryByRole("button", { name: /^Edit$/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Ajukan Ulang/i })).toBeNull();

    rerender(
      <SesiDetailHero
        isAwaitingPractitioner={false}
        isDeclined={true}
        onEditSession={onEdit}
        onResubmitSession={onResubmit}
      />,
    );

    const editBtn = screen.getByRole("button", { name: /^Edit$/i });
    expect(editBtn).toBeDefined();
    fireEvent.click(editBtn);
    expect(onEdit).toHaveBeenCalledTimes(1);

    const resubmitBtn = screen.getByRole("button", { name: /Ajukan Ulang/i });
    expect(resubmitBtn).toBeDefined();
    fireEvent.click(resubmitBtn);
    expect(onResubmit).toHaveBeenCalledTimes(1);
  });

  it("hides approve and cancel buttons for non-verifikator users", () => {
    render(
      <SesiDetailHero
        token="CMC-2026-ABCD"
        isPending={false}
        isCompleted={false}
        isVerifikator={false}
        onApproveSession={vi.fn()}
        onCancelSession={vi.fn()}
        onCopyToken={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: /Setujui/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /Batalkan Sesi/i })).toBeNull();
    expect(screen.getByRole("button", { name: /Salin Token/i })).toBeDefined();
  });

  it("shows certificate download link when session is completed", () => {
    render(<SesiDetailHero isCompleted={true} token="CMC-2026-DONE" />);
    expect(screen.getByText(/Lihat & Unduh Sertifikat/i)).toBeDefined();
  });

  it("shows Selesaikan Sesi and Jadwalkan Penyelesaian buttons when session is ongoing", () => {
    const onFinish = vi.fn();
    const onScheduleFinish = vi.fn();
    const { rerender } = render(
      <SesiDetailHero
        isOngoing={false}
        onFinishSession={onFinish}
        onScheduleFinishSession={onScheduleFinish}
      />,
    );

    expect(screen.queryByRole("button", { name: /Selesaikan Sesi/i })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Jadwalkan Penyelesaian/i }),
    ).toBeNull();

    rerender(
      <SesiDetailHero
        isOngoing={true}
        practitionerRole="Coach"
        onFinishSession={onFinish}
        onScheduleFinishSession={onScheduleFinish}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Selesaikan Sesi/i }));
    expect(onFinish).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: /Jadwalkan Penyelesaian/i }),
    );
    expect(onScheduleFinish).toHaveBeenCalledTimes(1);
  });

  it("shows approve, return (Kembalikan), and reject (Tolak Sesi) buttons for Verifikator when pending", () => {
    const onApprove = vi.fn();
    const onReject = vi.fn();
    const onCancel = vi.fn();

    render(
      <SesiDetailHero
        isPending={true}
        isVerifikator={true}
        onApproveSession={onApprove}
        onRejectSession={onReject}
        onCancelSession={onCancel}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: /Setujui & Terbitkan Sertifikat/i }),
    );
    expect(onApprove).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Kembalikan/i }));
    expect(onReject).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Tolak Sesi/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
