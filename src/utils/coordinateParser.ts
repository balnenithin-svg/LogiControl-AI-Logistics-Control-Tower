import { LocationWaypoint } from '../types/logistics';

const parseCoordinate = (value: unknown): number | undefined => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || !value.trim()) return undefined;

  const normalized = value.trim();
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Robust helper to extract and normalize valid numeric lat/lng from LocationWaypoint or raw coordinates string.
 * Supports:
 * - Direct numeric `lat` / `lng`
 * - Direct numeric `latitude` / `longitude`
 * - String numbers (`"44.62497"`)
 * - Comma-separated coordinates strings (`"44.6249769, 10.9200952"`)
 * - JSON strings of location arrays
 * - Validates latitude between -90 and 90, longitude between -180 and 180
 * - Extracts velocities (km/h) and event milestones
 */
export const extractValidLocations = (locations?: any): LocationWaypoint[] => {
  if (!locations) return [];
  
  let locArray: any[] = [];
  if (Array.isArray(locations)) {
    locArray = locations;
  } else if (typeof locations === 'string') {
    try {
      const parsed = JSON.parse(locations);
      if (Array.isArray(parsed)) {
        locArray = parsed;
      }
    } catch {
      return [];
    }
  }

  if (locArray.length === 0) return [];
  
  const results: LocationWaypoint[] = [];

  for (const loc of locArray) {
    if (!loc) continue;
    
    // Support numeric lat/lng, numeric strings ("44.62"), and alternative naming
    let lat: number | undefined = undefined;
    let lng: number | undefined = undefined;

    lat = parseCoordinate(loc.lat) ?? parseCoordinate(loc.latitude);

    lng = parseCoordinate(loc.lng) ?? parseCoordinate(loc.longitude);

    // Support comma-separated coordinates string ("lat,lng" or "lat, lng")
    if ((lat === undefined || lng === undefined) && typeof loc.coordinates === 'string') {
      const parts = loc.coordinates.split(',').map(parseCoordinate);
      if (parts.length === 2 && parts[0] !== undefined && parts[1] !== undefined) {
        lat = parts[0];
        lng = parts[1];
      }
    }

    // Validate geographical boundaries
    if (
      typeof lat === 'number' &&
      typeof lng === 'number' &&
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      let speed: number | undefined = undefined;
      if (typeof loc.speed_kmh === 'number') speed = loc.speed_kmh;
      else if (typeof loc.speed === 'number') speed = loc.speed;
      else if (typeof loc.speed_kmh === 'string') {
        const s = parseFloat(loc.speed_kmh);
        if (!isNaN(s)) speed = s;
      }

      results.push({
        lat,
        lng,
        timestamp: loc.timestamp || '',
        address: loc.address,
        speed_kmh: speed,
        event: loc.event
      });
    }
  }

  return results;
};
