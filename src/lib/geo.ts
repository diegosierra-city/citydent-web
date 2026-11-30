const displayNames = new Intl.DisplayNames(['es'], { type: 'region' });

const euroZoneTimeZones = new Set([
  'Europe/Amsterdam',
  'Europe/Andorra',
  'Europe/Athens',
  'Europe/Berlin',
  'Europe/Bratislava',
  'Europe/Brussels',
  'Europe/Bucharest',
  'Europe/Budapest',
  'Europe/Copenhagen',
  'Europe/Dublin',
  'Europe/Helsinki',
  'Europe/Lisbon',
  'Europe/Ljubljana',
  'Europe/Luxembourg',
  'Europe/Madrid',
  'Europe/Malta',
  'Europe/Nicosia',
  'Europe/Paris',
  'Europe/Prague',
  'Europe/Riga',
  'Europe/Rome',
  'Europe/Sofia',
  'Europe/Stockholm',
  'Europe/Tallinn',
  'Europe/Vienna',
  'Europe/Vilnius',
  'Europe/Warsaw',
  'Europe/Zagreb',
  'Atlantic/Azores',
  'Atlantic/Canary',
  'Atlantic/Madeira',
]);

export function countryName(code: string): string | null {
  try {
    return displayNames.of(code.toUpperCase());
  } catch {
    return null;
  }
}

function countryCodeFromBrowser(): string | null {
  const isSpanish = navigator.language.toLowerCase().startsWith('es');
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  if (isSpanish && timeZone === 'America/Bogota') return 'CO';
  if (euroZoneTimeZones.has(timeZone)) return 'ES';
  return null;
}

export async function detectCountryCode(): Promise<string | null> {
  return countryCodeFromBrowser();
}
