import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOForgeCorporateGuidance, OFORGE_BRAND, OFORGE_PRODUCTS, isOForgeRelated } from '../knowledge/oforge-brand.js';
import { buildSystemText } from '../prompts.js';

test('kurumsal marka temel değerleri tanımlı', () => {
  assert.equal(OFORGE_BRAND.name, 'OForge');
  assert.equal(OFORGE_BRAND.visual.colors.forgeCrimson, '#D91E18');
  assert.equal(OFORGE_BRAND.originStory.founded, 'Ekim 2026');
  assert.match(OFORGE_BRAND.originStory.purpose, /mahremiyet odaklı/);
  assert.ok(OFORGE_BRAND.communication.rules.some(x => x.includes('KVKK')));
});

test('güncel teknik envanter altı ürünü ve teknik sınırları içerir', () => {
  assert.deepEqual(OFORGE_PRODUCTS.map(x => x.name), ['hadiGET', 'Pdfad', 'PosterForge', 'SesCebi', 'Dönüştürücü', 'FotoRitim']);
  assert.ok(OFORGE_PRODUCTS.find(x => x.name === 'hadiGET').limits.some(x => x.includes('sıfır-sunucu')));
  assert.ok(OFORGE_PRODUCTS.find(x => x.name === 'Dönüştürücü').limits.some(x => x.includes('47,4 MB')));
});

test('ürün adları ve OForge sorguları kurumsal rehberi tetikler', () => {
  assert.equal(isOForgeRelated('OForge ürünlerini anlat'), true);
  assert.equal(isOForgeRelated('Pdfad hangi işlerde kullanılır?'), true);
  assert.equal(isOForgeRelated('Bugün hava nasıl?'), false);
});

test('ürün rehberi eski PDF adlarını güncel paket adlarıyla varsayımsal eşleştirmez', () => {
  const t = buildOForgeCorporateGuidance('OForge ürün ailesini anlat');
  assert.match(t, /Pdfad = TopluPDF.*eşitliği varsayma/);
  assert.match(t, /KVKK/);
  assert.match(t, /47,4 MB/);
  assert.match(t, /Ekim 2026/);
  assert.match(t, /reklam\/izleme şişkinliğine/);
});

test('kurumsal bağlam yalnızca ilgili sorularda ayrıntılı eklenir; marka çekirdeği daima korunur', () => {
  const ordinary = buildSystemText('', null, 'simple', [{role:'user', msgText:'Bugün nasılsın?'}]);
  const brand = buildSystemText('', null, 'analysis', [{role:'user', msgText:'OForge ürünlerini ve teknik sınırlarını anlat.'}]);
  assert.match(ordinary, /OFORGE MARKA ÇEKİRDEĞİ/);
  assert.doesNotMatch(ordinary, /ÜRÜN KATALOĞU/);
  assert.match(brand, /ÜRÜN KATALOĞU/);
  assert.match(brand, /PosterForge/);
  assert.match(brand, /NAT veya güvenlik duvarı/);
});
