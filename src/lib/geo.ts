const displayNames = new Intl.DisplayNames(['es'], { type: 'region' });

export function countryName(code: string): string | null {
  try {
    return displayNames.of(code.toUpperCase());
  } catch {
    return null;
  }
}

function countryCodeFromBrowser(): string | null {
  const region = navigator.language.split('-')[1]?.toUpperCase();
  if (region === 'CO' || region === 'ES') return region;

  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (timeZone === 'America/Bogota') return 'CO';
  if (timeZone === 'Europe/Madrid') return 'ES';
  return null;
}

export async function detectCountryCode(): Promise<string | null> {
  return countryCodeFromBrowser();
}
