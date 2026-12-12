import { describe, it, expect } from 'vitest';
import { extractJsonObject } from './ai';

describe('extractJsonObject', () => {
  it('extrait un JSON pur', () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
  });

  it('extrait un JSON entouré de markdown', () => {
    expect(extractJsonObject('Voici le résultat :\n```json\n{"champs":{"motif":"fièvre"}}\n```')).toEqual({
      champs: { motif: 'fièvre' },
    });
  });

  it('extrait le premier objet parmi du texte avant/après', () => {
    expect(extractJsonObject('préfixe {"ok":true} suffixe')).toEqual({ ok: true });
  });

  it('gère les objets imbriqués avec accolades dans les chaînes', () => {
    expect(extractJsonObject('{"t":"accollade } interne","n":2}')).toEqual({ t: 'accollade } interne', n: 2 });
  });

  it('retourne null si aucun objet', () => {
    expect(extractJsonObject('pas de json ici')).toBeNull();
  });

  it('retourne null si JSON invalide', () => {
    expect(extractJsonObject('{invalide:')).toBeNull();
  });

  it('retourne null pour une chaîne vide', () => {
    expect(extractJsonObject('')).toBeNull();
  });

  it('retourne null pour un tableau (pas un objet)', () => {
    // Le regex cherche {…} — un tableau sans objet ne matche pas
    expect(extractJsonObject('[1,2,3]')).toBeNull();
  });
});
