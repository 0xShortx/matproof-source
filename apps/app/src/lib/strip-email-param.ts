/**
 * Removes an `email` query param from a URL (absolute or relative). Signup
 * links from matproof.com carry `?email=` for the /auth prefill; analytics
 * must never receive it. Returns the input unchanged when there is none.
 */
export function stripEmailParam<T>(value: T): T {
  if (typeof value !== 'string' || !/[?&]email=/i.test(value)) return value;
  try {
    const isAbsolute = /^[a-z][a-z\d+.-]*:/i.test(value);
    const url = new URL(value, 'https://placeholder.invalid');
    for (const key of [...url.searchParams.keys()]) {
      if (key.toLowerCase() === 'email') url.searchParams.delete(key);
    }
    const out = isAbsolute ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
    return out as T;
  } catch {
    return value.replace(/([?&])email=[^&#]*&?/gi, '$1').replace(/[?&]$/, '') as T;
  }
}

/** PostHog event properties that hold a URL. */
const URL_PROPERTIES = [
  '$current_url',
  '$pathname',
  '$referrer',
  '$initial_current_url',
  '$initial_referrer',
  '$prev_pageview_pathname',
];

type PropertyBag = Record<string, unknown> | undefined | null;

function cleanBag(bag: PropertyBag): void {
  if (!bag) return;
  for (const key of URL_PROPERTIES) {
    if (key in bag) bag[key] = stripEmailParam(bag[key]);
  }
}

/** PostHog `before_send`: strip `email` params from every URL property. */
export function stripEmailFromPostHogEvent<
  E extends { properties?: PropertyBag; $set?: PropertyBag; $set_once?: PropertyBag } | null,
>(event: E): E {
  if (!event) return event;
  cleanBag(event.properties);
  cleanBag(event.$set);
  cleanBag(event.$set_once);
  const props = event.properties as Record<string, unknown> | undefined;
  cleanBag(props?.$set as PropertyBag);
  cleanBag(props?.$set_once as PropertyBag);
  return event;
}
