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
    lat: 40.71,
    lon: -74.01,
    timeZone: 'America/New_York',
    aliases: ['nyc', 'new york city', 'new york usa'],
  },
  {
    id: 'chicago',
    name: 'Chicago',
    country: 'United States',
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
    lat: 34.05,
    lon: -118.24,
    timeZone: 'America/Los_Angeles',
    aliases: ['la', 'los angeles usa'],
  },
  {
    id: 'anchorage',
    name: 'Anchorage',
    country: 'United States',
    lat: 61.22,
    lon: -149.9,
    timeZone: 'America/Anchorage',
    aliases: ['anchorage alaska', 'alaska'],
  },
  {
    id: 'honolulu',
    name: 'Honolulu',
    country: 'United States',
    lat: 21.31,
    lon: -157.86,
    timeZone: 'Pacific/Honolulu',
    aliases: ['hawaii', 'honolulu hawaii'],
  },
];
