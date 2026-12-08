<script>
  import { onMount } from 'svelte';
  import { detectCountryCode } from '../lib/geo';
  import { FALLBACK_PLANS, currencyForCountry, formatMoney, loadCommercialCatalog } from '../lib/commercialCatalog';

  let plans = $state(FALLBACK_PLANS);
  let country = $state('US');
  let catalogError = $state('');
  let chosen = $state('');

  const LOCALES = { COP: 'es-CO', EUR: 'es-ES', USD: 'en-US' };

  function isPremium(plan) {
    return Object.values(plan.prices).some((item) => item.appointmentOperations !== null);
  }

  function defaultKey(list) {
    const premium = list.find(isPremium);
    return premium ? premium.key : (list[0] ? list[0].key : '');
  }

  const selected = $derived(chosen || defaultKey(plans));

  function amount(cents, currency) {
    const digits = currency === 'COP' ? 0 : 2;
    return new Intl.NumberFormat(LOCALES[currency], {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(cents / 100);
  }

  function planClasses(active) {
    return active
      ? 'flex cursor-pointer flex-col overflow-hidden rounded-[1.5rem] border border-ink/70 bg-white shadow-[0_20px_45px_-32px_rgba(18,36,88,0.5)] transition-shadow duration-300 hover:shadow-[0_30px_60px_-30px_rgba(18,36,88,0.55)]'
      : 'flex cursor-pointer flex-col overflow-hidden rounded-[1.5rem] border border-ink/15 bg-white shadow-[0_20px_45px_-32px_rgba(18,36,88,0.5)] transition-shadow duration-300 hover:shadow-[0_30px_60px_-30px_rgba(18,36,88,0.55)]';
  }

  function headerClasses(active) {
    return active
      ? 'px-6 pb-7 pt-6 sm:px-8 sm:pb-8 sm:pt-7 bg-ink text-white'
      : 'px-6 pb-7 pt-6 sm:px-8 sm:pb-8 sm:pt-7 bg-ink/[0.05] text-ink';
  }

  function descClasses(active) {
    return active
      ? 'mt-2 max-w-md text-sm leading-relaxed text-white/75'
      : 'mt-2 max-w-md text-sm leading-relaxed text-mist';
  }

  function chipClasses(active) {
    return active
      ? 'inline-block rounded-full border border-brand-teal/60 px-3 py-1 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-brand-teal'
      : 'inline-block rounded-full border border-brand-deep/40 px-3 py-1 text-[0.8125rem] font-semibold uppercase tracking-[0.14em] text-brand-deep';
  }

  function ctaClasses(active) {
    return active
      ? 'mt-7 flex items-center justify-center gap-2 rounded-full bg-brand-deep px-5 py-3.5 text-center font-semibold text-white transition-colors hover:bg-ink'
      : 'mt-7 flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3.5 text-center font-semibold text-white transition-colors hover:bg-brand-deep';
  }

  onMount(() => {
    const match = location.hash.match(/[?&]plan=([\w-]+)/);
    if (match) chosen = match[1];
    loadCommercialCatalog().then((catalog) => { plans = catalog.plans; }).catch(() => {
      catalogError = 'No se han podido actualizar las tarifas. El importe se confirmará al contratar.';
    });
    detectCountryCode().then((code) => { if (code === 'CO' || code === 'ES') country = code; });
  });
</script>

<div role="radiogroup" aria-label="Planes" class="mt-12 grid items-stretch gap-6 md:grid-cols-2 lg:gap-8">
  {#each plans as plan (plan.key)}
    {@const price = plan.prices[country]}
    {@const currency = currencyForCountry(country)}
    {@const active = plan.key === selected}
    <article
      data-reveal="up"
      role="radio"
      aria-checked={active}
      tabindex="0"
      class={planClasses(active)}
      onclick={() => (chosen = plan.key)}
      onkeydown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          chosen = plan.key;
        }
      }}
    >
      <header class={headerClasses(active)}>
        <h3 class="font-display text-2xl font-semibold">{plan.name}</h3>
        <p class={descClasses(active)}>{plan.description}</p>
      </header>

      <div class="flex flex-1 flex-col px-6 pb-6 sm:px-8 sm:pb-8">
        <p class="mt-7">
          <span class={chipClasses(active)}>{currency}</span>
        </p>
        <p class="mt-3 flex flex-wrap items-baseline gap-x-3">
          <span class="font-display text-[2.75rem] font-semibold leading-none tracking-tight tabular-nums sm:text-5xl">{amount(price.monthlyCents, currency)}</span>
          <span class="text-base text-mist">/ mes</span>
        </p>

        <dl class="mt-6 border-t border-dashed border-ink/25 pt-4">
          <div class="flex items-baseline justify-between gap-4">
            <dt class="text-base text-mist">Puesta en marcha</dt>
            <dd class="text-base font-semibold tabular-nums">{formatMoney(price.setupCents, currency)}</dd>
          </div>
        </dl>
        <p class="mt-2 text-sm leading-relaxed text-mist">
          Incluye configuración y pruebas hasta el inicio del mes siguiente. Después,
          {formatMoney(price.monthlyCents, currency)} al mes por adelantado.
        </p>

        <div class="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 rounded-2xl bg-ink/[0.05] px-5 py-5">
          <div>
            <p class="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-mist">Conversaciones / mes</p>
            <p class="mt-1 font-display text-xl font-semibold tabular-nums">{price.conversations.toLocaleString('es-ES')}</p>
          </div>
          <div>
            <p class="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-mist">Operaciones de cita</p>
            <p class="mt-1 font-display text-xl font-semibold tabular-nums">{price.appointmentOperations === null ? 'No incluye' : price.appointmentOperations.toLocaleString('es-ES')}</p>
          </div>
          <div>
            <p class="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-mist">Canales</p>
            <p class="mt-1 text-base font-semibold">Web + WhatsApp</p>
          </div>
          <div>
            <p class="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-mist">Permanencia</p>
            <p class="mt-1 text-base font-semibold">Sin permanencia</p>
          </div>
        </div>

        <ul class="mt-7 space-y-3.5 border-t border-ink/12 pt-6">
          {#each plan.features as feature}
            <li class="flex items-start gap-3 text-base leading-snug">
              <svg class="mt-1 h-4 w-4 shrink-0 text-brand-deep" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
              <span>{feature}</span>
            </li>
          {/each}
        </ul>

        <p class="mt-6 flex items-start gap-2.5 text-sm font-semibold leading-snug text-brand-deep">
          <svg class="mt-0.5 h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
          Alcance y volumen fijados antes de pagar.
        </p>

        <a href={`#contacto?plan=${encodeURIComponent(plan.key)}`} class={ctaClasses(active)}>
          Contratar {plan.shortName}
          <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15" /><path d="m13 6 6 6-6 6" /></svg>
        </a>
      </div>
    </article>
  {/each}
</div>
{#if catalogError}<p class="mt-4 text-sm text-red-700" role="status">{catalogError}</p>{/if}
