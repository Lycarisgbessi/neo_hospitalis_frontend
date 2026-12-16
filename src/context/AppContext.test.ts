import { describe, it, expect } from 'vitest';
import { hashPassword, generateId, slugifyTenant, slugifyTenantBase } from './AppContext';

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


describe('slugifyTenant (multi-établissements)', () => {
  it('normalise accents, casse et espaces', () => {
    expect(slugifyTenantBase('Clinique La Grâce')).toBe('clinique-la-grace');
    expect(slugifyTenantBase('HÔPITAL Étoile du Sud')).toBe('hopital-etoile-du-sud');
  });

  it('gère les noms sans caractères valides → repli', () => {
    expect(slugifyTenantBase('***')).toBe('etablissement');
  });

  it('ajoute un suffixe aléatoire de 4 caractères', () => {
    const slug = slugifyTenant('Clinique Miséricorde');
    expect(slug.startsWith('clinique-misericorde-')).toBe(true);
    expect(slug.slice(-4).length).toBe(4);
  });

  it('garantit l’unicité contre les slugs existants', () => {
    const existing = ['clinique-x-aaaa'];
    const slug = slugifyTenant('Clinique X', existing);
    expect(slug).not.toBe('clinique-x-aaaa');
    expect(slug.startsWith('clinique-x-')).toBe(true);
  });
});
