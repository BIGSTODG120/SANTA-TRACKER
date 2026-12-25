/**
 * Santa's route data. Versioned on purpose. Bump ROUTE_VERSION when a city changes.
 *
 * Sources:
 * - City names, countries and approximate coordinates were compiled by BIGSTODG
 *   for this project. Coordinates are rounded city centers, good for a stylized
 *   map, not for navigation.
 * - Time zone names come from the IANA Time Zone Database and are read in the
 *   browser through Intl.DateTimeFormat.
 *
 * Order: east to west, the way Santa travels on Christmas Eve. Santa moves west
 * because Christmas morning arrives in the east first.
 * The North Pole is a symbolic start point. The North Pole has no official time
 * zone, so the route uses UTC for it.
 */

export interface City {
  id: string;
  name: string;
  country: string;
  /** State or district code for United States cities, for example NY or CO. */
  region?: string;
  lat: number;
  lon: number;
  timeZone: string;
  /** Extra spellings a kid may type. Lowercase, plain ASCII. */
  aliases: string[];
  /** Short honest note shown in the city card. */
  note?: string;
}

export const ROUTE_VERSION = '1.0.0';

export const ROUTE: readonly City[] = [
  {
    id: 'north-pole',
    name: 'North Pole',
    country: 'Arctic',
    lat: 90,
    lon: 0,
    timeZone: 'UTC',
    aliases: ['santa workshop', 'the north pole', 'pole'],
    note: 'Santa starts here. The North Pole has no official time zone, so this stop uses UTC.',
  },
  {
    id: 'auckland',
    name: 'Auckland',
    country: 'New Zealand',
    lat: -36.85,
    lon: 174.76,
    timeZone: 'Pacific/Auckland',
    aliases: ['auckland nz'],
  },
  {
    id: 'sydney',
    name: 'Sydney',
    country: 'Australia',
    lat: -33.87,
    lon: 151.21,
    timeZone: 'Australia/Sydney',
    aliases: ['sydney australia'],
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    lat: 35.68,
    lon: 139.65,
    timeZone: 'Asia/Tokyo',
    aliases: ['tokio'],
  },
  {
    id: 'beijing',
    name: 'Beijing',
    country: 'China',
    lat: 39.9,
    lon: 116.41,
    timeZone: 'Asia/Shanghai',
    aliases: ['peking', 'beijing china'],
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    country: 'India',
    lat: 19.08,
    lon: 72.88,
    timeZone: 'Asia/Kolkata',
    aliases: ['bombay'],
  },
  {
    id: 'dubai',
    name: 'Dubai',
    country: 'United Arab Emirates',
    lat: 25.2,
    lon: 55.27,
    timeZone: 'Asia/Dubai',
    aliases: ['dubai uae'],
  },
  {
    id: 'moscow',
    name: 'Moscow',
    country: 'Russia',
    lat: 55.76,
    lon: 37.62,
    timeZone: 'Europe/Moscow',
    aliases: ['moskva'],
  },
  {
    id: 'cairo',
    name: 'Cairo',
    country: 'Egypt',
    lat: 30.04,
    lon: 31.24,
    timeZone: 'Africa/Cairo',
    aliases: ['cairo egypt'],
  },
  {
    id: 'berlin',
    name: 'Berlin',
    country: 'Germany',
    lat: 52.52,
    lon: 13.41,
    timeZone: 'Europe/Berlin',
    aliases: ['berlin germany'],
  },
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    lat: 48.86,
    lon: 2.35,
    timeZone: 'Europe/Paris',
    aliases: ['paris france'],
  },
  {
    id: 'london',
    name: 'London',
    country: 'United Kingdom',
    lat: 51.51,
    lon: -0.13,
    timeZone: 'Europe/London',
    aliases: ['london uk', 'london england'],
  },
  {
    id: 'reykjavik',
    name: 'Reykjavik',
    country: 'Iceland',
    lat: 64.15,
    lon: -21.94,
    timeZone: 'Atlantic/Reykjavik',
    aliases: ['reykjavik iceland', 'rekjavik'],
  },
  {
    id: 'rio',
    name: 'Rio de Janeiro',
    country: 'Brazil',
    lat: -22.91,
    lon: -43.17,
    timeZone: 'America/Sao_Paulo',
    aliases: ['rio', 'rio de janeiro brazil'],
  },
  {
    id: 'new-york',
    name: 'New York',
    country: 'United States',
    region: 'NY',
    lat: 40.71,
    lon: -74.01,
    timeZone: 'America/New_York',
    aliases: ['nyc', 'new york city', 'new york usa'],
  },
  {
    id: 'chicago',
    name: 'Chicago',
    country: 'United States',
    region: 'IL',
    lat: 41.88,
    lon: -87.63,
    timeZone: 'America/Chicago',
    aliases: ['chicago usa'],
  },
  {
    id: 'mexico-city',
    name: 'Mexico City',
    country: 'Mexico',
    lat: 19.43,
    lon: -99.13,
    timeZone: 'America/Mexico_City',
    aliases: ['cdmx', 'mexico city mexico'],
  },
  {
    id: 'los-angeles',
    name: 'Los Angeles',
    country: 'United States',
    region: 'CA',
    lat: 34.05,
    lon: -118.24,
    timeZone: 'America/Los_Angeles',
    aliases: ['la', 'los angeles usa'],
  },
  {
    id: 'anchorage',
    name: 'Anchorage',
    country: 'United States',
    region: 'AK',
    lat: 61.22,
    lon: -149.9,
    timeZone: 'America/Anchorage',
    aliases: ['anchorage alaska', 'alaska'],
  },
  {
    id: 'honolulu',
    name: 'Honolulu',
    country: 'United States',
    region: 'HI',
    lat: 21.31,
    lon: -157.86,
    timeZone: 'Pacific/Honolulu',
    aliases: ['hawaii', 'honolulu hawaii'],
  },
];

export const USA_ROUTE_VERSION = '1.0.0';

/**
 * The United States route: 20 stops, numbered 1 to 20, across 18 states and
 * Washington, DC. Order is east to west by December UTC offset, the same way
 * Christmas morning crosses the country.
 */
export const US_ROUTE: readonly City[] = [
  {
    id: 'us-new-york',
    name: 'New York',
    country: 'United States',
    region: 'NY',
    lat: 40.71,
    lon: -74.01,
    timeZone: 'America/New_York',
    aliases: ['nyc', 'new york city', 'new york state', 'new york usa'],
  },
  {
    id: 'us-washington',
    name: 'Washington',
    country: 'United States',
    region: 'DC',
    lat: 38.91,
    lon: -77.04,
    timeZone: 'America/New_York',
    aliases: ['washington dc', 'dc', 'district of columbia'],
  },
  {
    id: 'us-miami',
    name: 'Miami',
    country: 'United States',
    region: 'FL',
    lat: 25.76,
    lon: -80.19,
    timeZone: 'America/New_York',
    aliases: ['florida', 'miami florida'],
  },
  {
    id: 'us-atlanta',
    name: 'Atlanta',
    country: 'United States',
    region: 'GA',
    lat: 33.75,
    lon: -84.39,
    timeZone: 'America/New_York',
    aliases: ['georgia', 'atlanta georgia'],
  },
  {
    id: 'us-detroit',
    name: 'Detroit',
    country: 'United States',
    region: 'MI',
    lat: 42.33,
    lon: -83.05,
    timeZone: 'America/Detroit',
    aliases: ['michigan', 'detroit michigan'],
  },
  {
    id: 'us-chicago',
    name: 'Chicago',
    country: 'United States',
    region: 'IL',
    lat: 41.88,
    lon: -87.63,
    timeZone: 'America/Chicago',
    aliases: ['illinois', 'chicago illinois'],
  },
  {
    id: 'us-nashville',
    name: 'Nashville',
    country: 'United States',
    region: 'TN',
    lat: 36.16,
    lon: -86.78,
    timeZone: 'America/Chicago',
    aliases: ['tennessee', 'nashville tennessee'],
  },
  {
    id: 'us-new-orleans',
    name: 'New Orleans',
    country: 'United States',
    region: 'LA',
    lat: 29.95,
    lon: -90.07,
    timeZone: 'America/Chicago',
    aliases: ['louisiana', 'new orleans louisiana', 'nola'],
  },
  {
    id: 'us-minneapolis',
    name: 'Minneapolis',
    country: 'United States',
    region: 'MN',
    lat: 44.98,
    lon: -93.27,
    timeZone: 'America/Chicago',
    aliases: ['minnesota', 'minneapolis minnesota'],
  },
  {
    id: 'us-dallas',
    name: 'Dallas',
    country: 'United States',
    region: 'TX',
    lat: 32.78,
    lon: -96.8,
    timeZone: 'America/Chicago',
    aliases: ['texas', 'dallas texas'],
  },
  {
    id: 'us-denver',
    name: 'Denver',
    country: 'United States',
    region: 'CO',
    lat: 39.74,
    lon: -104.99,
    timeZone: 'America/Denver',
    aliases: ['colorado', 'denver colorado'],
  },
  {
    id: 'us-salt-lake-city',
    name: 'Salt Lake City',
    country: 'United States',
    region: 'UT',
    lat: 40.76,
    lon: -111.89,
    timeZone: 'America/Denver',
    aliases: ['utah', 'salt lake city utah', 'salt lake'],
  },
  {
    id: 'us-phoenix',
    name: 'Phoenix',
    country: 'United States',
    region: 'AZ',
    lat: 33.45,
    lon: -112.07,
    timeZone: 'America/Phoenix',
    aliases: ['arizona', 'phoenix arizona'],
  },
  {
    id: 'us-las-vegas',
    name: 'Las Vegas',
    country: 'United States',
    region: 'NV',
    lat: 36.17,
    lon: -115.14,
    timeZone: 'America/Los_Angeles',
    aliases: ['nevada', 'las vegas nevada', 'vegas'],
  },
  {
    id: 'us-los-angeles',
    name: 'Los Angeles',
    country: 'United States',
    region: 'CA',
    lat: 34.05,
    lon: -118.24,
    timeZone: 'America/Los_Angeles',
    aliases: ['la', 'california', 'los angeles california'],
  },
  {
    id: 'us-san-francisco',
    name: 'San Francisco',
    country: 'United States',
    region: 'CA',
    lat: 37.77,
    lon: -122.42,
    timeZone: 'America/Los_Angeles',
    aliases: ['san francisco california', 'sf'],
  },
  {
    id: 'us-portland',
    name: 'Portland',
    country: 'United States',
    region: 'OR',
    lat: 45.52,
    lon: -122.68,
    timeZone: 'America/Los_Angeles',
    aliases: ['oregon', 'portland oregon'],
  },
  {
    id: 'us-seattle',
    name: 'Seattle',
    country: 'United States',
    region: 'WA',
    lat: 47.61,
    lon: -122.33,
    timeZone: 'America/Los_Angeles',
    aliases: ['washington state', 'seattle washington'],
  },
  {
    id: 'us-anchorage',
    name: 'Anchorage',
    country: 'United States',
    region: 'AK',
    lat: 61.22,
    lon: -149.9,
    timeZone: 'America/Anchorage',
    aliases: ['alaska', 'anchorage alaska'],
  },
  {
    id: 'us-honolulu',
    name: 'Honolulu',
    country: 'United States',
    region: 'HI',
    lat: 21.31,
    lon: -157.86,
    timeZone: 'Pacific/Honolulu',
    aliases: ['hawaii', 'honolulu hawaii'],
  },
];

export type RouteId = 'global' | 'world' | 'usa';

export interface RouteInfo {
  id: RouteId;
  /** Full name for the route switch button. */
  label: string;
  /** Short hint under the city list. */
  hint: string;
  cities: readonly City[];
  version: string;
}

/**
 * Built-in routes. The global route is assembled at run time from the
 * GeoNames city index: the largest city in each UTC offset, then the largest
 * remaining cities, 40 in all (see src/lib/cityIndex.ts).
 */
export const ROUTES: Record<RouteId, RouteInfo> = {
  global: {
    id: 'global',
    label: 'Top 40 worldwide',
    hint: 'Forty real cities from the GeoNames index: the largest city in each UTC offset, then the largest remaining cities, ordered east to west.',
    cities: [],
    version: 'GeoNames cities15000',
  },
  world: {
    id: 'world',
    label: 'Around the world',
    hint: 'The sun rises in the east first, so Christmas morning reaches Auckland before it reaches Honolulu.',
    cities: ROUTE,
    version: ROUTE_VERSION,
  },
  usa: {
    id: 'usa',
    label: 'United States',
    hint: 'Twenty stops, numbered 1 to 20, across 18 states and Washington, DC. Christmas morning reaches New York before it reaches Honolulu.',
    cities: US_ROUTE,
    version: USA_ROUTE_VERSION,
  },
};

export const ROUTE_IDS: readonly RouteId[] = ['global', 'world', 'usa'];

/** The curated routes written for this project, kept as defaults alongside the data route. */
export const CURATED_ROUTES: readonly RouteId[] = ['world', 'usa'];

/** Every city on every route, for storage checks. */
export const ALL_ROUTE_CITIES: readonly City[] = [...ROUTE, ...US_ROUTE];
