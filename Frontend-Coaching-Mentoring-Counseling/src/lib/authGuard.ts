/**
 * Authorization Utilities for Role-Based Access Control (RBAC)
 */

export function isSuperAdminOrAdmin(role?: string | null): boolean {
  if (!role) return false;
  const normalized = role.toLowerCase().replace(/[-_\s]/g, "");
  return normalized === "superadmin" || normalized === "admin";
}

export function isSuperAdmin(role?: string | null): boolean {
  if (!role) return false;
  const normalized = role.toLowerCase().replace(/[-_\s]/g, "");
  return normalized === "superadmin";
}

export interface ParticipantAssignerCandidate {
  role?: string | null;
  jenis_jabatan?: string | null;
  eselon?: string | null;
  jabatan?: string | null;
  is_coach?: boolean;
  is_mentor?: boolean;
  is_consultant?: boolean;
}

/**
 * Checks whether a user holds a structural leadership position (Pejabat Struktural / Pimpinan)
 * based on SIK Kemenhub metadata (`jenis_jabatan`, `eselon`, acting head title, or structural title fallback).
 */
export function isPejabatStruktural(
  user?: ParticipantAssignerCandidate | null,
): boolean {
  if (!user) return false;
  const jj = (user.jenis_jabatan || "").toLowerCase().trim();
  if (jj.includes("struktural") || jj.includes("pimpinan")) return true;

  const es = (user.eselon || "").toLowerCase().trim();
  const nonStructuralEselon = new Set([
    "",
    "-",
    "0",
    "non",
    "non eselon",
    "non-eselon",
    "tidak ada",
    "n/a",
  ]);
  if (!nonStructuralEselon.has(es)) {
    return true;
  }

  const jab = (user.jabatan || "").toLowerCase().trim();
  const actingLeaderPrefixes = [
    "plt. kepala",
    "plh. kepala",
    "pjs. kepala",
    "plt. direktur",
    "plh. direktur",
    "pjs. direktur",
  ];
  if (actingLeaderPrefixes.some((prefix) => jab.startsWith(prefix))) {
    return true;
  }

  if (!jj) {
    const structuralPrefixes = [
      "kepala ",
      "direktur",
      "sekretaris ",
      "inspektur jenderal",
      "inspektur wilayah",
      "inspektur investigasi",
      "kabag ",
      "kasubbag ",
      "kabid ",
      "kasi ",
      "pimpinan ",
      "menteri",
      "wakil menteri",
    ];
    if (structuralPrefixes.some((prefix) => jab.startsWith(prefix))) {
      return true;
    }
  }

  return false;
}

/**
 * Only Pejabat Struktural or Pimpinan can act as Verifikator (Pejabat Penilai).
 */
export function isEligibleVerifikator(
  candidate?: ParticipantAssignerCandidate | null,
): boolean {
  return isPejabatStruktural(candidate);
}

/**
 * Checks whether a user is designated as Coach, Mentor, or Consultant.
 */
export function isPractitionerUser(
  user?: ParticipantAssignerCandidate | null,
): boolean {
  if (!user) return false;
  if (user.is_coach || user.is_mentor || user.is_consultant) {
    return true;
  }
  const normalizedRole = (user.role || "").toLowerCase().trim();
  return (
    normalizedRole === "coach" ||
    normalizedRole === "mentor" ||
    normalizedRole === "counselor" ||
    normalizedRole === "consultant"
  );
}

/**
 * Only Pejabat Struktural, Admin / Super Admin, and Coach / Mentor / Consultant
 * are allowed to assign session participants other than themselves.
 */
export function canAssignOtherParticipants(
  user?: ParticipantAssignerCandidate | null,
): boolean {
  if (!user) return false;
  return (
    isSuperAdminOrAdmin(user.role) ||
    isPractitionerUser(user) ||
    isPejabatStruktural(user)
  );
}
