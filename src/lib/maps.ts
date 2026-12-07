export type Coordinates = { latitude: number; longitude: number };

export type Destination = {
  address: string;
  latitude: number | null;
  longitude: number | null;
};

function hasCoordinates(d: Destination): d is Destination & Coordinates {
  return d.latitude !== null && d.longitude !== null;
}

/** Waze deep link: navigates by coordinates, or searches the address. */
export function wazeUrl(destination: Destination): string {
  if (hasCoordinates(destination)) {
    return `https://waze.com/ul?ll=${destination.latitude},${destination.longitude}&navigate=yes`;
  }
  return `https://waze.com/ul?q=${encodeURIComponent(destination.address)}&navigate=yes`;
}

/** Google Maps universal link (opens the app on Android/iOS when installed). */
export function googleMapsUrl(destination: Destination): string {
  const query = hasCoordinates(destination)
    ? `${destination.latitude},${destination.longitude}`
    : destination.address;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function toCoordinates(lat: string | undefined, lng: string | undefined): Coordinates | null {
  if (lat === undefined || lng === undefined) return null;
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return { latitude, longitude };
}

const NUM = "(-?\\d{1,3}(?:\\.\\d+)?)";

/**
 * Extracts coordinates from a pasted Google Maps / Waze link or a raw "lat,lng" string.
 * Supports: ".../@-23.55,-46.63,17z", "?q=-23.55,-46.63", "query=", "ll=", "!3d..!4d..".
 * Short links (maps.app.goo.gl) cannot be resolved offline and return null.
 */
export function parseCoordinates(input: string): Coordinates | null {
  const text = decodeURIComponent(input.trim());
  const patterns = [
    new RegExp(`!3d${NUM}!4d${NUM}`),
    new RegExp(`@${NUM},${NUM}`),
    new RegExp(`[?&](?:q|query|ll|destination)=${NUM},\\s*${NUM}`),
    new RegExp(`^${NUM},\\s*${NUM}$`),
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const coords = toCoordinates(match[1], match[2]);
      if (coords) return coords;
    }
  }
  return null;
}
