# Karşılama ekranı ve kullanım turu

## Neden
Siteye ilk giren kişi (proje sahibi dahil) aracın ne yaptığını anlamıyor. Hedef: hiç bilmeyen biri,
ilk ekranda ne işe yaradığını, turun sonunda da sonucu nasıl okuyacağını anlasın.

Kapsam dışı: üyelik, karar kurallarında değişiklik, yeni bağımlılık, İngilizce arayüz.

## Seçenekler
- **A. Karşılama ekranı + ekran üstünde tur (seçildi):** neye bakılacağını yerinde gösterir. En çok iş.
- **B. Tek uzun sayfa:** basit, ama geçiş zayıf ve rehber atlanır.
- **C. Ayrı rehber sayfası:** kolay, ama okurken araç görünmez.

## 1. Karşılama ekranı
- Başlık: **Projen gereğinden ağır mı?**
- Metin: "GitHub linkini ver. Paketlerinin ne kadar yük getirdiğini, hangisini çıkarabileceğini ve kodda nerede kullandığını gösterelim."
- Üç adım: **Linki yapıştır** → **Kararı gör** → **Koddaki kanıta bak**
- Not: "Üyelik yok. Depodaki kod çalıştırılmaz."
- Düğmeler: **Araca geç** (ana) ve **Nasıl çalışır?** (araca geçip turu başlatır)

İlk ziyarette açılır. Geçildikten sonra tarayıcı bunu hatırlar; başlıktaki "Depo analizi"ne basınca geri gelir.

## 2. Geçiş
Karşılama yukarı kayıp solarken araç belirir (yaklaşık 400 ms). Cihazda hareket azaltma açıksa anında geçer.

## 3. Tur
Başlıkta her zaman **Rehber** düğmesi. İlgili alan vurgulanır, gerisi kararır; yanında kısa bir kutu,
"adım n/6", **Geri**, **İleri**, **Kapat**. Esc kapatır, klavyeyle gezilir, telefonda kutu ekranın altında durur.

| Adım | Vurgulanan | Metin |
|---|---|---|
| 1 | Link kutusu | İncelemek istediğin GitHub projesinin adresini buraya yapıştır. |
| 2 | Örnek depolar | Linkin yoksa örnek dene. "İleri"ye basınca bir örneği senin için inceleyeceğiz. |
| 3 | Dört özet kutusu | Projenin paketleri ne kadar yer kaplıyor. Paket, başkasının yazıp projene eklediğin hazır koddur. |
| 4 | Önce bunlara bakın | Vaktin azsa buradan başla. |
| 5 | Bağımlılık listesi | Çıkarılabilir: Node.js bunu zaten yapıyor. İncele: bir bak. Gerekli: çıkarmak için sebep bulunamadı. |
| 6 | Kod kanıtı | Karar tahmin değil: paketin kullanıldığı satır burada. |

- 3-6. adımlar bir rapor ister. Ekranda rapor varsa o kullanılır, yoksa `sindresorhus/np` örneği analiz edilir.
- Örnek analiz edilemezse (istek sınırı, sunucu uykuda) kutu hatayı söyler, **Tekrar dene** ve **Kapat** sunar.
- Tur için yapılan analiz "Son analizler"e yazılmaz.

## Kısıtlar ve uygulayana kalan
- Düz HTML, CSS, JavaScript; mevcut renkler. Sunucunun güvenlik başlığı satır içi script ve stile izin vermiyor.
- Temel: `depo-analizi`. Önce `claude/eager-archimedes-0so3td` birleştirilir (`np` örneği ve küçük düzeltmeler orada).
- Dosya düzeni, animasyon eğrisi ve vurgulama tekniği uygulayana kalır.

## Bitti sayılması
`npm test` geçer; 390 ve 1280 px'te karşılama, geçiş ve altı adım tarayıcıda denenir.
