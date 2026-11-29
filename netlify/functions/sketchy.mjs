// Sketchy's server at /sketchy/api/* (path set below, so netlify.toml has no rule for it).
// Rooms and drawings live in the `sketchy` store; the sayings are bundled with the function, never sent to the page.
import { getStore } from '@netlify/blobs';
import { createApi } from '../../games/sketchy/server/api.js';
import { blobsStore } from '../../games/no-cap/server/store.js';

export default async function (req) {
  return createApi({ store: blobsStore(getStore, 'sketchy') }).handle(req);
}

export const config = {
  path: '/sketchy/api/*',
  // a party: a dozen phones and a screen checking in every couple of seconds
  rateLimit: { windowLimit: 1200, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
