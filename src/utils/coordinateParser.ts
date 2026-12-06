import { LocationWaypoint } from '../types/logistics';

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

    if (typeof loc.lat === 'number') {
      lat = loc.lat;
    } else if (typeof loc.latitude === 'number') {
      lat = loc.latitude;
    } else if (typeof loc.lat === 'string') {
      const parsed = parseFloat(loc.lat);
      if (!isNaN(parsed)) lat = parsed;
    }

    if (typeof loc.lng === 'number') {
      lng = loc.lng;
    } else if (typeof loc.longitude === 'number') {
      lng = loc.longitude;
    } else if (typeof loc.lng === 'string') {
      const parsed = parseFloat(loc.lng);
      if (!isNaN(parsed)) lng = parsed;
    }

    // Support comma-separated coordinates string ("lat,lng" or "lat, lng")
    if ((lat === undefined || lng === undefined) && typeof loc.coordinates === 'string') {
      const parts = loc.coordinates.split(',').map((s: string) => parseFloat(s.trim()));
      if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        lat = parts[0];
        lng = parts[1];
      }
    }

    // Validate geographical boundaries
    if (
      typeof lat === 'number' &&
      typeof lng === 'number' &&
      !isNaN(lat) &&
      !isNaN(lng) &&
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
