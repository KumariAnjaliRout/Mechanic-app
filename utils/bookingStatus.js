import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApiBaseUrl } from './serverHost';

export function normalizeBookingStatus(data) {
  const raw =
    data?.status ??
    data?.bookingStatus ??
    data?.booking?.status ??
    data?.state ??
    '';
  return String(raw).toUpperCase().replace(/[\s-]+/g, '_');
}

export function isBookingAccepted(data) {
  const status = normalizeBookingStatus(data);
  return (
    status === 'ACCEPTED' ||
    status === 'BOOKING_ACCEPTED' ||
    status === 'CONFIRMED' ||
    status === 'APPROVED' ||
    data?.accepted === true ||
    data?.type === 'BOOKING_ACCEPTED' ||
    data?.event === 'accepted' ||
    (typeof data?.message === 'string' &&
      data.message.toLowerCase().includes('accept'))
  );
}

// ─── Use the ONE endpoint that actually works ──────────────────────────────
// GET /api/user/history?status=X  returns:
// [{ bookingId, bookedTime, problem, status, mechanicName, mechanicPhone, totalAmount }]

async function fetchUserHistory(status, token) {
  const base = await getApiBaseUrl();
  try {
    const res = await fetch(
      `${base}/api/user/history?status=${status}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token || ''}`,
        },
      }
    );
    console.log(`[Booking] /api/user/history?status=${status} →`, res.status);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (e) {
    console.log('[Booking] history fetch error:', e.message);
    return [];
  }
}

// Poll for the most recent booking matching mechanicId (if given)
export async function findBookingForAcceptancePoll(
  { customerId, mechanicId, bookingId },
  token
) {
  // 1. Check ACCEPTED status first (mechanic already accepted)
  const accepted = await fetchUserHistory('ACCEPTED', token);
  if (accepted.length > 0) {
    const match = mechanicId
      ? accepted.find((b) => String(b.mechanicId ?? b.mechanic?.id) === String(mechanicId))
      : null;
    const booking = match || accepted[0];
    if (booking) {
      console.log('[Booking] Found ACCEPTED booking:', booking.bookingId);
      return { ...booking, status: 'ACCEPTED' };
    }
  }

  // 2. Check PENDING status (still waiting)
  const pending = await fetchUserHistory('PENDING', token);
  if (pending.length > 0) {
    const match = mechanicId
      ? pending.find((b) => String(b.mechanicId ?? b.mechanic?.id) === String(mechanicId))
      : null;
    const booking = match || pending[0];
    if (booking) {
      console.log('[Booking] Found PENDING booking:', booking.bookingId);
      return { ...booking, status: 'PENDING' };
    }
  }

  // 3. Check IN_PROGRESS
  const inProgress = await fetchUserHistory('IN_PROGRESS', token);
  if (inProgress.length > 0) {
    return { ...inProgress[0], status: 'IN_PROGRESS' };
  }

  return null;
}

export async function fetchLatestUserBooking(customerId, token) {
  const pending = await fetchUserHistory('PENDING', token);
  if (pending.length > 0) return { ...pending[0], status: 'PENDING' };
  const accepted = await fetchUserHistory('ACCEPTED', token);
  if (accepted.length > 0) return { ...accepted[0], status: 'ACCEPTED' };
  return null;
}

export function extractBookingIdFromResponse(data, responseText) {
  if (data?.bookingId != null) return data.bookingId;
  if (data?.id != null) return data.id;
  const match = String(responseText || '').match(/booking[#\s-]*(\d+)/i);
  return match ? match[1] : null;
}

export const PENDING_BOOKING_KEY = 'pendingBookingWatch';

export async function savePendingBookingWatch(payload) {
  await AsyncStorage.setItem(PENDING_BOOKING_KEY, JSON.stringify(payload));
}

export async function loadPendingBookingWatch() {
  const raw = await AsyncStorage.getItem(PENDING_BOOKING_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearPendingBookingWatch() {
  await AsyncStorage.removeItem(PENDING_BOOKING_KEY);
}