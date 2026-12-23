# Depo analizi

Node.js 20 ve üstü. `npm install && npm start`, sonra http://localhost:3002. Testler: `npm test`.

## Kararlar (ilk eşleşen)
1. **İncele:** içe aktarım yok ve `scripts` içinde adı geçmiyor.
2. **Çıkarılabilir:** tüm kullanımlar Node'un kendi özelliğiyle karşılanıyor (`uuid` v4, `node-fetch`, `mkdirp`, `rimraf`).
3. **İncele:** adıyla içe aktarılan tek öğe, tek yerde kullanılıyor.
4. **Gerekli:** diğer her durum.

## Bilinen sınırlar
- Yalnızca herkese açık depolar, kökteki `package.json` ve `dependencies`.
- Monorepo (`workspaces`) desteklenmiyor.
- `.vue`, `.svelte`, `.astro`, bozuk ya da 1 MB üstü dosyalar okunmaz; raporda listelenir.
- Ayar dosyasında yalnızca metin olarak geçen paketler "kullanım bulunamadı" görünebilir.
- `node-fetch` karşılığı metin kontrolüne dayanır; yanıtı akış olarak kullanan kodu elle doğrulayın.
- Depodaki kod çalıştırılmaz.
