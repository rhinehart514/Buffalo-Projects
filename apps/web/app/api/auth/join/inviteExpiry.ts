interface InviteTimestampData {
  createdAt?: { _seconds?: number; toDate?: () => Date } | Date | string;
  submittedAt?: { _seconds?: number; toDate?: () => Date } | Date | string;
}

const INVITE_EXPIRY_DAYS = 7;

export function isInviteExpired(appData: InviteTimestampData): boolean {
  const raw = appData.createdAt ?? appData.submittedAt;
  if (!raw) {
    return true;
  }

  try {
    let createdDate: Date;
    if (raw instanceof Date) {
      createdDate = raw;
    } else if (typeof raw === "string") {
      createdDate = new Date(raw);
    } else if (typeof raw === "object" && typeof raw._seconds === "number") {
      createdDate = new Date(raw._seconds * 1000);
    } else if (typeof raw === "object" && typeof raw.toDate === "function") {
      createdDate = raw.toDate();
    } else {
      return true;
    }

    if (Number.isNaN(createdDate.getTime())) {
      return true;
    }

    const expiryMs = INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
    return Date.now() > createdDate.getTime() + expiryMs;
  } catch {
    return true;
  }
}
