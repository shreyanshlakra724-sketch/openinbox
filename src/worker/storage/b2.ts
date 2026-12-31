import type { Env } from '../env';
import { R2S3Store } from './r2';

// Use only Backblaze regional endpoints. Never sign requests to an arbitrary URL.
export function backblaze(env: Env, pinned?: string | null) {
  const bucket = env.B2_BUCKET?.trim();
  const host = env.B2_ENDPOINT?.trim().toLowerCase().replace(/^https:\/\//, '').replace(/\/$/, '');
  const region = host?.match(/^s3\.([a-z]{2}-[a-z0-9-]+-\d{3})\.backblazeb2\.com$/)?.[1];
  const accessKeyId = env.B2_KEY_ID?.trim();
  const secretAccessKey = env.B2_APPLICATION_KEY?.trim();
  if (!bucket || !/^[a-zA-Z0-9-]{6,63}$/.test(bucket) || !region || !accessKeyId || !secretAccessKey) {
    throw new Error('Check the four B2 secrets and regional endpoint.');
  }
  const target = host + '/' + bucket;
  if (pinned && pinned !== target) throw new Error('Restore the original B2 bucket and endpoint before accessing stored mail.');
  const store = new R2S3Store({ accountId: '', endpoint: 'https://' + host, bucket, region, accessKeyId, secretAccessKey });
  return { store, target, bucket };
}

export async function checkBackblaze(store: R2S3Store) {
  const key = 'openinbox-selftest/' + crypto.randomUUID();
  const sample = new Uint8Array([0, 42, 255]);
  await store.put(key, sample);
  try {
    const read = await store.get(key);
    const range = await store.getRange(key, 1, 1);
    if (!read || read.length !== sample.length || !sample.every((b, i) => read[i] === b) ||
        !range || range.length !== 1 || range[0] !== 42) {
      throw new Error('Backblaze read check failed.');
    }
  } finally {
    await store.delete([key]);
  }
}
