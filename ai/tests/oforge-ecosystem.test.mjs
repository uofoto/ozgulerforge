import test from 'node:test';
import assert from 'node:assert/strict';
import { isOForgeEcosystemTalk, buildOForgeEcosystemGuidance } from '../knowledge/oforge-ecosystem.js';
import { buildSystemText } from '../prompts.js';

test('OForge references activate ecosystem guidance', () => {
  for (const text of [
    'OForge kaynak kodunu incele',
    'Oforge logosunu güncelle',
    'Bahçem uygulamasındaki sulama modülünü geliştir',
    'Ses Cebi uygulamasının senkronizasyonunu değerlendir',
    'TopluPDF sürümünü incele'
  ]) {
    assert.equal(isOForgeEcosystemTalk(text, []), true, text);
    assert.ok(buildOForgeEcosystemGuidance(text, []).includes('OFORGE ECOSYSTEM INTELLIGENCE'));
  }
});

test('unrelated garden and general questions do not activate OForge guidance', () => {
  for (const text of ['Bahçemdeki elma ağacı neden sararıyor?', 'Bugün hava nasıl?', 'JavaScriptte array map nasıl çalışır?']) {
    assert.equal(isOForgeEcosystemTalk(text, []), false, text);
    assert.equal(buildOForgeEcosystemGuidance(text, []), '');
  }
});

test('buildSystemText keeps existing brand guidance and adds ecosystem layer only for OForge', () => {
  const oforge = buildSystemText('', null, 'simple', [{ role: 'user', content: 'OForge AI kaynak kodunu incele' }]);
  assert.match(oforge, /OFORGE MARKA ÇEKİRDEĞİ/);
  assert.match(oforge, /OFORGE ECOSYSTEM INTELLIGENCE/);
  const general = buildSystemText('', null, 'simple', [{ role: 'user', content: 'Bugün hava nasıl?' }]);
  assert.doesNotMatch(general, /OFORGE ECOSYSTEM INTELLIGENCE/);
});
