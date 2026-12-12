import { describe, it, expect } from 'vitest';
import { hashPassword, generateId } from './AppContext';

describe('hashPassword', () => {
  it('produit un hash déterministe', () => {
    expect(hashPassword('secret123')).toBe(hashPassword('secret123'));
  });

  it('produit des hash différents pour des mots de passe différents', () => {
    expect(hashPassword('secret123')).not.toBe(hashPassword('secret124'));
  });

  it('préfixe le hash avec djb2$ (démo, non cryptographique)', () => {
    expect(hashPassword('test').startsWith('djb2$')).toBe(true);
  });

  it('est sensible à la casse', () => {
    expect(hashPassword('Motdepasse')).not.toBe(hashPassword('motdepasse'));
  });

  it('gère la chaîne vide sans planter', () => {
    // djb2 avec seed 5381 : la chaîne vide laisse le seed intact
    expect(hashPassword('')).toBe('djb2$1505');
  });
});

describe('generateId', () => {
  it('commence par le préfixe fourni suivi d\'un tiret', () => {
    expect(generateId('ORD').startsWith('ORD-')).toBe(true);
    expect(generateId('PAT-2026').startsWith('PAT-2026-')).toBe(true);
  });

  it('produit des IDs uniques sur un grand nombre d\'appels', () => {
    const ids = new Set(Array.from({ length: 10_000 }, () => generateId('X')));
    expect(ids.size).toBe(10_000);
  });

  it('ne contient pas de caractères du UUID source (que hex majuscules)', () => {
    const id = generateId('T');
    const suffix = id.slice('T-'.length);
    expect(/^[0-9A-F]+$/.test(suffix)).toBe(true);
  });
});
