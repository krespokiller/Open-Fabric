// Translations filled in from what each provider publishes for developers, read on 2026-12-28. Nobody has connected them to an account yet: before one is turned on,
// send its trial notice and look at what `translate` understands. Each says where it was read.
import type { Provider } from './provider.ts';

/** https://developers.firux.co : Bre-B, one charge at a time, with its QR and its link. Pesos without cents, from 2,000 to 12,000,000. A return is not notified: it is seen by asking for the charge. */
export const firux: Provider = {
  name: 'firux', secret: 'FIRUX_WEBHOOK_SECRET',
  signature: { kind: 'hmac', header: 'firux-signature', prefix: 'v1=', over: '{time}.{body}', time: 'firux-timestamp' },
  only: { type: ['charge.paid'], livemode: ['true'] },
  where: { id: 'data.charge_id', state: 'data.status', amount: 'data.amount_paid', reference: 'data.external_reference', currency: 'data.currency', at: 'data.paid_at' },
  words: { PAID: 'received' }, amountIn: 'whole',
  ask: {
    url: 'https://api.firux.co/v1/charges', headers: { authorization: 'Bearer {{key}}', 'idempotency-key': '{{once}}' },
    body: { amount: '{{number:amount}}', external_reference: '{{reference}}' }, gives: { id: 'id', link: 'payment_url', qr: 'qr_emv', until: 'expires_at' },
  },
};

/** https://docs.mono.la/docs/guides/breb-participant : Bre-B, a QR for each charge or a key that receives many payments. In cents. The charge is asked for with a token that expires and its key arrives later in a notice, so `ask` is not enough and is left out. */
export const mono: Provider = {
  name: 'mono', secret: 'MONO_WEBHOOK_SECRET',
  signature: { kind: 'hmac', header: 'mono-signature', prefix: 'v1=', over: '{time}.{body}', timePrefix: 't=' },
  only: { 'event.type': ['collection.attempt_successful', 'collection.attempt_unsuccessful', 'collection.attempt_reversed'] },
  where: { id: 'event.data.attempt.id', state: 'event.data.attempt.state', amount: 'event.data.attempt.amount.amount', reference: 'event.data.external_id', currency: 'event.data.attempt.amount.currency', at: 'timestamp' },
  words: { successful: 'received', rejected: 'refused', failed: 'refused', reversed: 'returned' }, amountIn: 'smallest',
};

/** https://docs.wompi.co/en/docs/colombia/eventos/ : cards, PSE, Nequi and others. In cents. Their signature does NOT cover the reference: ask them for the transaction by its id before believing whose payment it is. */
export const wompi: Provider = {
  name: 'wompi', secret: 'WOMPI_EVENTS_SECRET',
  signature: { kind: 'fields', listAt: 'signature.properties', under: 'data', fields: ['timestamp'], at: 'signature.checksum' },
  only: { event: ['transaction.updated'] },
  where: { id: 'data.transaction.id', state: 'data.transaction.status', amount: 'data.transaction.amount_in_cents', reference: 'data.transaction.reference', currency: 'data.transaction.currency', at: 'sent_at' },
  words: { PENDING: 'waiting', APPROVED: 'received', DECLINED: 'refused', ERROR: 'refused', VOIDED: 'returned' }, amountIn: 'smallest',
};
