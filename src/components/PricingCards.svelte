<script>
  import { onMount } from 'svelte';
  import { detectCountryCode } from '../lib/geo';
  import { FALLBACK_PLANS, currencyForCountry, formatMoney, loadCommercialCatalog } from '../lib/commercialCatalog';

  let plans = $state(FALLBACK_PLANS);
  let country = $state('US');
  let catalogError = $state('');

  onMount(() => {
    loadCommercialCatalog().then((catalog) => { plans = catalog.plans; }).catch(() => {
      catalogError = 'No se han podido actualizar las tarifas. El importe se confirmará al contratar.';
    });
    detectCountryCode().then((code) => { if (code === 'CO' || code === 'ES') country = code; });
  });
</script>

<div class="mt-12 grid gap-6 md:grid-cols-2 lg:gap-8">
  {#each plans as plan (plan.key)}
    {@const price = plan.prices[country]}
    {@const calendar = Object.values(plan.prices).some((item) => item.appointmentOperations !== null)}
    <article
      class:list={['flex flex-col rounded-[1.5rem] border p-6 sm:p-8 lg:p-10', calendar ? 'border-brand-teal/40 bg-paper' : 'border-ink/12 bg-paper']}
      data-reveal="up"
    >
      <h3 class="font-display text-2xl font-semibold">{plan.name}</h3>
      <p class="mt-3 max-w-md text-base leading-relaxed text-mist">{plan.description}</p>
      <p class="mt-7 flex flex-wrap items-baseline gap-x-2">
        <span class="font-display text-5xl font-semibold tracking-tight tabular-nums">{formatMoney(price.monthlyCents, currencyForCountry(country))}</span>
        <span class="text-base text-mist">/ mes</span>
      </p>
      <p class="mt-3 text-base text-ink">Puesta en marcha <strong class="font-semibold">{formatMoney(price.setupCents, currencyForCountry(country))}</strong></p>
      <p class="mt-1 text-sm text-mist">Incluye configuración y pruebas hasta el inicio del mes siguiente. Después, {formatMoney(price.monthlyCents, currencyForCountry(country))} al mes por adelantado.</p>
      <p class="mt-5 text-base font-semibold text-ink">Incluye {price.conversations.toLocaleString('es-ES')} conversaciones al mes{price.appointmentOperations ? ` y ${price.appointmentOperations.toLocaleString('es-ES')} operaciones de cita` : ''}</p>
      <p class="mt-4 text-base font-semibold text-brand-deep">Alcance y volumen fijados antes de pagar.</p>
      <ul class="my-8 space-y-4 border-t border-ink/12 pt-7">
        {#each plan.features as feature}
          <li class="flex items-start gap-3 text-base leading-relaxed">
            <svg class="mt-1 h-5 w-5 shrink-0 text-brand-deep" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
            <span>{feature}</span>
          </li>
        {/each}
      </ul>
      <a href={`#contacto?plan=${encodeURIComponent(plan.key)}`} class:list={['mt-auto block rounded-full px-5 py-3.5 text-center font-semibold transition-colors', calendar ? 'bg-brand-deep text-white hover:bg-ink' : 'border border-ink/25 text-ink hover:bg-ink/5']}>
        Contratar {plan.shortName}
      </a>
    </article>
  {/each}
</div>
{#if catalogError}<p class="mt-4 text-sm text-red-700" role="status">{catalogError}</p>{/if}
