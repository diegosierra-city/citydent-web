<script>
  import { z } from 'zod';
  import { onMount, tick } from 'svelte';
  import { scrollToTarget } from '../lib/scroll';
  import { detectCountryCode } from '../lib/geo';
  import { FALLBACK_PLANS, formatMoney, loadCommercialCatalog } from '../lib/commercialCatalog';

  const CHECKOUT_ENDPOINT =
    import.meta.env.PUBLIC_COMMERCIAL_ENDPOINT ?? 'https://api.unionmolar.com/web/comercial/checkout';
  const QUOTE_ENDPOINT =
    import.meta.env.PUBLIC_COMMERCIAL_QUOTE_ENDPOINT ?? 'https://api.unionmolar.com/web/comercial/cotizar';

  const COUNTRIES = [
    { value: 'ES', label: 'España' },
    { value: 'CO', label: 'Colombia' },
    { value: 'US', label: 'Estados Unidos' },
  ];
  const CHANNELS = [
    { value: 'web', label: 'Web' },
    { value: 'whatsapp', label: 'WhatsApp' },
    { value: 'ambos', label: 'Web y WhatsApp' },
  ];

  const schema = z.object({
    name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.').max(80, 'El nombre es demasiado largo.'),
    clinic: z.string().trim().min(2, 'Indica el nombre de tu clínica.').max(120, 'El nombre de la clínica es demasiado largo.'),
    email: z.string().trim().min(1, 'El correo profesional es obligatorio.').email('Correo no válido.'),
    phone: z.string().max(40, 'El teléfono es demasiado largo.'),
  });

  const STATUS = { IDLE: 'idle', LOADING: 'loading', SUCCESS: 'success', ERROR: 'error' };
  let plans = $state(FALLBACK_PLANS);
  let catalogError = $state('');
  let name = $state('');
  let clinic = $state('');
  let country = $state('ES');
  let email = $state('');
  let phone = $state('');
  let plan = $state('');
  let channel = $state('ambos');
  let agendasCount = $state('');
  let software = $state('');
  let message = $state('');
  let termsAccepted = $state(false);
  let honeypot = $state('');

  let status = $state(STATUS.IDLE);
  let formError = $state('');
  let fieldErrors = $state({});
  let successPanel = $state(null);
  let feedbackPanel = $state(null);
  let quote = $state(null);
  let quoteLoading = $state(false);
  let quoteError = $state('');
  let savedOrder = $state(null);
  let submissionKey = $state('');
  let submissionPayload = $state('');

  const isLoading = $derived(status === STATUS.LOADING);
  const totalLabel = $derived(quote ? formatMoney(quote.totalDueNowCents, quote.currency) : '');
  const checkoutAvailable = $derived(quote?.checkoutAvailable ?? false);
  const selectedPlan = $derived(plans.find((item) => item.key === plan));
  const includesAppointments = $derived(selectedPlan?.prices[country]?.appointmentOperations != null);

  const fieldClass =
    'w-full rounded-[0.9rem] border bg-white px-4 py-3 text-base text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-mist focus:outline-none';
  const fieldOk = 'border-ink/20 focus:border-brand-teal-deep focus:shadow-[0_0_0_3px_rgba(12,122,117,0.28)]';
  const fieldBad = 'border-red-500/70 focus:border-red-500 focus:shadow-[0_0_0_3px_rgba(220,38,38,0.18)]';
  const labelClass = 'mb-2 block text-[0.9375rem] font-semibold text-ink';
  const hintClass = 'mt-2 text-[0.8125rem] leading-relaxed text-mist';
  const chipClass =
    'inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-[0.9375rem] font-medium transition-colors duration-150 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-teal-deep has-[:focus-visible]:ring-offset-2';
  const chipOn = 'border-brand-teal-deep bg-brand-teal/12 text-brand-deep';
  const chipOff = 'border-ink/20 text-ink hover:border-brand-teal-deep/60';

  async function showSuccess() {
    status = STATUS.SUCCESS;
    await tick();
    if (!successPanel) return;
    scrollToTarget(successPanel);
    successPanel.focus({ preventScroll: true });
  }

  async function showError() {
    await tick();
    if (!feedbackPanel) return;
    const rect = feedbackPanel.getBoundingClientRect();
    if (rect.bottom > window.innerHeight - 12 || rect.top < 88) scrollToTarget(feedbackPanel, 120);
  }

  function openSales(reason) {
    const countryLabel = COUNTRIES.find((item) => item.value === country)?.label ?? country;
    const planLabel = plans.find((item) => item.key === plan)?.shortName ?? 'Aún no lo he decidido';
    const channelLabel = CHANNELS.find((item) => item.value === channel)?.label ?? 'Web y WhatsApp';
    document.dispatchEvent(new CustomEvent('unionmolar:open-sales', {
      detail: {
        reason,
        message: `Necesito orientación comercial. Plan: ${planLabel}. País: ${countryLabel}. Canal: ${channelLabel}.`,
      },
    }));
  }

  onMount(() => {
    const fromHash = new URLSearchParams(location.hash.split('?')[1] ?? '');
    const fromQuery = new URLSearchParams(location.search);
    const initialPlan = fromHash.get('plan') ?? fromQuery.get('plan') ?? '';
    if (navigator.language.toLowerCase().startsWith('en')) country = 'US';
    window.addEventListener('unionmolar:plan', (event) => {
      if (plans.some((option) => option.key === event.detail)) plan = event.detail;
    });
    detectCountryCode().then((code) => {
      if (code === 'CO' || code === 'ES') country = code;
    });
    loadCommercialCatalog().then((catalog) => {
      plans = catalog.plans;
      if (plans.some((option) => option.key === initialPlan)) plan = initialPlan;
      else if (!plans.some((option) => option.key === plan)) plan = '';
    }).catch(() => {
      catalogError = 'No se han podido actualizar los planes. Puedes recargar la página antes de contratar.';
      if (plans.some((option) => option.key === initialPlan)) plan = initialPlan;
    });
  });

  $effect(() => {
    const selectedPlan = plan;
    const selectedCountry = country;
    if (!selectedPlan || !selectedCountry) return;
    const controller = new AbortController();
    quoteLoading = true;
    quoteError = '';
    fetch(QUOTE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: selectedPlan, country: selectedCountry }),
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error ?? 'No se pudo calcular el importe.');
        quote = data.quote;
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        quote = null;
        quoteError = 'No se pudo calcular el importe. Revisa la conexión e inténtalo de nuevo.';
      })
      .finally(() => { if (!controller.signal.aborted) quoteLoading = false; });
    return () => controller.abort();
  });

  function clearFieldError(field) {
    if (!fieldErrors[field]) return;
    fieldErrors = { ...fieldErrors, [field]: '' };
  }

  function validate() {
    const parsed = schema.safeParse({ name, clinic, email, phone });
    const next = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
    }
    if (!plan) next.plan = 'Elige un plan para ver el importe y continuar.';
    if (includesAppointments && agendasCount) {
      const count = Number(agendasCount);
      if (!Number.isInteger(count) || count < 1 || count > 200) {
        next.agendasCount = 'Indica un número de profesionales entre 1 y 200.';
      }
    }
    if (!termsAccepted) next.terms = 'Debes aceptar las condiciones para contratar.';
    fieldErrors = next;
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (honeypot !== '') {
      await showSuccess();
      return;
    }
    if (!validate()) {
      formError = 'Revisa los campos señalados.';
      status = STATUS.ERROR;
      await showError();
      return;
    }
    if (!quote) {
      formError = quoteError || 'Espera a que calculemos el importe antes de continuar.';
      status = STATUS.ERROR;
      await showError();
      return;
    }

    const payload = {
      plan,
      country,
      channel,
      name: name.trim(),
      clinic: clinic.trim(),
      email: email.trim(),
      phone: phone.trim(),
      agendasCount: includesAppointments && agendasCount ? Number(agendasCount) : undefined,
      software: includesAppointments && software.trim() ? software.trim() : undefined,
      message: message.trim(),
      termsAccepted: true,
      idempotencyKey: '',
      website: honeypot,
    };
    const serialized = JSON.stringify(payload);
    if (serialized !== submissionPayload || !submissionKey) {
      submissionKey = crypto.randomUUID();
      submissionPayload = serialized;
    }
    payload.idempotencyKey = submissionKey;

    status = STATUS.LOADING;
    formError = '';
    try {
      const response = await fetch(CHECKOUT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data?.error ?? 'No se pudo crear el pedido.');
      savedOrder = data.order;
      if (data.checkout?.checkout_url) {
        window.location.assign(data.checkout.checkout_url);
        return;
      }
      await showSuccess();
    } catch (error) {
      status = STATUS.ERROR;
      formError = error instanceof Error ? error.message : 'No se pudo crear el pedido. Inténtalo de nuevo.';
      await showError();
    }
  }

  function retryCheckout() {
    if (!savedOrder?.token) return;
    status = STATUS.LOADING;
    fetch(`${CHECKOUT_ENDPOINT.replace(/\/checkout$/, '')}/pedidos/${savedOrder.token}/checkout`, { method: 'POST' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data?.error ?? 'No se pudo abrir el pago.');
        if (data.checkout?.checkout_url) window.location.assign(data.checkout.checkout_url);
        else throw new Error(data.checkout?.message ?? 'El pago todavía no está disponible.');
      })
      .catch((error) => {
        formError = error.message;
        status = STATUS.ERROR;
      });
  }
</script>

{#if status === STATUS.SUCCESS}
  <div
    bind:this={successPanel}
    tabindex="-1"
    class="rounded-[1.5rem] border border-brand-teal/40 bg-white p-7 text-center shadow-[0_30px_80px_-50px_rgba(18,36,88,0.7)] focus:outline-none md:p-10"
    role="status"
    aria-live="polite"
  >
    <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full gradient-cta text-white" aria-hidden="true">
      <svg class="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="m5 13 4 4L19 7" /></svg>
    </span>
    <h3 class="mt-5 font-display text-2xl font-semibold text-ink">Pedido guardado</h3>
    <p class="mx-auto mt-3 max-w-md text-base leading-relaxed text-mist">
      {savedOrder?.provider === 'wompi'
        ? 'Tu pedido está preparado. Continúa el pago para activar la configuración.'
        : 'Tu pedido está guardado. Te avisaremos cuando el pago con Creem esté disponible para tu país.'}
    </p>
    {#if savedOrder?.token}
      <p class="mt-4 text-sm text-mist">Referencia: {savedOrder.token}</p>
    {/if}
    {#if savedOrder?.provider !== 'wompi'}
      <button class="mt-6 rounded-full border border-ink/25 px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-ink/5" type="button" onclick={retryCheckout} disabled={isLoading}>
        Reintentar pago
      </button>
    {/if}
  </div>
{:else}
  <form
    class="rounded-[1.5rem] border border-ink/12 bg-white p-6 shadow-[0_30px_80px_-50px_rgba(18,36,88,0.7)] md:p-9"
    method="post"
    onsubmit={handleSubmit}
    novalidate
    aria-describedby="form-feedback"
  >
    <div class="hidden" aria-hidden="true">
      <label for="c-website">No llenar este campo</label>
      <input type="text" id="c-website" name="website" tabindex="-1" autocomplete="off" bind:value={honeypot} />
    </div>

    <h3 class="font-display text-2xl font-semibold text-ink">Contrata UnionMolar</h3>
    <p class="mt-3 mb-7 text-[0.9375rem] leading-relaxed text-mist">Elige el plan, revisa el importe y paga la puesta en marcha. Incluye la configuración y las pruebas hasta el inicio del mes siguiente. Sin propuestas manuales.</p>

    <fieldset>
      <legend class={labelClass}>Plan <span class="text-brand-deep">*</span></legend>
      <div class="flex flex-wrap gap-2">
        {#each plans as option}
          <label class="{chipClass} {plan === option.key ? chipOn : chipOff}">
            <input type="radio" name="plan" value={option.key} class="sr-only" bind:group={plan} onchange={() => clearFieldError('plan')} />
            {option.shortName}
          </label>
        {/each}
        <button type="button" class="{chipClass} {chipOff}" onclick={() => openSales('indeciso')}>Aún no he decidido</button>
      </div>
      {#if catalogError}<p class="mt-2 text-sm text-red-700">{catalogError}</p>{/if}
      {#if fieldErrors.plan}<p class="mt-2 text-sm text-red-700">{fieldErrors.plan}</p>{/if}
    </fieldset>

    <div class="mt-6 grid gap-5 sm:grid-cols-2">
      <div>
        <label for="c-country" class={labelClass}>País de facturación <span class="text-brand-deep">*</span></label>
        <select id="c-country" name="country" class="{fieldClass} {fieldOk}" bind:value={country}>
          {#each COUNTRIES as option}<option value={option.value}>{option.label}</option>{/each}
        </select>
        <p class={hintClass}>La moneda y la pasarela se fijan según este país.</p>
      </div>
      <div>
        <label for="c-name" class={labelClass}>Nombre <span class="text-brand-deep">*</span></label>
        <input id="c-name" name="name" required autocomplete="name" placeholder="María López" aria-invalid={Boolean(fieldErrors.name)} class="{fieldClass} {fieldErrors.name ? fieldBad : fieldOk}" bind:value={name} oninput={() => clearFieldError('name')} />
        {#if fieldErrors.name}<p class="mt-2 text-sm text-red-700">{fieldErrors.name}</p>{/if}
      </div>
      <div>
        <label for="c-clinic" class={labelClass}>Clínica <span class="text-brand-deep">*</span></label>
        <input id="c-clinic" name="clinic" required autocomplete="organization" placeholder="Clínica Dental López" aria-invalid={Boolean(fieldErrors.clinic)} class="{fieldClass} {fieldErrors.clinic ? fieldBad : fieldOk}" bind:value={clinic} oninput={() => clearFieldError('clinic')} />
        {#if fieldErrors.clinic}<p class="mt-2 text-sm text-red-700">{fieldErrors.clinic}</p>{/if}
      </div>
      <div>
        <label for="c-email" class={labelClass}>Correo profesional <span class="text-brand-deep">*</span></label>
        <input id="c-email" name="email" type="email" required autocomplete="email" placeholder="maria@tuclinica.es" aria-invalid={Boolean(fieldErrors.email)} class="{fieldClass} {fieldErrors.email ? fieldBad : fieldOk}" bind:value={email} oninput={() => clearFieldError('email')} />
        {#if fieldErrors.email}<p class="mt-2 text-sm text-red-700">{fieldErrors.email}</p>{/if}
      </div>
      <div>
        <label for="c-phone" class={labelClass}>Teléfono <span class="font-normal text-mist">(opcional)</span></label>
        <input id="c-phone" name="phone" type="tel" autocomplete="tel" placeholder="+34 600 000 000" aria-invalid={Boolean(fieldErrors.phone)} class="{fieldClass} {fieldErrors.phone ? fieldBad : fieldOk}" bind:value={phone} oninput={() => clearFieldError('phone')} />
        {#if fieldErrors.phone}<p class="mt-2 text-sm text-red-700">{fieldErrors.phone}</p>{/if}
      </div>
    </div>

    <fieldset class="mt-6">
      <legend class={labelClass}>¿Dónde quieres usarlo?</legend>
      <div class="flex flex-wrap gap-2">
        {#each CHANNELS as option}
          <label class="{chipClass} {channel === option.value ? chipOn : chipOff}">
            <input type="radio" name="channel" value={option.value} class="sr-only" bind:group={channel} />
            {option.label}
          </label>
        {/each}
        <button type="button" class="{chipClass} {chipOff}" onclick={() => openSales('orientacion')}>Necesito orientación</button>
      </div>
    </fieldset>

    {#if includesAppointments}
      <div class="mt-5 grid gap-5 rounded-[1rem] bg-ink/[0.03] p-5 sm:grid-cols-2">
        <div>
          <label for="c-agendas-count" class={labelClass}>Profesionales con agenda</label>
          <input id="c-agendas-count" name="agendasCount" type="number" min="1" max="200" step="1" placeholder="3" aria-invalid={Boolean(fieldErrors.agendasCount)} class="{fieldClass} {fieldErrors.agendasCount ? fieldBad : fieldOk}" bind:value={agendasCount} oninput={() => clearFieldError('agendasCount')} />
          {#if fieldErrors.agendasCount}<p class="mt-2 text-sm text-red-700">{fieldErrors.agendasCount}</p>{/if}
        </div>
        <div>
          <label for="c-software" class={labelClass}>Programa de gestión</label>
          <input id="c-software" name="software" maxlength="120" placeholder="Nombre del programa" class="{fieldClass} {fieldOk}" bind:value={software} />
        </div>
      </div>
    {/if}

    <div class="mt-6">
      <label for="c-message" class={labelClass}>Algo que debamos saber <span class="font-normal text-mist">(opcional)</span></label>
      <textarea id="c-message" name="message" rows="3" maxlength="2000" placeholder="Cuéntanos qué consultas se repiten más en tu clínica…" class="{fieldClass} resize-none {fieldOk}" bind:value={message}></textarea>
    </div>

    <div class="mt-6 rounded-[1rem] border border-brand-teal/30 bg-brand-teal/[0.06] p-5" aria-live="polite">
      <div class="flex items-center justify-between gap-3">
        <h4 class="font-display text-lg font-semibold text-ink">Resumen del pedido</h4>
        {#if quoteLoading}<span class="text-sm text-mist">Calculando…</span>{/if}
      </div>
      {#if quote}
        <dl class="mt-4 space-y-2 text-sm">
          {#each quote.lines as line}
            <div class="flex items-start justify-between gap-4">
              <dt class="text-mist">{line.label}</dt>
              <dd class="shrink-0 font-medium tabular-nums text-ink">{formatMoney(line.amountCents, quote.currency)}</dd>
            </div>
          {/each}
          <div class="flex items-center justify-between gap-4 border-t border-ink/10 pt-3 text-base">
            <dt class="font-semibold text-ink">Total ahora</dt>
            <dd class="font-display text-xl font-semibold tabular-nums text-ink">{formatMoney(quote.totalDueNowCents, quote.currency)}</dd>
          </div>
        </dl>
        <p class="mt-3 text-[0.8125rem] leading-relaxed text-mist">
          {quote.currency === 'COP' ? 'Impuestos incluidos. ' : ''}
          La puesta en marcha cubre la configuración y las pruebas hasta el inicio del mes siguiente. La primera mensualidad se cobrará entonces por adelantado.
        </p>
        {#if !quote.checkoutAvailable}
          <p class="mt-3 rounded-lg bg-white/70 p-3 text-[0.8125rem] leading-relaxed text-ink">El pago con Creem para este país estará disponible próximamente. Puedes guardar el pedido sin cargo.</p>
        {/if}
      {:else if quoteError}
        <p class="mt-3 text-sm text-red-700">{quoteError}</p>
      {:else}
        <p class="mt-3 text-sm text-mist">Elige un plan para ver el desglose.</p>
      {/if}
    </div>

    <label class="mt-6 flex items-start gap-3 text-[0.9375rem] leading-relaxed text-ink">
      <input type="checkbox" class="mt-1 h-4 w-4 shrink-0 accent-brand-teal-deep" bind:checked={termsAccepted} onchange={() => clearFieldError('terms')} />
      <span>
        Acepto las <a href="/legal/condiciones" class="underline underline-offset-2 hover:text-brand-deep">Condiciones del servicio</a>,
        la <a href="/legal/privacidad" class="underline underline-offset-2 hover:text-brand-deep">Política de privacidad</a>
        y el pedido con el importe indicado.
      </span>
    </label>
    {#if fieldErrors.terms}<p class="mt-2 text-sm text-red-700">{fieldErrors.terms}</p>{/if}

    <div id="form-feedback" bind:this={feedbackPanel} aria-live="polite" class:invisible={status !== STATUS.ERROR}>
      {#if status === STATUS.ERROR}
        <div class="mt-6 rounded-[1rem] border border-red-300 bg-red-50 p-4 text-sm leading-relaxed text-red-900" role="alert">{formError}</div>
      {/if}
    </div>

    <button
      type="submit"
      disabled={isLoading || !quote || quoteLoading}
      class="gradient-cta mt-7 w-full rounded-full px-8 py-4 font-semibold text-white shadow-lg shadow-brand-teal/25 transition-transform duration-150 hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:scale-100"
    >
      {#if isLoading}
        <span class="inline-flex items-center justify-center gap-2"><span class="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true"></span> Preparando tu pedido…</span>
      {:else if checkoutAvailable}
        Contratar y pagar {totalLabel}
      {:else}
        Guardar pedido para pago con Creem
      {/if}
    </button>

    <p class="mt-4 text-center text-[0.8125rem] leading-relaxed text-mist">
      Usaremos tus datos para gestionar el pedido y la puesta en marcha. No incluyas información de pacientes.
      Dudas: <a href="mailto:soporte@unionmolar.com" class="underline underline-offset-2 hover:text-brand-deep">soporte@unionmolar.com</a>.
    </p>
  </form>
{/if}
