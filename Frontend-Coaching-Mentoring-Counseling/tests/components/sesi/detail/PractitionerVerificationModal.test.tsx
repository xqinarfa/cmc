import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PractitionerVerificationModal } from "@/components/sesi/detail/PractitionerVerificationModal";

describe("PractitionerVerificationModal", () => {
  it("mewajibkan catatan sebelum menerima sesi dan mengirim catatan saat submit", () => {
    const onConfirm = vi.fn();
    render(
      <PractitionerVerificationModal
        isOpen={true}
        mode="accept"
        practitionerRole="Coach"
        sessionTitle="Coaching Kepemimpinan"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    const submitBtn = screen.getByRole("button", {
      name: /Terima & Mulai Sesi/i,
    });
    expect(submitBtn).toBeDisabled();

    const textarea = screen.getByLabelText(/Catatan Penerimaan/i);
    fireEvent.change(textarea, {
      target: { value: "Siap mendampingi, mari jadwalkan pertemuan 1." },
    });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);
    expect(onConfirm).toHaveBeenCalledWith(
      "Siap mendampingi, mari jadwalkan pertemuan 1.",
    );
  });

  it("mewajibkan catatan alasan penolakan saat menolak sesi", () => {
    const onConfirm = vi.fn();
    render(
      <PractitionerVerificationModal
        isOpen={true}
        mode="decline"
        practitionerRole="Mentor"
        sessionTitle="Mentoring Kebijakan"
        onClose={vi.fn()}
        onConfirm={onConfirm}
      />,
    );

    const submitBtn = screen.getByRole("button", { name: /Tolak Sesi/i });
    expect(submitBtn).toBeDisabled();

    const textarea = screen.getByLabelText(/Catatan \/ Alasan Penolakan/i);
    fireEvent.change(textarea, {
      target: { value: "Jadwal saya sedang penuh bulan ini." },
    });
    fireEvent.click(submitBtn);
    expect(onConfirm).toHaveBeenCalledWith("Jadwal saya sedang penuh bulan ini.");
  });
});
