/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { makeLoginSchema, makeRegisterSchema } from './loginSchemas';
import { dictionaries } from '../i18n/dictionaries';

const arT = (k: string) => dictionaries.ar[k] ?? k;
const enT = (k: string) => dictionaries.en[k] ?? k;
const frT = (k: string) => dictionaries.fr[k] ?? k;

describe('loginSchemas messages', () => {
  it('empty email gives localized message in all languages', () => {
    expect(makeLoginSchema(arT).safeParse({ email: 'bad', password: 'x' }).error?.issues[0].message).toBe(dictionaries.ar['auth.validation.emailInvalid']);
    expect(makeLoginSchema(enT).safeParse({ email: 'bad', password: 'x' }).error?.issues[0].message).toBe(dictionaries.en['auth.validation.emailInvalid']);
    expect(makeLoginSchema(frT).safeParse({ email: 'bad', password: 'x' }).error?.issues[0].message).toBe(dictionaries.fr['auth.validation.emailInvalid']);
  });

  it('short password gives localized message in all languages', () => {
    expect(makeRegisterSchema(arT).safeParse({ name: 'a', email: 'a@b.co', password: '123' }).error?.issues[0].message).toBe(dictionaries.ar['auth.validation.passwordMin']);
    expect(makeRegisterSchema(enT).safeParse({ name: 'a', email: 'a@b.co', password: '123' }).error?.issues[0].message).toBe(dictionaries.en['auth.validation.passwordMin']);
    expect(makeRegisterSchema(frT).safeParse({ name: 'a', email: 'a@b.co', password: '123' }).error?.issues[0].message).toBe(dictionaries.fr['auth.validation.passwordMin']);
  });
});

describe('login direct text scan', () => {
  it('only branded seal letter remains in Login.tsx', () => {
    const src = readFileSync(__dirname + '/Login.tsx', 'utf8');
    const lines = src.split('\n');
    lines.forEach((line, i) => {
      if (/[\u0600-\u06FF]/.test(line)) {
        expect(line.trim()).toBe('ع');
        expect(i + 1).toBe(199);
      }
    });
  });
});
