import { describe, expect, it } from 'vitest';
import { computeJsonEtag, etagMatches, sendJsonWithEtag } from './httpCache.js';

function fakeRes() {
  return {
    headers: {},
    statusCode: 200,
    body: undefined,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(c) {
      this.statusCode = c;
      return this;
    },
    send(b) {
      this.body = b;
      return this;
    },
    end() {
      return this;
    },
  };
}

describe('httpCache', () => {
  it('gera ETag estável e diferente para corpos distintos', () => {
    expect(computeJsonEtag('{"a":1}')).toBe(computeJsonEtag('{"a":1}'));
    expect(computeJsonEtag('{"a":1}')).not.toBe(computeJsonEtag('{"a":2}'));
  });

  it('compara If-None-Match com listas, fraco e curinga', () => {
    const etag = computeJsonEtag('x');
    expect(etagMatches(etag, etag)).toBe(true);
    expect(etagMatches(`"zzz", ${etag}`, etag)).toBe(true);
    expect(etagMatches('*', etag)).toBe(true);
    expect(etagMatches('"outro"', etag)).toBe(false);
    expect(etagMatches(undefined, etag)).toBe(false);
  });

  it('responde 200 com corpo e depois 304 com o mesmo ETag', () => {
    const body = { ok: true, users: [1, 2] };
    const first = fakeRes();
    sendJsonWithEtag({ headers: {} }, first, body);
    expect(first.statusCode).toBe(200);
    expect(first.headers['Cache-Control']).toBe('private, no-cache');
    expect(JSON.parse(first.body)).toEqual(body);

    const second = fakeRes();
    sendJsonWithEtag({ headers: { 'if-none-match': first.headers.ETag } }, second, body);
    expect(second.statusCode).toBe(304);
    expect(second.body).toBeUndefined();

    const third = fakeRes();
    sendJsonWithEtag({ headers: { 'if-none-match': first.headers.ETag } }, third, { ok: true, users: [3] });
    expect(third.statusCode).toBe(200);
  });
});
