import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import MeetingListSection from "@/components/sesi/detail/MeetingListSection";
import { Meeting } from "@/lib/sessionData";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}));

describe("MeetingListSection Component", () => {
  const mockMeetings: Meeting[] = [
    {
      id: 1,
      number: 1,
      title: "Refleksi Diri & Pemetaan Awal",
      dateStr: "10 Jan 2026",
      type: "Luring",
      location: "Ruang Rapat 1",
      topicSummary: "Eksplorasi gaya kepemimpinan",
      jpCollected: 2,
      status: "lengkap",
      statusLabel: "Lengkap",
    },
    {
      id: 2,
      number: 2,
      title: "Rencana Aksi Perubahan",
      dateStr: "16 Jan 2026",
      type: "Daring",
      location: "Zoom Meeting",
      topicSummary: "Target implementasi rencana aksi",
      jpCollected: 2,
      status: "draft",
      statusLabel: "Draft",
    },
  ];

  it("renders meetings list, status badges, and trigger actions", () => {
    const handleViewDetail = vi.fn();
    const handleDeleteDraft = vi.fn();
    const handleOpenAddMeeting = vi.fn();
    const handleOpenFinishModal = vi.fn();

    render(
      <MeetingListSection
        meetings={mockMeetings}
        filledMeetings={1}
        totalMeetings={3}
        onViewDetail={handleViewDetail}
        onDeleteDraft={handleDeleteDraft}
        onOpenAddMeeting={handleOpenAddMeeting}
        onOpenFinishModal={handleOpenFinishModal}
      />
    );

    expect(screen.getByText("Pertemuan")).toBeInTheDocument();
    expect(screen.getByText("1 dari 3 diisi")).toBeInTheDocument();
    expect(
      screen.getByText("Refleksi Diri & Pemetaan Awal")
    ).toBeInTheDocument();
    expect(screen.getByText("Rencana Aksi Perubahan")).toBeInTheDocument();

    const addBtn = screen.getByText(/Tambah Pertemuan/i);
    fireEvent.click(addBtn);
    expect(handleOpenAddMeeting).toHaveBeenCalled();

    const detailButtons = screen.getAllByText(/Lihat Detail/i);
    expect(detailButtons.length).toBeGreaterThan(0);
    fireEvent.click(detailButtons[0]);
    expect(handleViewDetail).toHaveBeenCalledWith(mockMeetings[0]);
  });

  it("disables add meeting action and shows pending verifikator approval state when status is pending", () => {
    const handleOpenAddMeeting = vi.fn();

    render(
      <MeetingListSection
        meetings={[]}
        filledMeetings={0}
        totalMeetings={0}
        isVerified={false}
        sessionStatus="pending"
        practitionerRole="Coach"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onOpenAddMeeting={handleOpenAddMeeting}
        onOpenFinishModal={vi.fn()}
      />
    );

    expect(
      screen.getByText(/^Menunggu Persetujuan Verifikator$/i)
    ).toBeInTheDocument();
    const lockedBtns = screen.getAllByText(/Tambah Pertemuan \(Terkunci\)/i);
    expect(lockedBtns.length).toBeGreaterThan(0);
    fireEvent.click(lockedBtns[0]);
    expect(handleOpenAddMeeting).not.toHaveBeenCalled();
  });

  it("enables add meeting button for participant during ongoing session", () => {
    render(
      <MeetingListSection
        meetings={mockMeetings}
        filledMeetings={1}
        totalMeetings={2}
        isVerified={true}
        isCompleted={false}
        canFinishSession={false}
        practitionerRole="Coach"
        sessionStatus="confirmed"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onOpenAddMeeting={vi.fn()}
        onOpenFinishModal={vi.fn()}
      />
    );

    const addBtn = screen.getByRole("button", { name: /^Tambah Pertemuan$/i });
    expect(addBtn).not.toBeDisabled();
  });

  it("allows only registered participant to fill meeting forms and hides fill button for Coach/Practitioner", () => {
    const { rerender } = render(
      <MeetingListSection
        meetings={mockMeetings}
        filledMeetings={1}
        totalMeetings={2}
        isVerified={true}
        isCompleted={false}
        isParticipant={true}
        isPractitioner={false}
        canScheduleMeeting={true}
        canFinishSession={false}
        practitionerRole="Coach"
        sessionStatus="confirmed"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onOpenAddMeeting={vi.fn()}
        onOpenFinishModal={vi.fn()}
      />
    );

    expect(screen.getAllByText(/Isi Form Pertemuan \(\+2 JP\)/i).length).toBeGreaterThan(0);

    rerender(
      <MeetingListSection
        meetings={mockMeetings}
        filledMeetings={1}
        totalMeetings={2}
        isVerified={true}
        isCompleted={false}
        isParticipant={false}
        isPractitioner={true}
        canScheduleMeeting={true}
        canFinishSession={true}
        practitionerRole="Coach"
        sessionStatus="confirmed"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onOpenAddMeeting={vi.fn()}
        onOpenFinishModal={vi.fn()}
      />
    );

    const addBtn = screen.getByRole("button", { name: /^Tambah Pertemuan$/i });
    expect(addBtn).not.toBeDisabled();
    expect(screen.queryByText(/Isi Form Pertemuan \(\+2 JP\)/i)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Diisi oleh peserta sesi/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Lihat Detail/i).length).toBeGreaterThan(0);
  });

  it("disables add meeting when canScheduleMeeting is false", () => {
    render(
      <MeetingListSection
        meetings={mockMeetings}
        filledMeetings={1}
        totalMeetings={2}
        isVerified={true}
        isCompleted={false}
        isParticipant={false}
        isPractitioner={false}
        isSessionModerator={false}
        canScheduleMeeting={false}
        canFinishSession={false}
        practitionerRole="Coach"
        sessionStatus="confirmed"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onOpenAddMeeting={vi.fn()}
        onOpenFinishModal={vi.fn()}
      />
    );

    const addBtn = screen.getByRole("button", {
      name: /Tambah Pertemuan \(Khusus Peserta \/ Pendamping\)/i,
    });
    expect(addBtn).toBeDisabled();
  });

  it("enables add meeting for designated session moderator", () => {
    const handleOpenAddMeeting = vi.fn();
    render(
      <MeetingListSection
        meetings={mockMeetings}
        filledMeetings={1}
        totalMeetings={2}
        isVerified={true}
        isCompleted={false}
        isParticipant={true}
        isSessionModerator={true}
        canScheduleMeeting={true}
        canFinishSession={true}
        practitionerRole="Coach"
        sessionStatus="confirmed"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onOpenAddMeeting={handleOpenAddMeeting}
        onOpenFinishModal={vi.fn()}
      />
    );

    expect(screen.getByText("Moderator Sesi Ini")).toBeInTheDocument();
    const addBtn = screen.getByRole("button", { name: /^Tambah Pertemuan$/i });
    expect(addBtn).not.toBeDisabled();
    fireEvent.click(addBtn);
    expect(handleOpenAddMeeting).toHaveBeenCalled();
  });

  it("disables add meeting action when session is completed and approved", () => {
    const handleOpenAddMeeting = vi.fn();

    render(
      <MeetingListSection
        meetings={mockMeetings}
        filledMeetings={2}
        totalMeetings={2}
        isVerified={true}
        isCompleted={true}
        sessionStatus="completed"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onOpenAddMeeting={handleOpenAddMeeting}
        onOpenFinishModal={vi.fn()}
      />
    );

    const addBtn = screen.getByRole("button", {
      name: /Tambah Pertemuan \(Sesi Selesai\)/i,
    });
    expect(addBtn).toBeDisabled();
    fireEvent.click(addBtn);
    expect(handleOpenAddMeeting).not.toHaveBeenCalled();
  });

  it("allows participant to edit or delete own meeting notes while session is active, and hides both when marked finished", () => {
    const handleDeleteOwnReport = vi.fn();
    const meetingsWithOwnReport = [
      {
        ...mockMeetings[0],
        currentUserCompleted: true,
      },
    ];

    const { rerender } = render(
      <MeetingListSection
        sessionId="session-1"
        meetings={meetingsWithOwnReport}
        filledMeetings={1}
        totalMeetings={1}
        isVerified={true}
        isCompleted={false}
        isParticipant={true}
        isPractitioner={false}
        sessionStatus="confirmed"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onDeleteOwnReport={handleDeleteOwnReport}
        onOpenAddMeeting={vi.fn()}
        onOpenFinishModal={vi.fn()}
      />
    );

    expect(screen.getByText("Ubah Catatan Pertemuan")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hapus Catatan" }));
    fireEvent.click(screen.getByRole("button", { name: "Ya" }));
    expect(handleDeleteOwnReport).toHaveBeenCalledWith(meetingsWithOwnReport[0]);

    // When session is marked finished (pending for Verifikator), edit & delete buttons disappear
    rerender(
      <MeetingListSection
        sessionId="session-1"
        meetings={meetingsWithOwnReport}
        filledMeetings={1}
        totalMeetings={1}
        isVerified={false}
        isCompleted={false}
        isParticipant={true}
        isPractitioner={false}
        sessionStatus="pending"
        onViewDetail={vi.fn()}
        onDeleteDraft={vi.fn()}
        onDeleteOwnReport={handleDeleteOwnReport}
        onOpenAddMeeting={vi.fn()}
        onOpenFinishModal={vi.fn()}
      />
    );

    expect(screen.queryByText("Ubah Catatan Pertemuan")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Hapus Catatan" })).not.toBeInTheDocument();
  });
});

