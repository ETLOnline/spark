import moment from "moment-timezone"
import { SelectSessionRequest } from "@/src/db/schema"

// ── Shared UTC <-> local conversion (mentor_availability_slots, session_requests) ──
// One pair of functions, used everywhere a time is saved or displayed, so
// there's exactly one place this conversion could ever be wrong.

/** Local wall-clock date + time, in `timezone` -> UTC datetime string to
 * store, styled like created_at/updated_at (e.g. "2026-12-10 14:00:00.000000+00"). */
export function toUtcStorage(
  localDate: string,
  localTime: string,
  timezone: string
): string {
  return (
    moment
      .tz(`${localDate} ${localTime}`, "YYYY-MM-DD HH:mm", timezone)
      .utc()
      .format("YYYY-MM-DD HH:mm:ss.SSS") + "000+00"
  )
}

/** Format of every stored UTC datetime string (start_at/end_at, slot
 * start_time/end_time), e.g. "2026-12-10 14:00:00.000000+00". */
export const UTC_STORAGE_FORMAT = "YYYY-MM-DD HH:mm:ss.SSSSSS+00"

/** Stored UTC datetime string -> UTC moment. */
export function parseUtcStorage(utcValue: string) {
  return moment.utc(utcValue, UTC_STORAGE_FORMAT)
}

/** Stored UTC datetime string -> local date/time pieces in `timezone` —
 * always pass the relevant profile's own timezone explicitly; the browser-
 * guess default is only a last-resort fallback. */
export function splitUtcToLocal(
  utcValue: string,
  timezone: string = moment.tz.guess()
): { date: string; time: string } {
  const local = parseUtcStorage(utcValue).tz(timezone)
  return { date: local.format("YYYY-MM-DD"), time: local.format("HH:mm") }
}

/** The single, shared conversion used everywhere a session_request's time
 * needs to agree with the current viewer's own zone — whether that's
 * displaying it (Engagements, Session Requests) or comparing it against an
 * availability slot occurrence (already resolved to viewerTimezone via
 * getSlotsForDate/resolveSlotForDate). start_at/end_at (true UTC) are only
 * populated for requests created after that column existed; falls back to
 * the legacy, zone-frozen session_date/start_time/end_time for any row still
 * missing them. Re-deriving from the SAME start_at/end_at here is what keeps
 * display and comparison from ever silently disagreeing with each other. */
export function toViewerZoneRequest<T extends SelectSessionRequest>(
  r: T,
  viewerTimezone: string
): T {
  if (!r.start_at) return r
  const start = splitUtcToLocal(r.start_at, viewerTimezone)
  const end = r.end_at ? splitUtcToLocal(r.end_at, viewerTimezone) : start
  return {
    ...r,
    session_date: start.date,
    start_time: start.time,
    end_time: end.time
  }
}
