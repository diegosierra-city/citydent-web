export const CATALOG_ENDPOINT =
  import.meta.env.PUBLIC_COMMERCIAL_CATALOG_ENDPOINT ?? 'https://api.unionmolar.com/web/comercial/catalogo';

export type CommercialCountry = 'CO' | 'ES' | 'US';
export type CommercialPrice = {
  setupCents: number;
  monthlyCents: number;
  conversations: number;
  appointmentOperations: number | null;
};
export type CommercialPlan = {
  key: string;
  name: string;
  shortName: string;
  description: string;
  features: string[];
  prices: Record<CommercialCountry, CommercialPrice>;
};
export type CommercialCatalog = { version: string; termsVersion: string; plans: CommercialPlan[] };

const basePrices = {
  CO: { setupCents: 24_900_000, monthlyCents: 24_900_000, conversations: 500, appointmentOperations: null },
  ES: { setupCents: 14_900, monthlyCents: 14_900, conversations: 500, appointmentOperations: null },
  US: { setupCents: 24_900, monthlyCents: 24_900, conversations: 500, appointmentOperations: null },
};
const calendarPrices = {
  CO: { setupCents: 44_900_000, monthlyCents: 44_900_000, conversations: 1_000, appointmentOperations: 300 },
  ES: { setupCents: 24_900, monthlyCents: 24_900, conversations: 1_000, appointmentOperations: 300 },
  US: { setupCents: 44_900, monthlyCents: 44_900, conversations: 1_000, appointmentOperations: 300 },
};

export const FALLBACK_PLANS: CommercialPlan[] = [
  {
    key: 'atencion', name: 'Atención', shortName: 'Atención',
    description: 'Consultas administrativas en la web y WhatsApp de tu clínica.', prices: basePrices,
    features: ['Web y WhatsApp incluidos', '500 conversaciones al mes', 'Derivación al equipo cuando hace falta', 'Configuración y puesta en marcha guiada'],
  },
  {
    key: 'citas', name: 'Atención + Citas', shortName: 'Atención + Citas',
    description: 'Atención administrativa y reservas con confirmación del paciente.', prices: calendarPrices,
    features: ['Web y WhatsApp incluidos', '1.000 conversaciones al mes', '300 operaciones de cita al mes', 'Agenda opcional con confirmación del paciente', 'Configuración y puesta en marcha guiada'],
  },
];

export async function loadCommercialCatalog(): Promise<CommercialCatalog> {
  const response = await fetch(CATALOG_ENDPOINT, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('No se pudo cargar el catálogo de planes.');
  return response.json();
}

export function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat(currency === 'COP' ? 'es-CO' : currency === 'EUR' ? 'es-ES' : 'en-US', {
    style: 'currency', currency, currencyDisplay: 'code',
    minimumFractionDigits: currency === 'COP' ? 0 : 2,
    maximumFractionDigits: currency === 'COP' ? 0 : 2,
  }).format(cents / 100);
}

export function currencyForCountry(country: CommercialCountry) {
  return country === 'CO' ? 'COP' : country === 'ES' ? 'EUR' : 'USD';
}
