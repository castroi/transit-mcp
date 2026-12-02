// Drop-in replacement for busnearby-mcp's src/api/geocode.ts.
//
// Upstream calls https://api.busnearby.co.il/geocode, which is protected by
// a human/anti-bot (CAPTCHA) challenge and returns 403 to any server-side
// client. We swap it for OpenStreetMap Nominatim, which returns WGS84
// lat/lng directly, works from any IP, and needs no API key.
//
// The public interface (class name, method signature, return shape) is kept
// identical so the rest of the project compiles and behaves the same.

import { GeocodeRequest, GeocodeResponse } from "../types"

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
// Nominatim's usage policy requires an identifying User-Agent.
const USER_AGENT =
  "transit-mcp/1.0 (busnearby-mcp geocoder; +https://github.com/castroi/transit-mcp)"

interface NominatimResult {
  place_id?: number
  lat: string
  lon: string
  display_name: string
}

export class GeocodeAPI {
  async geocode(params: GeocodeRequest): Promise<GeocodeResponse> {
    const url = new URL(NOMINATIM_URL)
    url.searchParams.append("q", params.query)
    url.searchParams.append("format", "jsonv2")
    url.searchParams.append("limit", "5")
    url.searchParams.append("countrycodes", "il")
    url.searchParams.append("addressdetails", "0")

    const response = await fetch(url.toString(), {
      headers: {
        "User-Agent": USER_AGENT,
        "Accept-Language": params.locale || "he",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
    })

    if (!response.ok) {
      throw new Error(
        `Geocode API error: ${response.status} ${response.statusText}`
      )
    }

    const data = (await response.json()) as NominatimResult[]

    return data.map((r) => ({
      description: r.display_name,
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      place_id: r.place_id !== undefined ? String(r.place_id) : undefined,
    }))
  }
}
