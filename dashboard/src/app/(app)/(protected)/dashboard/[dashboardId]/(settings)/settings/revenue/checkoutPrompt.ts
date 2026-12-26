import type { ProviderSetup } from '@/entities/payments/paymentSettings.entities';

/** Works with the script tag and the npm package, and does nothing when neither has loaded. */
export const BROWSER_CODE = `const visitRef = window.betterlytics?.visitRef?.();`;

/** For a coding agent, so always in English. */
export function checkoutPrompt({ name, checkoutCode, linkParameter }: ProviderSetup): string {
  return `Connect the ${name} checkout in this project to Betterlytics, so that a payment can be traced to the visit it came from.

1. In the browser, right when the buyer clicks to pay, call this once:

${BROWSER_CODE}

It returns a string, or undefined when the Betterlytics script isn't there, for example because of an ad blocker. The type definitions of the @betterlytics/tracker package may not list visitRef yet, so cast window where TypeScript complains.

2. Send the value to the server, along with the request that creates the checkout.

3. On the server, add it to the metadata of the ${name} checkout as betterlytics_ref, next to any metadata that is already there:

${checkoutCode}

Where the project makes ${name} payments or subscriptions without a checkout, add it to their metadata instead.

4. Where the project opens a ${name} payment link instead, add the value to the link as the query parameter ${linkParameter}.

Rules:
- Without a value, leave it out. The checkout must work exactly as it does now.
- Make a new value for every checkout. Don't store it, log it or use it for anything else.
- Change nothing else.`;
}
