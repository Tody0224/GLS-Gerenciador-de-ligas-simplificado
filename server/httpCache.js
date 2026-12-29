import crypto from 'node:crypto';

/** ETag fraco baseado no hash SHA-1 do corpo JSON serializado. */
export function computeJsonEtag(serializedBody) {
  const hash = crypto.createHash('sha1').update(serializedBody).digest('base64url');
  return `W/"${hash}"`;
}

/** Verifica If-None-Match (aceita lista, "*" e comparação fraca). */
export function etagMatches(ifNoneMatchHeader, etag) {
  if (typeof ifNoneMatchHeader !== 'string' || !ifNoneMatchHeader.trim()) return false;
  const strip = (value) => value.trim().replace(/^W\//, '');
  const target = strip(etag);
  return ifNoneMatchHeader
    .split(',')
    .map(strip)
    .some((candidate) => candidate === '*' || candidate === target);
}

/**
 * Envia JSON com ETag; responde 304 quando o cliente já possui o mesmo corpo.
 * Usa Cache-Control: private, no-cache (revalida via ETag) e o formato do corpo inalterado.
 */
export function sendJsonWithEtag(req, res, body) {
  const serialized = JSON.stringify(body);
  const etag = computeJsonEtag(serialized);
  res.setHeader('Cache-Control', 'private, no-cache');
  res.setHeader('ETag', etag);
  if (etagMatches(req.headers?.['if-none-match'], etag)) {
    return res.status(304).end();
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.send(serialized);
}
