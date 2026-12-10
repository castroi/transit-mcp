// Drop-in replacement for busnearby-mcp's src/api/directions.ts.
//
// Fetches the same upstream /directions endpoint, but post-processes the
// huge OpenTripPlanner response into a compact, human-readable structure:
//   - times rendered in Israel local time (Asia/Jerusalem, DST-aware)
//   - only the useful fields kept (mode, line, agency, stops, durations)
//   - heavy fields dropped (geometry, intermediate stops, steps, fares)
// This fixes both the UTC-epoch timestamps and the ~250 KB payload that
// used to overflow clients.

import { DirectionsRequest } from "../types"
import { BASE_URL } from "../lib/constants"

const TZ = "Asia/Jerusalem"

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})
const dateTimeFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
})

function hm(ms?: number): string | undefined {
  if (typeof ms !== "number") return undefined
  return timeFmt.format(new Date(ms))
}
function localDateTime(ms?: number): string | undefined {
  if (typeof ms !== "number") return undefined
  return dateTimeFmt.format(new Date(ms)) + " (Asia/Jerusalem)"
}
function mins(seconds?: number): number | undefined {
  if (typeof seconds !== "number") return undefined
  return Math.round(seconds / 60)
}

export class DirectionsAPI {
  private baseUrl: string

  constructor(baseUrl: string = BASE_URL) {
    this.baseUrl = baseUrl
  }

  async getDirections(params: DirectionsRequest): Promise<unknown> {
    const url = new URL("/directions", this.baseUrl)
    url.searchParams.append("fromPlace", params.fromPlace)
    url.searchParams.append("toPlace", params.toPlace)
    url.searchParams.append("arriveBy", params.arriveBy.toString())
    url.searchParams.append("locale", params.locale)
    url.searchParams.append("wheelchair", params.wheelchair.toString())
    url.searchParams.append("mode", params.mode)
    url.searchParams.append(
      "showIntermediateStops",
      params.showIntermediateStops.toString()
    )
    url.searchParams.append("numItineraries", params.numItineraries.toString())
    url.searchParams.append("maxWalkDistance", params.maxWalkDistance)
    url.searchParams.append("optimize", params.optimize)
    url.searchParams.append(
      "ignoreRealtimeUpdates",
      params.ignoreRealtimeUpdates.toString()
    )
    if (params.date) url.searchParams.append("date", params.date)
    if (params.time) url.searchParams.append("time", params.time)

    const response = await fetch(url.toString())
    if (!response.ok) {
      throw new Error(
        `Directions API error: ${response.status} ${response.statusText}`
      )
    }

    const data: any = await response.json()
    const itineraries: any[] = data?.plan?.itineraries ?? []

    const compact = itineraries
      .map((it) => ({
        depart: hm(it.startTime),
        arrive: hm(it.endTime),
        departLocal: localDateTime(it.startTime),
        arriveLocal: localDateTime(it.endTime),
        durationMin: mins(it.duration),
        transfers: it.transfers,
        walkMeters: Math.round(it.walkDistance ?? 0),
        legs: (it.legs ?? []).map((leg: any) => {
          const base: any = {
            mode: leg.mode,
            depart: hm(leg.startTime),
            arrive: hm(leg.endTime),
            durationMin: mins(leg.duration),
            from: leg.from?.name,
            to: leg.to?.name,
          }
          if (leg.mode !== "WALK") {
            base.line = leg.routeShortName || leg.routeLongName || undefined
            base.agency = leg.agencyName || undefined
            base.headsign = leg.headsign || undefined
            // Platform / רציף to board at (and alight), when provided —
            // mainly populated for rail and major bus terminals.
            if (leg.from?.platformCode) base.departPlatform = leg.from.platformCode
            if (leg.to?.platformCode) base.arrivePlatform = leg.to.platformCode
          }
          return base
        }),
      }))
      .sort((a, b) => (a.arrive ?? "").localeCompare(b.arrive ?? ""))

    return {
      timezone: TZ,
      note: "Times are Israel local time.",
      from: params.fromPlace,
      to: params.toPlace,
      count: compact.length,
      itineraries: compact,
    }
  }
}
