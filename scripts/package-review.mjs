import {createHash} from 'node:crypto';
import {readEnvelope} from '../src/archive.mjs';

export function inspectPackage(data) {
  const result = readEnvelope(data);
  for (const row of result.manifest.files) {
    const hash = createHash('sha256').update(result.files[row.name]).digest('hex');
    if (row.sha256 !== hash) throw Error('Manifest hash or entry mismatch');
  }
  return result;
}
