"use client";

import React, { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ClipboardList,
  Clock,
  Hourglass,
  PlayCircle,
  XCircle,
} from "lucide-react";
import { Meeting } from "@/lib/sessionData";
import { AppNavbar, AppFooter } from "@/components/common";
import {
  calculateMeetingJpEligibility,
  MAX_MONTHLY_JP_PER_PERSON,
} from "@/lib/jpCalculations";
import { SesiToast } from "@/components/sesi";
import {
  SesiDetailHero,
  SesiHeaderCard,
  PesertaSesiCard,
  PractitionerVerificationModal,
  HasilCoachingModal,
} from "@/components/sesi/detail";
import {
  fetchSession,
  fetchSessionActivities,
  fetchSessionCertificates,
  fetchMyJpSummary,
  type ApiEmployeeJPSummary,
  fetchCurrentUser,
  addMeeting,
  updateMeeting,
  deleteMeeting,
  deleteCatatanPertemuan,
  resendNotification,
  updateSession,
  updateSessionStatus,
  submitHasilCoaching,
  setSessionModerator,
  mapApiMeetingToMeeting,
  ApiSession,
  ApiSessionActivityLog,
  ApiSessionCertificate,
  UpdateSessionInput,
} from "@/lib/api";

function TabContentSkeleton({ label }: { label: string }) {
  return (
    <div className="bg-white border border-[#e2e6eb] rounded-[10px] p-6 shadow-xs animate-pulse flex flex-col gap-3">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
        <div className="size-4 rounded-full border-2 border-slate-200 border-t-[#0a2540] animate-spin" />
        <span>Memuat {label}...</span>
      </div>
      <div className="h-5 w-48 bg-slate-200 rounded" />
      <div className="h-24 w-full bg-slate-100 rounded-lg" />
      <div className="h-24 w-full bg-slate-100 rounded-lg" />
    </div>
  );
}

// Lazy-loaded tab components (chunk & network requests only triggered when each tab is active)
const MeetingListSection = dynamic(
  () => import("@/components/sesi/detail/MeetingListSection"),
  {
    ssr: false,
    loading: () => <TabContentSkeleton label="daftar pertemuan" />,
  },
);

const SessionLiveChatCard = dynamic(
  () =>
    import("@/components/sesi/detail/SessionLiveChatCard").then(
      (mod) => mod.SessionLiveChatCard,
    ),
  {
    ssr: false,
    loading: () => <TabContentSkeleton label="diskusi real-time" />,
  },
);

const SessionActivityLogSection = dynamic(
  () => import("@/components/sesi/detail/SessionActivityLogSection"),
  {
    ssr: false,
    loading: () => <TabContentSkeleton label="log aktivitas sesi" />,
  },
);

const CertificateQRCode = dynamic(
  () =>
    import("@/components/sertifikat/CertificateBarcode").then(
      (mod) => mod.CertificateQRCode,
    ),
  { ssr: false },
);

const CertificateCode128 = dynamic(
  () =>
    import("@/components/sertifikat/CertificateBarcode").then(
      (mod) => mod.CertificateCode128,
    ),
  { ssr: false },
);

// Lazy-loaded modals (only fetched when opened)
const MeetingDetailModal = dynamic(
  () =>
    import("@/components/sesi/detail/MeetingDetailModal").then(
      (mod) => mod.MeetingDetailModal,
    ),
  { ssr: false },
);

const AddMeetingModal = dynamic(
  () =>
    import("@/components/sesi/detail/AddMeetingModal").then(
      (mod) => mod.AddMeetingModal,
    ),
  { ssr: false },
);

const EditSessionModal = dynamic(
  () =>
    import("@/components/sesi/detail/EditSessionModal").then(
      (mod) => mod.EditSessionModal,
    ),
  { ssr: false },
);

const FinishSessionModal = dynamic(
  () =>
    import("@/components/sesi/detail/FinishSessionModal").then(
      (mod) => mod.FinishSessionModal,
    ),
  { ssr: false },
);

const CancelSessionModal = dynamic(
  () =>
    import("@/components/sesi/detail/CancelSessionModal").then(
      (mod) => mod.CancelSessionModal,
    ),
  { ssr: false },
);

const VerifikatorDecisionModal = dynamic(
  () =>
    import("@/components/sesi/detail/VerifikatorDecisionModal").then(
      (mod) => mod.VerifikatorDecisionModal,
    ),
  { ssr: false },
);

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function SesiDetailDynamicPage({ params }: PageProps) {
  const router = useRouter();
  const resolvedParams = use(params);
  const sessionId = resolvedParams.id;

  // Current logged in user from localStorage & refreshed from API
  const [currentUser, setCurrentUser] = useState<{
    id?: string;
    nip?: string;
    email?: string;
    role?: string;
    full_name?: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    try {
      const stored =
        localStorage.getItem("user") || localStorage.getItem("cmc_user");
      if (stored) {
        setCurrentUser(JSON.parse(stored));
      }
    } catch {}
    fetchCurrentUser()
      .then((u) => {
        if (mounted && u) setCurrentUser(u);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Session & meetings state
  const [session, setSession] = useState<ApiSession | null>(null);
  const [sessionCertificates, setSessionCertificates] = useState<
    ApiSessionCertificate[]
  >([]);
  const [myJpSummary, setMyJpSummary] = useState<ApiEmployeeJPSummary | null>(
    null,
  );
  const [activityLogs, setActivityLogs] = useState<
    ApiSessionActivityLog[] | null
  >(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [copiedToken, setCopiedToken] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<
    "sesi" | "pertemuan" | "diskusi" | "aktivitas"
  >("sesi");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (tabParam === "catatan") {
      setActiveTab("pertemuan");
    } else if (
      tabParam === "sesi" ||
      tabParam === "pertemuan" ||
      tabParam === "diskusi" ||
      tabParam === "aktivitas"
    ) {
      setActiveTab(tabParam);
    }
  }, [sessionId]);

  // Modal controls
  const [showFinishModal, setShowFinishModal] = useState(false);
  const [finishModalMode, setFinishModalMode] = useState<"now" | "schedule">(
    "now",
  );
  const [isSubmittingFinish, setIsSubmittingFinish] = useState(false);
  const [verifikatorDecisionModal, setVerifikatorDecisionModal] = useState<
    "approve" | "return" | "cancel" | null
  >(null);
  const [isSubmittingVerifikatorDecision, setIsSubmittingVerifikatorDecision] =
    useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showAddMeetingModal, setShowAddMeetingModal] = useState(false);
  const [showEditSessionModal, setShowEditSessionModal] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);
  const [selectedMeetingDetail, setSelectedMeetingDetail] =
    useState<Meeting | null>(null);
  const [isSubmittingMeeting, setIsSubmittingMeeting] = useState(false);
  const [isSubmittingSessionEdit, setIsSubmittingSessionEdit] = useState(false);
  const [isResubmittingSession, setIsResubmittingSession] = useState(false);
  const [isUpdatingModerator, setIsUpdatingModerator] = useState(false);

  // New meeting form state
  const [newMeetingTitle, setNewMeetingTitle] = useState("");
  const [newMeetingDate, setNewMeetingDate] = useState("");
  const [newMeetingType, setNewMeetingType] = useState<
    "Luring" | "Daring" | "Hybrid"
  >("Luring");
  const [newMeetingLocation, setNewMeetingLocation] = useState("");
  const [newMeetingSummary, setNewMeetingSummary] = useState("");

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  };

  const loadSessionData = useCallback(async () => {
    if (!sessionId) return;
    try {
      setLoading(true);
      setError(null);
      const data = await fetchSession(sessionId);
      setSession(data);
      fetchSessionActivities(sessionId)
        .then((logs) => setActivityLogs(logs))
        .catch(() => {});
      fetchMyJpSummary()
        .then((jp) => setMyJpSummary(jp))
        .catch(() => {});
      if (data.status === "completed") {
        fetchSessionCertificates(sessionId)
          .then((certs) => setSessionCertificates(certs))
          .catch(() => setSessionCertificates([]));
      } else {
        setSessionCertificates([]);
      }
      if (typeof window !== "undefined") {
        localStorage.setItem("current_session_id", sessionId);
      }
      if (data.pertemuan_list && data.pertemuan_list.length > 0) {
        const pesertas = data.peserta_list || [];
        const totalPesertaCount = pesertas.length > 0 ? pesertas.length : 1;

        const pertemuanEligibility = calculateMeetingJpEligibility(
          data.pertemuan_list.map((p) => ({
            id: p.id,
            meeting_number: p.meeting_number,
            scheduled_date: p.scheduled_date,
            status: p.status,
            isCompleted:
              (p.catatan_list?.length ?? 0) > 0 ||
              p.status === "completed" ||
              p.status === "lengkap",
          })),
        );

        setMeetings(
          data.pertemuan_list.map((p) => {
            const catatanList = p.catatan_list || [];
            const isEligibleMeeting =
              pertemuanEligibility.eligibleMeetingIds.has(String(p.id));
            const isOverflowMeeting =
              pertemuanEligibility.overflowMeetingIds.has(String(p.id));

            // Build list of all participant notes
            const participantNotes = pesertas.map((peserta) => {
              const note = catatanList.find(
                (c) =>
                  c.nip &&
                  peserta.nip &&
                  c.nip.trim().toLowerCase() ===
                    peserta.nip.trim().toLowerCase(),
              );
              return {
                pesertaId: peserta.id,
                nip: peserta.nip,
                nama: peserta.nama,
                role: peserta.role_in_session,
                isCompleted: Boolean(note),
                noteId: note?.id,
                jpCollected: note ? (isEligibleMeeting ? 2 : 0) : 0,
                pembahasan: note?.pembahasan,
                tujuan: note?.tujuan,
                rencanaTindakLanjut: note?.rencana_tindak_lanjut,
                umpanBalik: note?.umpan_balik,
              };
            });

            const completedCount = participantNotes.filter(
              (pn) => pn.isCompleted,
            ).length;

            // Check if current user has completed their note
            const cleanUserNip = currentUser?.nip
              ? String(currentUser.nip).trim().replace(/\s+/g, "").toLowerCase()
              : "";
            const userNote = catatanList.find(
              (c) =>
                cleanUserNip &&
                c.nip &&
                String(c.nip).trim().replace(/\s+/g, "").toLowerCase() ===
                  cleanUserNip,
            );
            const currentUserCompleted = Boolean(userNote);

            // Determine status
            let status: "lengkap" | "draft" | "pending" = "pending";
            let statusLabel = "Belum diisi";

            if (completedCount >= totalPesertaCount && totalPesertaCount > 0) {
              status = "lengkap";
              statusLabel =
                totalPesertaCount > 1
                  ? `Lengkap (${completedCount}/${totalPesertaCount} Peserta)`
                  : "Lengkap";
            } else if (completedCount > 0) {
              status = "draft";
              statusLabel = `${completedCount}/${totalPesertaCount} Peserta Mencatat`;
            } else if (p.status === "completed" || p.status === "lengkap") {
              status = "lengkap";
              statusLabel = "Lengkap";
            }

            const primaryNote = userNote || catatanList[0];

            return {
              id: p.id,
              number: p.meeting_number,
              title: p.title,
              dateStr: p.scheduled_date || "Belum dijadwalkan",
              status,
              statusLabel,
              type:
                (p.meeting_type as "Luring" | "Daring" | "Hybrid") || "Luring",
              location: p.location || "",
              jpCollected: isEligibleMeeting
                ? 2
                : isOverflowMeeting
                  ? 0
                  : undefined,
              topicSummary: primaryNote?.pembahasan || undefined,
              feedback: primaryNote?.umpan_balik || undefined,
              nextSteps: primaryNote?.rencana_tindak_lanjut || undefined,
              participantNotes,
              completedCount,
              totalParticipants: totalPesertaCount,
              currentUserCompleted,
            };
          }),
        );
      } else if (data.meetings && data.meetings.length > 0) {
        setMeetings(data.meetings.map(mapApiMeetingToMeeting));
      } else {
        setMeetings([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat detail sesi.",
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId, currentUser?.nip]);

  useEffect(() => {
    loadSessionData();
  }, [loadSessionData]);

  // Lazy-fetch fresh activity logs only when the Aktivitas tab is active
  useEffect(() => {
    if (activeTab !== "aktivitas" || !sessionId) return;
    let mounted = true;
    fetchSessionActivities(sessionId)
      .then((logs) => {
        if (mounted) setActivityLogs(logs);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [activeTab, sessionId]);

  const handleCopyToken = () => {
    if (!session?.token) return;
    navigator.clipboard.writeText(session.token);
    setCopiedToken(true);
    showToast(`Token ${session.token} berhasil disalin ke clipboard!`);
    setTimeout(() => setCopiedToken(false), 2500);
  };

  const handleResendNotification = async () => {
    if (!sessionId) return;
    try {
      await resendNotification(sessionId);
      showToast(
        "Notifikasi pengingat sesi berhasil dikirimkan ke Coach/Mentor!",
      );
    } catch {
      showToast("Gagal mengirim notifikasi. Silakan coba lagi.");
    }
  };

  const isSessionCompleted =
    session?.status === "completed" || session?.status === "selesai";

  const isAwaitingPractitioner = session?.status === "awaiting_practitioner";

  const isDeclinedByPractitioner = session?.status === "declined";

  const isAwaitingParticipantResult =
    session?.status === "awaiting_participant_result";

  const isPendingApproval = session?.status === "pending";

  const [practitionerVerifyModal, setPractitionerVerifyModal] = useState<
    "accept" | "decline" | null
  >(null);
  const [
    isSubmittingPractitionerDecision,
    setIsSubmittingPractitionerDecision,
  ] = useState(false);
  const [showHasilCoachingModal, setShowHasilCoachingModal] = useState(false);
  const [isSubmittingHasilCoaching, setIsSubmittingHasilCoaching] =
    useState(false);

  // Pertemuan & laporan dapat dibuat langsung saat sesi berlangsung ("confirmed") atau saat revisi ("rejected")
  const isSessionEditable =
    session?.status === "confirmed" || session?.status === "rejected";

  const handleDeleteDraft = async (meetingId: number | string) => {
    if (!sessionId) return;
    try {
      await deleteMeeting(sessionId, String(meetingId));
      setMeetings((prev) =>
        prev.filter((m) => String(m.id) !== String(meetingId)),
      );
      showToast("Draf pertemuan berhasil dihapus.");
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Gagal menghapus: ${err.message}`
          : "Gagal menghapus draf.",
      );
    }
  };

  const handleOpenEditMeeting = (meeting: Meeting) => {
    setEditingMeeting(meeting);
    setNewMeetingTitle(meeting.title || "");
    const rawDateMatch = (meeting.dateStr || "").match(/^(\d{4}-\d{2}-\d{2})/);
    setNewMeetingDate(rawDateMatch ? rawDateMatch[1] : "");
    setNewMeetingType(meeting.type || "Luring");
    setNewMeetingLocation(meeting.location || "");
    setNewMeetingSummary(meeting.topicSummary || "");
    setShowAddMeetingModal(true);
  };

  const handleUpdateSession = async (input: UpdateSessionInput) => {
    if (!sessionId) return;
    try {
      setIsSubmittingSessionEdit(true);
      const updated = await updateSession(sessionId, input);
      setSession(updated);
      setShowEditSessionModal(false);
      showToast("Data sesi berhasil diperbarui oleh Admin!");
      loadSessionData();
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Gagal memperbarui sesi: ${err.message}`
          : "Gagal memperbarui data sesi.",
      );
    } finally {
      setIsSubmittingSessionEdit(false);
    }
  };

  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMeetingTitle.trim() || !sessionId) return;

    // Mode Edit Pertemuan (Admin)
    if (editingMeeting) {
      try {
        setIsSubmittingMeeting(true);
        await updateMeeting(sessionId, String(editingMeeting.id), {
          title: newMeetingTitle.trim(),
          scheduled_date: newMeetingDate || undefined,
          meeting_type: newMeetingType,
          location: newMeetingLocation.trim() || undefined,
          summary: newMeetingSummary.trim() || undefined,
        });
        setShowAddMeetingModal(false);
        setEditingMeeting(null);
        setNewMeetingTitle("");
        setNewMeetingDate("");
        setNewMeetingLocation("");
        setNewMeetingSummary("");
        showToast(
          `Pertemuan #${editingMeeting.number} berhasil diperbarui oleh Admin!`,
        );
        loadSessionData();
      } catch (err) {
        showToast(
          err instanceof Error
            ? `Gagal memperbarui pertemuan: ${err.message}`
            : "Gagal memperbarui pertemuan.",
        );
      } finally {
        setIsSubmittingMeeting(false);
      }
      return;
    }

    if (isSessionCompleted) {
      showToast(
        "Sesi ini sudah selesai dan disetujui sehingga tidak dapat menambah pertemuan baru.",
      );
      return;
    }

    if (isPendingApproval || !isSessionEditable) {
      showToast(
        "Sesi sudah ditandai selesai dan sedang menunggu persetujuan Verifikator.",
      );
      return;
    }

    try {
      setIsSubmittingMeeting(true);
      const created = await addMeeting(sessionId, {
        title: newMeetingTitle.trim(),
        scheduled_date: newMeetingDate || undefined,
        meeting_type: newMeetingType,
        location: newMeetingLocation.trim() || undefined,
        summary: newMeetingSummary.trim() || undefined,
        jp_collected: 2,
      });

      const newEntry = mapApiMeetingToMeeting(created);
      setMeetings((prev) => [...prev, newEntry]);

      setShowAddMeetingModal(false);
      setNewMeetingTitle("");
      setNewMeetingDate("");
      setNewMeetingLocation("");
      setNewMeetingSummary("");
      showToast(`Pertemuan #${newEntry.number} berhasil ditambahkan!`);

      // Refresh session for current JP
      loadSessionData();
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Gagal menambah pertemuan: ${err.message}`
          : "Gagal menyimpan pertemuan.",
      );
    } finally {
      setIsSubmittingMeeting(false);
    }
  };

  const handlePractitionerDecision = async (note: string) => {
    if (!sessionId || !practitionerVerifyModal) return;
    setIsSubmittingPractitionerDecision(true);
    try {
      const targetStatus =
        practitionerVerifyModal === "accept" ? "confirmed" : "declined";
      await updateSessionStatus(sessionId, targetStatus, note);
      setPractitionerVerifyModal(null);
      if (targetStatus === "confirmed") {
        showToast(
          `Sesi diterima oleh ${practitionerRole}! Status kini Berlangsung dan jadwal pertemuan dapat segera dibuat.`,
        );
      } else {
        showToast(
          `Pengajuan sesi ditolak dengan catatan oleh ${practitionerRole}.`,
        );
      }
      loadSessionData();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan keputusan verifikasi sesi.",
      );
    } finally {
      setIsSubmittingPractitionerDecision(false);
    }
  };

  const handleFinishSession = async (hasilPayload?: {
    hasil_coaching: string;
    hasil_tindak_lanjut: string;
    hasil_dampak_kinerja: string;
  }) => {
    if (!sessionId) return;
    setIsSubmittingFinish(true);
    try {
      const actorLabel =
        isSessionModerator && !isPractitioner
          ? "Moderator Sesi"
          : isAdmin && !isPractitioner
            ? "Admin"
            : practitionerRole;

      if (hasilPayload && hasilPayload.hasil_coaching.trim()) {
        // 1-step UX: simpan hasil sesi sekaligus ajukan ke Verifikator
        await submitHasilCoaching(sessionId, hasilPayload);
        await updateSessionStatus(
          sessionId,
          "pending",
          `Sesi diselesaikan beserta Hasil ${sessionCategory} oleh ${actorLabel} dan diajukan ke Verifikator untuk persetujuan`,
        ).catch(() => null);
        setShowFinishModal(false);
        showToast(
          `Hasil ${sessionCategory} berhasil disimpan dan sesi langsung diajukan ke ${session?.atasan_nama || "Verifikator"} untuk persetujuan & penerbitan sertifikat!`,
        );
        loadSessionData();
        return;
      }

      const hasHasilAlready = Boolean(session?.hasil_coaching?.trim());
      const nextStatus = hasHasilAlready
        ? "pending"
        : "awaiting_participant_result";
      await updateSessionStatus(
        sessionId,
        nextStatus,
        hasHasilAlready
          ? `Sesi ditandai selesai oleh ${actorLabel} dan diajukan ke Verifikator untuk persetujuan`
          : `Sesi ditandai selesai oleh ${actorLabel}. Peserta diharuskan mengisi Hasil ${sessionCategory} sebelum diteruskan ke Verifikator.`,
      );
      setShowFinishModal(false);
      showToast(
        hasHasilAlready
          ? "Sesi berhasil ditandai selesai dan dikirim ke Verifikator untuk persetujuan & penerbitan sertifikat!"
          : `Sesi ditandai selesai! Peserta kini diminta mengisi Hasil ${sessionCategory} sebelum diverifikasi oleh Verifikator.`,
      );
      loadSessionData();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal menandai sesi selesai. Pastikan Anda adalah Admin, Coach/Mentor/Consultant, atau Moderator pada sesi ini.",
      );
    } finally {
      setIsSubmittingFinish(false);
    }
  };

  const handleScheduleFinishSession = async (payload: {
    date: string;
    time: string;
    note: string;
    hasil?: {
      hasil_coaching: string;
      hasil_tindak_lanjut: string;
      hasil_dampak_kinerja: string;
    };
  }) => {
    if (!sessionId) return;
    setIsSubmittingFinish(true);
    try {
      const summaryParts = [
        `Jadwal penutupan & penyelesaian sesi pada ${payload.date} pukul ${payload.time} WIB.`,
      ];
      if (payload.note) {
        summaryParts.push(payload.note);
      }
      const created = await addMeeting(sessionId, {
        title: "Penutupan & Penyelesaian Sesi",
        scheduled_date: payload.date,
        meeting_type: "Daring",
        location: `Jadwal Penyelesaian (${payload.time} WIB)`,
        summary: summaryParts.join(" "),
        jp_collected: 2,
      });
      if (payload.hasil && payload.hasil.hasil_coaching.trim()) {
        await submitHasilCoaching(sessionId, payload.hasil);
      }
      const newEntry = mapApiMeetingToMeeting(created);
      setMeetings((prev) => [...prev, newEntry]);
      setShowFinishModal(false);
      showToast(
        `Jadwal penyelesaian (${payload.date} ${payload.time} WIB) & Hasil ${sessionCategory} berhasil disimpan!`,
      );
      loadSessionData();
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Gagal menjadwalkan penyelesaian sesi: ${err.message}`
          : "Gagal menjadwalkan penyelesaian sesi.",
      );
    } finally {
      setIsSubmittingFinish(false);
    }
  };

  const handleSubmitHasilCoaching = async (payload: {
    hasil_coaching: string;
    hasil_tindak_lanjut: string;
    hasil_dampak_kinerja: string;
  }) => {
    if (!sessionId) return;
    setIsSubmittingHasilCoaching(true);
    try {
      await submitHasilCoaching(sessionId, payload);
      setShowHasilCoachingModal(false);
      showToast(
        `Hasil ${sessionCategory} berhasil disimpan dan diteruskan kepada ${session?.atasan_nama || "Verifikator"} untuk diverifikasi!`,
      );
      loadSessionData();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : `Gagal menyimpan Hasil ${sessionCategory}.`,
      );
    } finally {
      setIsSubmittingHasilCoaching(false);
    }
  };

  const handleVerifikatorDecision = async (note: string) => {
    if (!sessionId || !verifikatorDecisionModal) return;
    setIsSubmittingVerifikatorDecision(true);
    try {
      if (verifikatorDecisionModal === "approve") {
        await updateSessionStatus(
          sessionId,
          "completed",
          note ||
            "Sesi disetujui oleh Verifikator dan sertifikat resmi diterbitkan",
        );
        setVerifikatorDecisionModal(null);
        showToast(
          "Sesi berhasil disetujui! Sertifikat resmi kini telah tersedia.",
        );
        loadSessionData();
      } else if (verifikatorDecisionModal === "return") {
        await updateSessionStatus(
          sessionId,
          "rejected",
          note ||
            "Sesi dikembalikan oleh Verifikator untuk perbaikan laporan pertemuan",
        );
        setVerifikatorDecisionModal(null);
        showToast(
          "Sesi dikembalikan untuk perbaikan. Peserta dapat memperbarui hasil/laporan dan mengajukan kembali.",
        );
        loadSessionData();
      } else {
        await updateSessionStatus(
          sessionId,
          "cancelled",
          note || "Sesi dibatalkan oleh Verifikator",
        );
        setVerifikatorDecisionModal(null);
        showToast("Sesi telah ditolak / dibatalkan.");
        setTimeout(() => router.push("/sesi"), 1500);
      }
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal memproses keputusan Verifikator.",
      );
    } finally {
      setIsSubmittingVerifikatorDecision(false);
    }
  };

  const handleCancelSession = async () => {
    if (!sessionId) return;
    try {
      await updateSessionStatus(sessionId, "cancelled", "Sesi dibatalkan");
      setShowCancelModal(false);
      showToast("Sesi telah dibatalkan.");
      setTimeout(() => router.push("/sesi"), 1500);
    } catch {
      showToast("Gagal membatalkan sesi. Silakan coba lagi.");
    }
  };

  const handleDeleteReport = async (meeting: Meeting, targetNip?: string) => {
    if (!sessionId) return;
    try {
      await deleteCatatanPertemuan(sessionId, String(meeting.id), targetNip);
      setSelectedMeetingDetail(null);
      showToast(`Laporan Pertemuan #${meeting.number} berhasil dihapus.`);
      loadSessionData();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal menghapus laporan pertemuan.",
      );
    }
  };

  const handleResubmitSession = async () => {
    if (!sessionId || isResubmittingSession) return;
    try {
      setIsResubmittingSession(true);
      await updateSession(sessionId, {});
      await loadSessionData();
      showToast(
        `Sesi berhasil diajukan ulang ke ${practitionerRole} untuk verifikasi kesediaan!`,
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Gagal mengajukan ulang sesi: ${err.message}`
          : "Gagal mengajukan ulang sesi.",
      );
    } finally {
      setIsResubmittingSession(false);
    }
  };

  const handleSetModerator = async (pesertaId: string | null) => {
    if (!sessionId) return;
    try {
      setIsUpdatingModerator(true);
      const prevMod = (session?.peserta_list || []).find((p) => p.is_moderator);
      const nextMod = pesertaId
        ? (session?.peserta_list || []).find((p) => p.id === pesertaId)
        : undefined;
      const updated = await setSessionModerator(sessionId, pesertaId);
      setSession(updated);
      if (pesertaId && prevMod && prevMod.id !== pesertaId) {
        showToast(
          `Moderator sesi dipindahkan ke ${nextMod?.nama || "peserta baru"}. Hak moderator ${prevMod.nama} pada sesi ini telah dicabut.`,
        );
      } else if (pesertaId) {
        showToast(
          `${nextMod?.nama || "Peserta"} ditunjuk sebagai Moderator sesi ini (maks. 1 moderator, khusus sesi ini).`,
        );
      } else {
        showToast(
          `Hak moderator ${prevMod ? prevMod.nama + " " : ""}pada sesi ini berhasil dicabut.`,
        );
      }
      loadSessionData();
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : "Gagal memperbarui moderator sesi.",
      );
    } finally {
      setIsUpdatingModerator(false);
    }
  };

  // Metrics (Aturan Resmi: 1 pertemuan = 2 JP, maks. 2 pertemuan/bulan = maks. 4 JP)
  const completedMeetings = meetings.filter(
    (m) => m.status === "lengkap",
  ).length;
  const totalMeetings = meetings.length;
  const jpEligibility = calculateMeetingJpEligibility(meetings);
  const collectedJp =
    meetings.length > 0
      ? jpEligibility.eligibleJp
      : Math.min(MAX_MONTHLY_JP_PER_PERSON, Math.max(0, session?.current_jp ?? 0));
  const targetJp = MAX_MONTHLY_JP_PER_PERSON;
  const progressPercent = Math.min(
    Math.round((collectedJp / targetJp) * 100),
    100,
  );

  const practitionerName =
    session?.practitioner?.full_name || "Rudi Santoso, M.M.";
  const practitionerRole =
    session?.type === "mentoring"
      ? "Mentor"
      : session?.type === "counseling"
        ? "Consultant"
        : "Coach";
  const sessionCategory =
    session?.type === "mentoring"
      ? "Mentoring"
      : session?.type === "counseling"
        ? "Counseling"
        : "Coaching";
  const practitionerInitials = practitionerName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  const verifikatorInitials = session?.atasan_nama?.trim()
    ? session.atasan_nama
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join("")
    : "V";

  const startDateFormatted = session?.created_at
    ? new Date(session.created_at).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "6 Jan 2025";

  // Check if current logged in user is a registered participant, designated practitioner, or verifikator
  const normalizeNip = (v?: string) =>
    v ? String(v).trim().replace(/\s+/g, "").toLowerCase() : "";

  const userNipClean = normalizeNip(currentUser?.nip);
  const userEmailClean = currentUser?.email
    ? String(currentUser.email).trim().toLowerCase()
    : "";
  const practitionerNipClean = normalizeNip(session?.practitioner?.nip);
  const atasanNipClean = normalizeNip(session?.atasan_nip);
  const clientAtasanNipClean = normalizeNip(
    session?.client?.atasan_langsung_nip,
  );

  const isAdmin =
    currentUser?.role === "admin" || currentUser?.role === "super_admin";

  // STRICT: Hanya peserta yang terdaftar di sesi ini (bukan Coach/Mentor/Consultant, bukan Verifikator, bukan Admin non-peserta)
  const sessionPesertas = session?.peserta_list || [];
  const isParticipant = Boolean(
    session &&
    (sessionPesertas.length > 0
      ? sessionPesertas.some((p) => {
          const pNip = normalizeNip(p.nip);
          const pEmail = p.email ? String(p.email).trim().toLowerCase() : "";
          return (
            (currentUser?.id && p.user_id && currentUser.id === p.user_id) ||
            (userNipClean && pNip && userNipClean === pNip) ||
            (userEmailClean && pEmail && userEmailClean === pEmail)
          );
        })
      : (currentUser?.id &&
          session.client_id &&
          currentUser.id === session.client_id) ||
        (userNipClean &&
          session.client?.nip &&
          userNipClean === normalizeNip(session.client.nip))),
  );

  const isPractitioner = Boolean(
    (currentUser?.id &&
      session?.practitioner_id &&
      currentUser.id === session.practitioner_id) ||
    (userNipClean &&
      practitionerNipClean &&
      userNipClean === practitionerNipClean) ||
    isAdmin,
  );

  // Moderator khusus pada sesi INI saja (is_moderator === true pada peserta_list sesi ini)
  const isSessionModerator = Boolean(
    session &&
    sessionPesertas.some((p) => {
      if (!p.is_moderator) return false;
      const pNip = normalizeNip(p.nip);
      const pEmail = p.email ? String(p.email).trim().toLowerCase() : "";
      return (
        (currentUser?.id && p.user_id && currentUser.id === p.user_id) ||
        (userNipClean && pNip && userNipClean === pNip) ||
        (userEmailClean && pEmail && userEmailClean === pEmail)
      );
    }),
  );

  // Yang dapat menambahkan jadwal pertemuan: Peserta terdaftar, Coach/Mentor/Consultant sesi ini, Moderator, atau Admin
  const canScheduleMeetings =
    isAdmin || isPractitioner || isParticipant || isSessionModerator;
  // Yang dapat menandai sesi selesai: Admin, Coach/Mentor/Consultant sesi ini, atau Moderator sesi ini
  const canFinishSession = isAdmin || isPractitioner || isSessionModerator;

  // STRICT: Hanya Verifikator (Atasan Langsung / Pejabat Penilai) yang ditetapkan pada sesi ini
  const isVerifikator = Boolean(
    (userNipClean && atasanNipClean && userNipClean === atasanNipClean) ||
    (userNipClean &&
      clientAtasanNipClean &&
      userNipClean === clientAtasanNipClean),
  );

  // Batal sesi hanya bisa dilakukan oleh Verifikator
  const canCancelSession = isVerifikator;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a] font-sans flex flex-col selection:bg-[#0a2540] selection:text-white">
      {/* 0. NAVBAR */}
      <AppNavbar />

      {/* 1. HERO HEADER (Judul di kiri, Aksi Sesi di kanan) */}
      <SesiDetailHero
        showActions={!loading && !error}
        copiedToken={copiedToken}
        onCopyToken={handleCopyToken}
        onResendNotification={handleResendNotification}
        onCancelSession={
          canCancelSession
            ? () => setVerifikatorDecisionModal("cancel")
            : undefined
        }
        onAcceptByPractitioner={
          isAwaitingPractitioner && isPractitioner
            ? () => setPractitionerVerifyModal("accept")
            : undefined
        }
        onDeclineByPractitioner={
          isAwaitingPractitioner && isPractitioner
            ? () => setPractitionerVerifyModal("decline")
            : undefined
        }
        onFinishSession={
          session?.status === "confirmed" && canFinishSession
            ? () => {
                setFinishModalMode("now");
                setShowFinishModal(true);
              }
            : undefined
        }
        onScheduleFinishSession={
          session?.status === "confirmed" && canFinishSession
            ? () => {
                setFinishModalMode("schedule");
                setShowFinishModal(true);
              }
            : undefined
        }
        onApproveSession={
          !isAwaitingPractitioner && !isDeclinedByPractitioner && isVerifikator
            ? () => setVerifikatorDecisionModal("approve")
            : undefined
        }
        onRejectSession={
          !isAwaitingPractitioner && !isDeclinedByPractitioner && isVerifikator
            ? () => setVerifikatorDecisionModal("return")
            : undefined
        }
        onEditSession={
          isAdmin &&
          (isDeclinedByPractitioner || session?.status === "cancelled")
            ? () => router.push(`/sesi/edit/${sessionId}`)
            : undefined
        }
        onResubmitSession={
          isAdmin &&
          (isDeclinedByPractitioner || session?.status === "cancelled")
            ? handleResubmitSession
            : undefined
        }
        isResubmitting={isResubmittingSession}
        isOngoing={session?.status === "confirmed"}
        isAwaitingPractitioner={isAwaitingPractitioner}
        isDeclined={isDeclinedByPractitioner}
        isCancelled={session?.status === "cancelled"}
        isPending={session?.status === "pending"}
        isCompleted={isSessionCompleted}
        isVerifikator={isVerifikator}
        token={session?.token}
        practitionerRole={practitionerRole}
        verifikatorName={session?.atasan_nama || "Atasan Langsung"}
        category={sessionCategory}
        sessionFormat={session?.session_format || "1-on-1"}
      />

      {/* 2. MAIN CONTENT */}
      <main className="flex-1 w-full mx-auto px-4 sm:px-8 lg:px-16 xl:px-24 pt-6 pb-12">
        {loading && (
          <div className="flex flex-col gap-4 animate-pulse">
            <div className="h-28 bg-white border border-[#e2e6eb] rounded-[10px]" />
            <div className="h-64 bg-white border border-[#e2e6eb] rounded-[10px]" />
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-[10px] p-4 flex items-start gap-3 mb-6">
            <svg
              className="size-5 text-red-500 shrink-0 mt-0.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-red-700">
                Gagal memuat detail sesi
              </p>
              <p className="text-xs text-red-600">{error}</p>
              <button
                type="button"
                onClick={loadSessionData}
                className="mt-1 text-xs font-semibold text-red-700 underline underline-offset-2 cursor-pointer w-fit"
              >
                Coba lagi
              </button>
            </div>
          </div>
        )}

        {!loading && !error && (
          <div className="flex flex-col gap-5">
            {/* TAB NAVIGATION: SESI | PERTEMUAN | DISKUSI | AKTIVITAS */}
            <div
              role="tablist"
              aria-label="Navigasi Detail Sesi"
              className="flex items-end justify-between flex-wrap gap-3 border-b border-[#e2e6eb]"
            >
              <div className="flex items-end flex-wrap gap-1">
                {/* 1. Tab Sesi */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "sesi"}
                  onClick={() => setActiveTab("sesi")}
                  className={`relative h-[42px] px-4 text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer rounded-t-[8px] shrink-0 ${
                    activeTab === "sesi"
                      ? "text-[#0a2540] bg-white border border-b-white border-[#e2e6eb] -mb-px"
                      : "text-[#64748b] hover:text-[#0f172a] hover:bg-slate-100/70"
                  }`}
                >
                  <svg
                    className="size-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  <span>Sesi</span>
                </button>

                {/* 2. Tab Pertemuan */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "pertemuan"}
                  onClick={() => setActiveTab("pertemuan")}
                  className={`relative h-[42px] px-4 text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer rounded-t-[8px] shrink-0 ${
                    activeTab === "pertemuan"
                      ? "text-[#0a2540] bg-white border border-b-white border-[#e2e6eb] -mb-px"
                      : "text-[#64748b] hover:text-[#0f172a] hover:bg-slate-100/70"
                  }`}
                >
                  <svg
                    className="size-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                  <span>Pertemuan &amp; Catatan</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none font-bold ${
                      activeTab === "pertemuan"
                        ? "bg-[#0a2540] text-white"
                        : "bg-slate-200/80 text-[#475569]"
                    }`}
                  >
                    {completedMeetings}/{totalMeetings}
                  </span>
                </button>

                {/* 3. Tab Diskusi */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "diskusi"}
                  onClick={() => setActiveTab("diskusi")}
                  className={`relative h-[42px] px-4 text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer rounded-t-[8px] shrink-0 ${
                    activeTab === "diskusi"
                      ? "text-[#0a2540] bg-white border border-b-white border-[#e2e6eb] -mb-px"
                      : "text-[#64748b] hover:text-[#0f172a] hover:bg-slate-100/70"
                  }`}
                >
                  <svg
                    className="size-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                    />
                  </svg>
                  <span>Diskusi</span>
                  <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                </button>

                {/* 4. Tab Aktivitas */}
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "aktivitas"}
                  onClick={() => setActiveTab("aktivitas")}
                  className={`relative h-[42px] px-4 text-[13.5px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer rounded-t-[8px] shrink-0 ${
                    activeTab === "aktivitas"
                      ? "text-[#0a2540] bg-white border border-b-white border-[#e2e6eb] -mb-px"
                      : "text-[#64748b] hover:text-[#0f172a] hover:bg-slate-100/70"
                  }`}
                >
                  <svg
                    className="size-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span>Aktivitas</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] leading-none font-bold ${
                      activeTab === "aktivitas"
                        ? "bg-[#0a2540] text-white"
                        : "bg-slate-200/80 text-[#475569]"
                    }`}
                  >
                    {session?.activity_logs?.length ?? 0}
                  </span>
                </button>
              </div>
            </div>

            {/* TAB 1: DETAIL SESI */}
            {activeTab === "sesi" && (
              <div className="flex flex-col gap-6">
                <SesiHeaderCard
                  collectedJp={collectedJp}
                  targetJp={targetJp}
                  completedMeetings={completedMeetings}
                  totalMeetings={totalMeetings}
                  progressPercent={progressPercent}
                  title={
                    session?.title ||
                    session?.topic ||
                    "Penguatan Kepemimpinan Pelayanan Publik"
                  }
                  description={session?.objective || undefined}
                  category={sessionCategory}
                  status={session?.status || "confirmed"}
                  statusLabel={
                    session?.status === "awaiting_practitioner"
                      ? "Menunggu Verifikasi"
                      : session?.status === "declined"
                        ? "Ditolak"
                        : session?.status === "awaiting_participant_result"
                          ? `Menunggu Hasil ${sessionCategory}`
                          : session?.status === "completed"
                            ? "Selesai & Disetujui"
                            : session?.status === "rejected"
                              ? "Dikembalikan"
                              : session?.status === "cancelled"
                                ? "Dibatalkan"
                                : session?.status === "pending"
                                  ? "Menunggu Persetujuan Verifikator"
                                  : "Berlangsung"
                  }
                  practitionerName={practitionerName}
                  practitionerRole={practitionerRole}
                  startDate={startDateFormatted}
                  sessionFormat={session?.session_format}
                />

                {/* KARTU KETERANGAN STATUS SESI */}
                {(() => {
                  const st = session?.status || "confirmed";
                  const verifName =
                    session?.atasan_nama?.trim() || "Atasan Langsung";
                  const pracDecider =
                    session?.practitioner_decided_by?.trim() ||
                    practitionerName;

                  type StatusCardConfig = {
                    title: string;
                    description: string;
                    noteLabel?: string;
                    note?: string;
                    wrapperClass: string;
                    iconBgClass: string;
                    noteBoxClass: string;
                    Icon: typeof Clock;
                  };

                  let cfg: StatusCardConfig;
                  if (st === "awaiting_practitioner") {
                    cfg = {
                      title: `Menunggu Konfirmasi ${practitionerRole}`,
                      description: `Pengajuan sesi sedang menunggu konfirmasi kesediaan dari ${practitionerRole} (${practitionerName}) — diterima atau ditolak dengan catatan — sebelum sesi dapat dilaksanakan.`,
                      wrapperClass:
                        "bg-amber-50/85 border-amber-200 text-amber-950",
                      iconBgClass: "bg-amber-500 text-white",
                      noteBoxClass:
                        "bg-white/80 border-amber-200 text-amber-900",
                      Icon: Clock,
                    };
                  } else if (st === "declined") {
                    cfg = {
                      title: `Sesi Ditolak oleh ${practitionerRole}`,
                      description: isAdmin
                        ? `Pengajuan sesi ditolak oleh ${pracDecider}. Anda dapat menggunakan tombol Edit di atas untuk memperbarui data sesi dan mengajukannya kembali.`
                        : `Pengajuan sesi ditolak oleh ${pracDecider}. Admin dapat memperbarui data sesi dan mengajukannya kembali ke pendamping.`,
                      noteLabel: `Catatan Penolakan (${pracDecider})`,
                      note: session?.practitioner_note?.trim() || undefined,
                      wrapperClass: "bg-red-50/85 border-red-200 text-red-950",
                      iconBgClass: "bg-red-600 text-white",
                      noteBoxClass: "bg-white/85 border-red-200 text-red-900",
                      Icon: XCircle,
                    };
                  } else if (st === "awaiting_participant_result") {
                    cfg = {
                      title: `Menunggu Pengisian Hasil ${sessionCategory} Peserta`,
                      description: `Pelaksanaan sesi telah selesai. Peserta wajib mengisi Hasil ${sessionCategory} terlebih dahulu sebelum diteruskan ke Verifikator (${verifName}) untuk persetujuan dan penerbitan sertifikat.`,
                      wrapperClass:
                        "bg-amber-50/85 border-amber-200 text-amber-950",
                      iconBgClass: "bg-amber-500 text-white",
                      noteBoxClass:
                        "bg-white/80 border-amber-200 text-amber-900",
                      Icon: ClipboardList,
                    };
                  } else if (st === "pending") {
                    cfg = {
                      title: "Menunggu Persetujuan Verifikator",
                      description: `Sesi dan laporan telah diajukan ke Verifikator (${verifName}). Menunggu verifikasi dan persetujuan untuk menyelesaikan sesi serta menerbitkan sertifikat.`,
                      wrapperClass:
                        "bg-blue-50/85 border-blue-200 text-blue-950",
                      iconBgClass: "bg-blue-600 text-white",
                      noteBoxClass: "bg-white/85 border-blue-200 text-blue-900",
                      Icon: Hourglass,
                    };
                  } else if (st === "rejected") {
                    const latestReturnLog = (session?.activity_logs || []).find(
                      (l) =>
                        l.action?.toLowerCase().includes("reject") ||
                        l.description?.toLowerCase().includes("dikembalikan"),
                    );
                    cfg = {
                      title: "Sesi Dikembalikan oleh Verifikator",
                      description: `Verifikator (${verifName}) mengembalikan sesi ini untuk dilengkapi atau diperbaiki oleh Peserta/Pendamping sebelum diajukan kembali.`,
                      noteLabel: `Catatan Pengembalian (${verifName})`,
                      note:
                        session?.alert_text?.trim() ||
                        latestReturnLog?.description?.trim() ||
                        undefined,
                      wrapperClass:
                        "bg-amber-50/90 border-amber-300 text-amber-950",
                      iconBgClass: "bg-amber-600 text-white",
                      noteBoxClass:
                        "bg-white/85 border-amber-200 text-amber-900",
                      Icon: AlertTriangle,
                    };
                  } else if (st === "completed") {
                    cfg = {
                      title: "Sesi Selesai & Disetujui Verifikator",
                      description: `Seluruh rangkaian sesi telah selesai dan disetujui oleh Verifikator (${verifName}). Sertifikat resmi telah diterbitkan dan dapat diunduh.`,
                      wrapperClass:
                        "bg-emerald-50/80 border-emerald-200 text-emerald-950",
                      iconBgClass: "bg-emerald-600 text-white",
                      noteBoxClass:
                        "bg-white/85 border-emerald-200 text-emerald-900",
                      Icon: CheckCircle2,
                    };
                  } else if (st === "cancelled") {
                    const latestCancelLog = (session?.activity_logs || []).find(
                      (l) =>
                        l.action?.toLowerCase().includes("cancel") ||
                        l.description?.toLowerCase().includes("dibatalkan"),
                    );
                    cfg = {
                      title: "Sesi Dibatalkan",
                      description: isAdmin
                        ? "Sesi ini telah dibatalkan. Coach/Mentor/Consultant dan Peserta tidak dapat lagi mengubah sesi ini. Anda sebagai Admin dapat menggunakan tombol Edit atau Ajukan Ulang di atas untuk mengaktifkan kembali pengajuan."
                        : "Sesi ini telah dibatalkan. Coach/Mentor/Consultant maupun Peserta tidak dapat lagi mengubah atau mengedit sesi ini — diperlukan Admin untuk mengubah dan mengajukannya ulang.",
                      noteLabel: "Catatan Pembatalan",
                      note:
                        session?.alert_text?.trim() ||
                        latestCancelLog?.description?.trim() ||
                        undefined,
                      wrapperClass:
                        "bg-slate-100/90 border-slate-200 text-slate-900",
                      iconBgClass: "bg-slate-500 text-white",
                      noteBoxClass:
                        "bg-white/85 border-slate-200 text-slate-700",
                      Icon: Ban,
                    };
                  } else {
                    cfg = {
                      title: "Sesi Sedang Berlangsung",
                      description: `Sesi telah disetujui oleh ${practitionerRole}. Peserta dan ${practitionerRole} dapat menjadwalkan pertemuan serta mencatat progres pengembangan (+2 JP per pertemuan).`,
                      noteLabel: `Catatan ${pracDecider}`,
                      note: session?.practitioner_note?.trim() || undefined,
                      wrapperClass:
                        "bg-emerald-50/75 border-emerald-200 text-emerald-950",
                      iconBgClass: "bg-emerald-600 text-white",
                      noteBoxClass:
                        "bg-white/85 border-emerald-200 text-emerald-900",
                      Icon: PlayCircle,
                    };
                  }

                  const StatusIcon = cfg.Icon;
                  return (
                    <section
                      aria-label="Keterangan Status Sesi"
                      className={`rounded-[10px] p-4 border shadow-2xs flex flex-col gap-2.5 ${cfg.wrapperClass}`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`size-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${cfg.iconBgClass}`}
                        >
                          <StatusIcon className="size-4" strokeWidth={2.2} />
                        </div>
                        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                          <h4 className="text-[13px] font-bold leading-snug">
                            {cfg.title}
                          </h4>
                          <p className="text-[12px] leading-relaxed opacity-90">
                            {cfg.description}
                          </p>
                        </div>
                      </div>
                      {cfg.note && (
                        <div
                          className={`rounded-[8px] border px-3 py-2 text-[12px] leading-relaxed ${cfg.noteBoxClass}`}
                        >
                          {cfg.noteLabel && (
                            <span className="font-semibold mr-1.5">
                              {cfg.noteLabel}:
                            </span>
                          )}
                          <span>&ldquo;{cfg.note}&rdquo;</span>
                        </div>
                      )}
                    </section>
                  );
                })()}

                {/* KARTU HASIL COACHING PESERTA (Wajib diisi peserta saat sesi selesai & ditinjau Verifikator) */}
                {(isAwaitingParticipantResult ||
                  Boolean(session?.hasil_coaching?.trim())) && (
                  <section
                    aria-label="Hasil Coaching Peserta"
                    className={`rounded-[10px] p-4 sm:p-5 border shadow-2xs flex flex-col gap-3 ${
                      isAwaitingParticipantResult &&
                      !session?.hasil_coaching?.trim()
                        ? "bg-amber-50/90 border-amber-300 text-amber-950"
                        : "bg-white border-emerald-200 text-[#0f172a]"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`size-9 rounded-lg flex items-center justify-center shrink-0 text-white ${
                            isAwaitingParticipantResult &&
                            !session?.hasil_coaching?.trim()
                              ? "bg-amber-500"
                              : "bg-emerald-600"
                          }`}
                        >
                          <svg
                            className="size-4.5"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-[13.5px] font-bold">
                              Hasil {sessionCategory} Peserta
                            </h4>
                          </div>
                          <p className="text-[12px] text-slate-600 leading-relaxed">
                            {isAwaitingParticipantResult &&
                            !session?.hasil_coaching?.trim()
                              ? `Sesi telah selesai dilaksanakan. Peserta diharuskan mengisi Hasil ${sessionCategory} agar sesi dapat diteruskan kepada ${session?.atasan_nama || "Verifikator"} untuk diverifikasi dan diterbitkan sertifikat.`
                              : `Diisi oleh ${session?.hasil_submitted_by || session?.client?.full_name || "Peserta"}${session?.hasil_submitted_nip ? ` (NIP. ${session.hasil_submitted_nip})` : ""} — bahan tinjauan ${session?.atasan_nama || "Verifikator"}.`}
                          </p>
                        </div>
                      </div>

                      {(isParticipant ||
                        isPractitioner ||
                        isSessionModerator ||
                        isAdmin) &&
                        !isSessionCompleted &&
                        !isPendingApproval &&
                        !isDeclinedByPractitioner &&
                        session?.status !== "cancelled" && (
                          <button
                            type="button"
                            onClick={() => setShowHasilCoachingModal(true)}
                            className="h-9 px-4 rounded-lg bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-center shadow-xs"
                          >
                            <span>
                              {session?.hasil_coaching?.trim()
                                ? `Perbarui Hasil ${sessionCategory}`
                                : `Isi Hasil ${sessionCategory}`}
                            </span>
                          </button>
                        )}
                    </div>

                    {session?.hasil_coaching?.trim() && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-[12px]">
                        <div className="bg-slate-50 rounded-lg p-3 border border-slate-200/70">
                          <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Ringkasan Hasil &amp; Capaian
                          </div>
                          <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                            {session.hasil_coaching}
                          </p>
                        </div>
                        {session.hasil_tindak_lanjut?.trim() && (
                          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200/70">
                            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                              Rencana Tindak Lanjut
                            </div>
                            <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                              {session.hasil_tindak_lanjut}
                            </p>
                          </div>
                        )}
                        {session.hasil_dampak_kinerja?.trim() && (
                          <div className="bg-slate-50 rounded-lg p-3 border border-slate-200/70">
                            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                              Dampak terhadap Kinerja
                            </div>
                            <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                              {session.hasil_dampak_kinerja}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}

                {/* Ringkasan Verifikator, Pendamping & Token Pairing */}
                <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-white border border-[#e2e6eb] rounded-[10px] p-4 shadow-xs flex items-start gap-3">
                    <div
                      className="size-9 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
                      style={{
                        background:
                          "linear-gradient(135deg, rgb(10, 37, 64) 0%, rgb(19, 57, 107) 100%)",
                      }}
                    >
                      {practitionerInitials}
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5 flex-1">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b]">
                        {practitionerRole}
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#0f172a] truncate">
                        {practitionerName}
                      </span>
                      <span className="text-[11.5px] text-[#64748b] font-mono truncate">
                        NIP: {session?.practitioner?.nip || "-"}
                      </span>
                      {(() => {
                        const practCert = isSessionCompleted
                          ? sessionCertificates.find(
                              (c) =>
                                (c.recipient_role &&
                                  c.recipient_role !== "peserta") ||
                                (session?.practitioner?.nip &&
                                  normalizeNip(c.peserta_nip) ===
                                    normalizeNip(session.practitioner.nip)),
                            )
                          : undefined;
                        const practJp =
                          isSessionCompleted && sessionCertificates.length > 0
                            ? (practCert?.jp_earned ?? 0)
                            : typeof session?.practitioner_current_jp ===
                                "number"
                              ? Math.min(4, Math.max(0, session.practitioner_current_jp))
                              : collectedJp;
                        const isPractQuotaFull =
                          completedMeetings > 0 && practJp === 0;
                        return (
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-[#067647] border border-emerald-200">
                              Perolehan JP: {practJp} / 4 JP
                            </span>
                            {isPractQuotaFull && (
                              <span className="text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full">
                                Kuota 4 JP/bln penuh
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                  <div className="bg-white border border-[#e2e6eb] rounded-[10px] p-4 shadow-xs flex items-start gap-3">
                    <div className="size-9 rounded-full flex items-center justify-center bg-emerald-600 text-white font-bold text-xs shrink-0">
                      {verifikatorInitials}
                    </div>
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b]">
                        Verifikator
                      </span>
                      <span className="text-[13.5px] font-semibold text-[#0f172a] truncate">
                        {session?.atasan_nama || "Belum ditentukan"}
                      </span>
                      <span className="text-[11.5px] text-[#64748b] font-mono truncate">
                        NIP: {session?.atasan_nip || "-"}
                      </span>
                    </div>
                  </div>

                  <div className="bg-white border border-[#e2e6eb] rounded-[10px] p-4 shadow-xs flex items-center justify-between gap-3">
                    <div className="min-w-0 flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b]">
                        Token Pairing Sesi
                      </span>
                      <span className="font-mono font-bold text-[15px] text-[#0a2540] tracking-[1.5px]">
                        {session?.token || "-"}
                      </span>
                    </div>
                    {session?.token && (
                      <button
                        type="button"
                        onClick={handleCopyToken}
                        className="h-8 px-3 rounded-lg bg-[#f8fafc] border border-[#e2e6eb] hover:bg-slate-100 text-xs font-semibold text-[#0a2540] cursor-pointer shrink-0"
                      >
                        {copiedToken ? "Tersalin ✓" : "Salin"}
                      </button>
                    )}
                  </div>
                </section>

                <PesertaSesiCard
                  session={session}
                  canManageModerator={
                    isPractitioner &&
                    !isSessionCompleted &&
                    !isDeclinedByPractitioner
                  }
                  practitionerRole={practitionerRole}
                  isUpdatingModerator={isUpdatingModerator}
                  onSetModerator={handleSetModerator}
                  sessionCertificates={sessionCertificates}
                  myJpSummary={myJpSummary}
                />

                {isSessionCompleted && sessionCertificates.length === 0 && (
                  <section
                    aria-label="Informasi Sertifikat Tidak Diterbitkan"
                    className="bg-amber-50/70 border border-amber-200 rounded-[10px] p-4 shadow-2xs"
                  >
                    <h3 className="text-[13px] font-bold text-amber-950">
                      Sertifikat Tidak Diterbitkan (Kuota 4 JP/Bulan Sudah Terpenuhi)
                    </h3>
                    <p className="text-[11.5px] text-amber-900 mt-1 leading-relaxed">
                      Sesi ini telah disetujui oleh Verifikator, namun sertifikat tidak diterbitkan
                      karena seluruh peserta maupun {practitionerRole} telah mencapai batas maksimal{" "}
                      <strong>4 JP per orang pada bulan persetujuan</strong> dari sesi lain.
                    </p>
                  </section>
                )}

                {isSessionCompleted && sessionCertificates.length > 0 && (
                  <section
                    aria-label="Sertifikat Unik Per Peserta"
                    className="bg-white border border-emerald-200 rounded-[10px] overflow-hidden shadow-xs"
                  >
                    <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-200/80 flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h3 className="text-[13.5px] font-bold text-emerald-950">
                          Sertifikat Unik Peserta (Barcode Tracking)
                        </h3>
                        <p className="text-[11.5px] text-emerald-800">
                          Setiap peserta serta {practitionerRole} memiliki nomor
                          sertifikat, QR Code, dan Barcode unik yang dapat
                          dipindai untuk tracking keaslian.
                        </p>
                      </div>
                      <Link
                        href="/sertifikat"
                        className="h-8 px-3 rounded-lg bg-[#067647] hover:bg-[#05603a] text-white text-xs font-semibold inline-flex items-center"
                      >
                        Buka Portal Sertifikat →
                      </Link>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {sessionCertificates.map((cert) => {
                        const verifyPath = `/verify/${encodeURIComponent(cert.certificate_code)}`;
                        const verifyUrl =
                          typeof window !== "undefined" &&
                          window.location?.origin
                            ? `${window.location.origin}${verifyPath}`
                            : `https://cmc.dephub.go.id${verifyPath}`;
                        return (
                          <div
                            key={cert.id}
                            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div className="flex flex-col gap-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[13px] font-bold text-[#0f172a]">
                                  {cert.peserta_nama}
                                </span>
                                {cert.recipient_role &&
                                cert.recipient_role !== "peserta" ? (
                                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-800 text-[10.5px] font-bold capitalize">
                                    {cert.recipient_role}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[10.5px] font-semibold">
                                    Peserta
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold">
                                  {cert.jp_earned} JP
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10.5px] font-medium">
                                  Dipindai {cert.scan_count}x
                                </span>
                              </div>
                              <span className="text-[11.5px] font-mono text-slate-500">
                                NIP. {cert.peserta_nip} · No.{" "}
                                {cert.certificate_number}
                              </span>
                              <Link
                                href={verifyPath}
                                target="_blank"
                                className="text-[11.5px] font-semibold text-[#0a2540] hover:underline w-fit mt-0.5"
                              >
                                Buka Halaman Tracking Verifikasi (
                                {cert.certificate_code}) ↗
                              </Link>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <Link
                                href={verifyPath}
                                target="_blank"
                                title="Scan / Klik QR Verifikasi"
                                className="p-1 bg-white border border-slate-200 rounded-md hover:border-[#0a2540]"
                              >
                                <CertificateQRCode
                                  value={verifyUrl}
                                  size={56}
                                />
                              </Link>
                              <CertificateCode128
                                value={cert.certificate_code}
                                height={28}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* TAB 2: PERTEMUAN */}
            {activeTab === "pertemuan" && (
              <div className="flex flex-col gap-5">
                <MeetingListSection
                  sessionId={sessionId}
                  session={session}
                  currentUserNip={currentUser?.nip}
                  onRefreshSession={loadSessionData}
                  onToast={showToast}
                  meetings={meetings}
                  filledMeetings={completedMeetings}
                  totalMeetings={totalMeetings}
                  isVerified={isSessionEditable}
                  isCompleted={isSessionCompleted}
                  isParticipant={isParticipant}
                  isPractitioner={isPractitioner}
                  isAdmin={isAdmin}
                  isSessionModerator={isSessionModerator}
                  canScheduleMeeting={canScheduleMeetings}
                  canFinishSession={canFinishSession}
                  practitionerRole={practitionerRole}
                  sessionStatus={session?.status}
                  verifikatorName={session?.atasan_nama || "Atasan Langsung"}
                  myJpSummary={myJpSummary}
                  onDeleteDraft={handleDeleteDraft}
                  onDeleteOwnReport={(m) => handleDeleteReport(m)}
                  onEditMeeting={isAdmin ? handleOpenEditMeeting : undefined}
                  onOpenAddMeeting={() => {
                    if (isSessionCompleted) {
                      showToast(
                        "Sesi ini sudah selesai dan disetujui sehingga tidak dapat menambah pertemuan baru.",
                      );
                      return;
                    }
                    if (!isSessionEditable) {
                      showToast(
                        isAwaitingPractitioner
                          ? `Sesi masih menunggu verifikasi kesediaan ${practitionerRole} sebelum pertemuan dapat dijadwalkan.`
                          : isDeclinedByPractitioner
                            ? `Sesi ini ditolak oleh ${practitionerRole} sehingga pertemuan tidak dapat dibuat.`
                            : "Sesi sedang menunggu persetujuan Verifikator sehingga penambahan pertemuan dikunci sementara.",
                      );
                      return;
                    }
                    if (!canScheduleMeetings) {
                      showToast(
                        "Hanya Peserta terdaftar, Coach / Mentor / Consultant pada sesi ini, atau Admin yang dapat menambahkan pertemuan.",
                      );
                      return;
                    }
                    setEditingMeeting(null);
                    setNewMeetingTitle("");
                    setNewMeetingDate("");
                    setNewMeetingType("Luring");
                    setNewMeetingLocation("");
                    setNewMeetingSummary("");
                    setShowAddMeetingModal(true);
                  }}
                  onOpenFinishModal={() => {
                    if (!canFinishSession) {
                      showToast(
                        `Hanya Admin, ${practitionerRole}, atau Moderator sesi ini yang dapat menandai sesi selesai.`,
                      );
                      return;
                    }
                    setShowFinishModal(true);
                  }}
                />
              </div>
            )}

            {/* TAB 3: DISKUSI / LIVE CHAT REAL-TIME */}
            {activeTab === "diskusi" && (
              <div className="flex flex-col gap-5">
                <SessionLiveChatCard
                  sessionId={sessionId}
                  currentUserId={currentUser?.id}
                  currentUserName={currentUser?.full_name}
                  sessionStatus={session?.status}
                  currentUserRoleLabel={
                    isAdmin
                      ? "Admin"
                      : isPractitioner
                        ? practitionerRole
                        : isVerifikator
                          ? "Verifikator"
                          : isSessionModerator
                            ? "Moderator"
                            : "Peserta"
                  }
                  practitionerRole={practitionerRole}
                />
              </div>
            )}

            {/* TAB 4: AKTIVITAS (TIMELINE & LOG AKTIVITAS) */}
            {activeTab === "aktivitas" && (
              <div className="flex flex-col gap-5">
                {/* TIMELINE TAHAPAN SESI */}
                <section
                  aria-label="Timeline Tahapan Sesi"
                  className="bg-white border border-[#e2e6eb] rounded-[10px] p-5 shadow-xs"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#eef1f5]">
                    <div>
                      <h3 className="text-[14px] font-bold text-[#0f172a]">
                        Timeline Tahapan Sesi
                      </h3>
                      <p className="text-[11.5px] text-[#64748b]">
                        Ringkasan progres alur sesi mulai dari pengajuan,
                        verifikasi {practitionerRole}, pelaksanaan, hingga
                        penerbitan sertifikat.
                      </p>
                    </div>
                  </div>

                  {(() => {
                    const isCancelled = session?.status === "cancelled";
                    const isRejected = session?.status === "rejected";
                    const hasMeetings = totalMeetings > 0;
                    const hasReports = completedMeetings > 0;
                    const isWaitingVerification = session?.status === "pending";
                    const isApproved = session?.status === "completed";
                    const isPractitionerAccepted =
                      !isAwaitingPractitioner &&
                      !isDeclinedByPractitioner &&
                      (session?.practitioner_decision === "accepted" ||
                        session?.status === "confirmed" ||
                        session?.status === "awaiting_participant_result" ||
                        session?.status === "pending" ||
                        session?.status === "completed" ||
                        session?.status === "rejected");
                    const hasHasilCoaching = Boolean(
                      session?.hasil_coaching?.trim(),
                    );
                    const practitionerDecider =
                      session?.practitioner_decided_by || practitionerName;
                    const practitionerNotePreview = session?.practitioner_note
                      ? session.practitioner_note.length > 72
                        ? `${session.practitioner_note.slice(0, 72)}…`
                        : session.practitioner_note
                      : "";

                    const stages: {
                      key: string;
                      title: string;
                      desc: string;
                      done: boolean;
                      active: boolean;
                      failed?: boolean;
                    }[] = [
                      {
                        key: "created",
                        title: "Pembuatan Sesi",
                        desc: `Diajukan pada ${startDateFormatted}`,
                        done: true,
                        active: false,
                      },
                      {
                        key: "practitioner_verification",
                        title: `Verifikasi ${practitionerRole}`,
                        desc: isAwaitingPractitioner
                          ? `Menunggu verifikasi kesediaan dari ${practitionerName}`
                          : isDeclinedByPractitioner
                            ? `Ditolak oleh ${practitionerDecider}${practitionerNotePreview ? ` — "${practitionerNotePreview}"` : ""}`
                            : isPractitionerAccepted
                              ? `Diterima oleh ${practitionerDecider}${practitionerNotePreview ? ` — "${practitionerNotePreview}"` : ""}`
                              : isCancelled
                                ? "Dibatalkan sebelum verifikasi"
                                : `Verifikasi ${practitionerRole}`,
                        done: isPractitionerAccepted,
                        active: isAwaitingPractitioner,
                        failed: isDeclinedByPractitioner,
                      },
                      {
                        key: "meetings",
                        title: "Pelaksanaan & Pertemuan",
                        desc: isAwaitingPractitioner
                          ? `Menunggu sesi diterima ${practitionerRole}`
                          : isDeclinedByPractitioner
                            ? "Tidak dilaksanakan (pengajuan ditolak)"
                            : hasMeetings
                              ? `${totalMeetings} jadwal pertemuan tercatat`
                              : isCancelled
                                ? "Sesi dibatalkan"
                                : "Menunggu jadwal pertemuan",
                        done:
                          isPractitionerAccepted &&
                          (hasMeetings || isWaitingVerification || isApproved),
                        active:
                          isPractitionerAccepted &&
                          !hasMeetings &&
                          !isWaitingVerification &&
                          !isApproved &&
                          !isCancelled,
                      },
                      {
                        key: "reports",
                        title: `Hasil ${sessionCategory} Peserta`,
                        desc: isAwaitingPractitioner
                          ? "Menunggu pelaksanaan pertemuan"
                          : isDeclinedByPractitioner
                            ? "Tidak dilaksanakan"
                            : isAwaitingParticipantResult && !hasHasilCoaching
                              ? `Wajib diisi peserta sebelum diteruskan ke Verifikator`
                              : hasHasilCoaching
                                ? `Hasil ${sessionCategory} telah diisi oleh ${session?.hasil_submitted_by || "Peserta"}`
                                : hasReports
                                  ? `${completedMeetings} pertemuan tercatat · menunggu pengisian hasil akhir`
                                  : `Diisi peserta setelah sesi selesai`,
                        done:
                          isPractitionerAccepted &&
                          (hasHasilCoaching ||
                            isWaitingVerification ||
                            isApproved),
                        active:
                          isPractitionerAccepted &&
                          isAwaitingParticipantResult &&
                          !hasHasilCoaching &&
                          !isApproved &&
                          !isCancelled,
                      },
                      {
                        key: "verification",
                        title: "Pemeriksaan Verifikator",
                        desc: isDeclinedByPractitioner
                          ? "Ditutup karena pengajuan ditolak"
                          : isApproved
                            ? `Disetujui oleh ${session?.atasan_nama || "Verifikator"}`
                            : isWaitingVerification
                              ? `Menunggu persetujuan ${session?.atasan_nama || "Verifikator"}`
                              : isRejected
                                ? "Dikembalikan untuk perbaikan"
                                : isCancelled
                                  ? "Sesi dibatalkan"
                                  : "Belum diajukan ke Verifikator",
                        done: isApproved,
                        active: isWaitingVerification || isRejected,
                        failed: isCancelled,
                      },
                      {
                        key: "certificate",
                        title: "Selesai & Sertifikat",
                        desc: isDeclinedByPractitioner
                          ? "Sertifikat tidak diterbitkan"
                          : isApproved
                            ? "Sertifikat tersedia untuk diunduh"
                            : "Terbit setelah disetujui Verifikator",
                        done: isApproved,
                        active: false,
                      },
                    ];

                    return (
                      <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 pt-4">
                        {stages.map((st, idx) => (
                          <li
                            key={st.key}
                            className={`rounded-[8px] border p-3 flex flex-col gap-1.5 transition-colors ${
                              st.failed
                                ? "bg-red-50/70 border-red-200"
                                : st.done
                                  ? "bg-emerald-50/50 border-emerald-200"
                                  : st.active
                                    ? "bg-amber-50/60 border-amber-300"
                                    : "bg-[#f8fafc] border-[#e2e6eb]"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className={`size-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                                  st.failed
                                    ? "bg-red-600 text-white"
                                    : st.done
                                      ? "bg-emerald-600 text-white"
                                      : st.active
                                        ? "bg-amber-500 text-white"
                                        : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                {st.failed ? "✕" : st.done ? "✓" : idx + 1}
                              </span>
                              <span
                                className={`text-[12px] font-bold leading-tight ${
                                  st.failed ? "text-red-800" : "text-[#0f172a]"
                                }`}
                              >
                                {st.title}
                              </span>
                            </div>
                            <p
                              className={`text-[11px] leading-snug pl-7 ${
                                st.failed ? "text-red-700" : "text-[#64748b]"
                              }`}
                            >
                              {st.desc}
                            </p>
                          </li>
                        ))}
                      </ol>
                    );
                  })()}
                </section>

                {/* LOG AKTIVITAS SESI LENGKAP */}
                <SessionActivityLogSection
                  session={session}
                  activities={activityLogs ?? session?.activity_logs}
                  defaultExpanded
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* 3. MODALS (Lazy-mounted only when opened) */}
      {selectedMeetingDetail && (
        <MeetingDetailModal
          meeting={selectedMeetingDetail}
          onClose={() => setSelectedMeetingDetail(null)}
          sessionId={sessionId}
          isParticipant={isParticipant}
          isPractitioner={isPractitioner}
          isSessionModerator={isSessionModerator}
          isAdmin={isAdmin}
          currentUserNip={currentUser?.nip}
          canEditMeeting={isSessionEditable}
          onDeleteReport={handleDeleteReport}
        />
      )}

      {showAddMeetingModal && (
        <AddMeetingModal
          isOpen={showAddMeetingModal}
          meetingCount={meetings.length}
          existingDates={meetings.map((m) => m.dateStr)}
          isVerified={isSessionEditable}
          isCompleted={isSessionCompleted}
          isEditMode={Boolean(editingMeeting)}
          editMeetingNumber={editingMeeting?.number}
          employeeMonthlyJp={myJpSummary?.monthly_jp ?? 0}
          employeeMonthlyMaxJp={myJpSummary?.max_monthly_jp ?? 4}
          onClose={() => {
            setShowAddMeetingModal(false);
            setEditingMeeting(null);
          }}
          onSubmit={handleCreateMeeting}
          title={newMeetingTitle}
          setTitle={setNewMeetingTitle}
          date={newMeetingDate}
          setDate={setNewMeetingDate}
          type={newMeetingType}
          setType={setNewMeetingType}
          location={newMeetingLocation}
          setLocation={setNewMeetingLocation}
          summary={newMeetingSummary}
          setSummary={setNewMeetingSummary}
        />
      )}

      {showEditSessionModal && (
        <EditSessionModal
          isOpen={showEditSessionModal}
          session={session}
          isSubmitting={isSubmittingSessionEdit}
          onClose={() => setShowEditSessionModal(false)}
          onSubmit={handleUpdateSession}
        />
      )}

      {showFinishModal && (
        <FinishSessionModal
          isOpen={showFinishModal}
          onClose={() => setShowFinishModal(false)}
          onConfirm={handleFinishSession}
          onScheduleFinish={handleScheduleFinishSession}
          initialMode={finishModalMode}
          isSubmitting={isSubmittingFinish}
          practitionerRole={
            isSessionModerator && !isPractitioner
              ? "Moderator Sesi"
              : isAdmin && !isPractitioner
                ? "Admin"
                : practitionerRole
          }
          sessionCategory={sessionCategory}
          verifikatorName={
            session?.atasan_nama || "Verifikator (Atasan Langsung)"
          }
          initialHasil={session?.hasil_coaching || ""}
          initialTindakLanjut={session?.hasil_tindak_lanjut || ""}
          initialDampakKinerja={session?.hasil_dampak_kinerja || ""}
        />
      )}

      {practitionerVerifyModal && (
        <PractitionerVerificationModal
          isOpen={Boolean(practitionerVerifyModal)}
          mode={practitionerVerifyModal}
          practitionerRole={practitionerRole}
          sessionTitle={session?.title || session?.topic}
          isSubmitting={isSubmittingPractitionerDecision}
          onClose={() => setPractitionerVerifyModal(null)}
          onConfirm={handlePractitionerDecision}
        />
      )}

      {showHasilCoachingModal && (
        <HasilCoachingModal
          isOpen={showHasilCoachingModal}
          sessionCategory={sessionCategory}
          sessionTitle={session?.title || session?.topic}
          verifikatorName={
            session?.atasan_nama || "Verifikator (Atasan Langsung)"
          }
          initialHasil={session?.hasil_coaching}
          initialTindakLanjut={session?.hasil_tindak_lanjut}
          initialDampakKinerja={session?.hasil_dampak_kinerja}
          isSubmitting={isSubmittingHasilCoaching}
          onClose={() => setShowHasilCoachingModal(false)}
          onSubmit={handleSubmitHasilCoaching}
        />
      )}

      {verifikatorDecisionModal && (
        <VerifikatorDecisionModal
          isOpen={Boolean(verifikatorDecisionModal)}
          mode={verifikatorDecisionModal}
          isPending={session?.status === "pending"}
          sessionTitle={session?.title || session?.topic}
          isSubmitting={isSubmittingVerifikatorDecision}
          onClose={() => setVerifikatorDecisionModal(null)}
          onConfirm={handleVerifikatorDecision}
        />
      )}

      {showCancelModal && (
        <CancelSessionModal
          isOpen={showCancelModal}
          onClose={() => setShowCancelModal(false)}
          onConfirm={handleCancelSession}
        />
      )}

      {/* 4. TOAST NOTIFICATION */}
      <SesiToast message={toastMessage} />

      {/* 5. FOOTER */}
      <AppFooter onShowToast={showToast} />
    </div>
  );
}
