# Karşılama ve tur: uygulama planı

**Spec:** `docs/superpowers/specs/2026-12-23-karsilama-ve-tur-design.md`
**Yaklaşım:** düz HTML/CSS/JS, yeni bağımlılık yok. Tur, yerel `<dialog>` üzerinde (Esc ve odak tarayıcıdan gelir).

## Sayfanın mevcut kalıbı (uyulacak)
- DOM `el()` ve `textContent` ile kurulur; `innerHTML` yok. Göster/gizle `hidden` ile.
- Renkler `--deep`, `--mist`, `#14263f`, `#2f4568`; kart köşesi 10px; düğme köşesi 4px, 600 ağırlık.
- Satır içi script/stil yok (CSP). Metinler Türkçe, "sen" dili yalnızca karşılama ve turda.

## Görevler
- [ ] `public/app.js`: istek `requestReport(url) -> Promise<report>` olarak ayrılır; `remember` yalnızca formdan gelen analizde.
- [ ] `public/index.html`, `public/welcome.js`, `styles.css`: karşılama, geçiş, başlıktan geri dönüş.
- [ ] `public/tour.js`: 6 adım, örnek analiz, hata ve tekrar deneme.
- [ ] `test/app.test.js`: yeni dosyalar sunuluyor. Tarayıcıda 390 ve 1280 px'te uçtan uca deneme.

## Gözden kaçabilecekler (tarayıcı denemesinde sınanır)
- Analiz sürerken tur kapatılırsa rapor sonradan ekrana fırlamaz.
- Rapor açıkken başlatılan tur, kapanınca aynı görünüme döner.
- `localStorage` kapalıysa sayfa yine çalışır.
