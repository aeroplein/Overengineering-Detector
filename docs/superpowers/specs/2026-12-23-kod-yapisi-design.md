# Kod yapısı bulguları

## Neden
Araç bugün yalnızca paketlere bakıyor. "Overengineering"den çoğu kişinin anladığı ise gereksiz soyutlama.
Hedef: projenin kendi kodunda, az kullanılan soyutlamaları tanım ve kullanım satırlarıyla göstermek.

Kapsam dışı: altyapı dosyaları, kodu değiştirmek, puan vermek, yapay zekâ, mimari yorumu.

## Seçenekler
- **A. Dosya dosya:** kolay, ama kimin kaç kez kullandığını bilemez.
- **B. Dosyalar arası bağlantı (seçildi):** tek yerde kullanılanı bulur. Daha çok iş.
- **C. Yapay zekâ:** esnek, ama ücretli, tutarsız ve "koddaki kanıt" ilkesini bozar.

## Kurallar
Her bulgu **İncele**'dir, hiçbiri "Çıkarılabilir" olmaz.

| Tür | Raporlanır, eğer |
|---|---|
| Aracı fonksiyon | Gövdesi yalnızca başka bir fonksiyonu aynı parametrelerle çağırıyor ve en fazla 1 yerde kullanılıyor |
| Aracı dosya | İçinde yalnızca yeniden dışa aktarma var ve en fazla 1 dosya onu içe aktarıyor |
| Tek kullanımlık üretici | Yalnızca bir nesne kurup döndürüyor ve 1 yerde çağrılıyor |
| Tek uygulamalı arayüz | TypeScript `interface` ya da `abstract class`, tam olarak 1 sınıf uyguluyor |

## Yanlış bulguyu önlemek
Temkinli davranılır: emin değilsek raporlamayız.
- `package.json`'daki `main`, `exports`, `bin` üzerinden dışarıya açılanlar raporlanmaz.
- `export default` ve çerçevenin dosya adına göre çağırdığı dosyalar (ör. Next.js sayfaları) raporlanmaz.
- Testlerdeki kullanım da sayılır.
- Modülün tamamı alınıyorsa (`import * as`, `require`) o modüldekiler "çok kullanılıyor" sayılır.
- Çözülemeyen yol takma adı (`@/...`) ya da değişkenli `import()` varsa kullanım sayan kurallar çalışmaz; raporda neden yazılır.
- Okunamayan dosya varsa mevcut uyarı bu bölümde de gösterilir.

## Ekranda
- Sol menüde üçüncü görünüm: **Kod yapısı**. Liste: tür, ad, dosya; sağda açıklama, tanım satırları ve tek kullanım.
- Genel bakışa bir kutu: "İncelenecek kod yapısı: N".
- En fazla 30 bulgu; fazlası varsa sayısı yazılır. Hiç yoksa "Kurallara takılan bir yapı bulunamadı."
- Kurallar, paket kuralları gibi analizden önce okunabilir.

## Karşılama ve tur ile ilişkisi
Sıra: önce karşılama ve tur, sonra bu. Bu bittiğinde başlık **"Projen gereğinden karmaşık mı?"** olur,
metne "gereksiz soyutlamaları da gösterelim" eklenir ve tura "Kod yapısı" adımı gelir.

## Uygulayana kalan
Sunucuda yeni bir modül; mevcut ayrıştırma (`scanImports.js`) paylaşılır, yeni bağımlılık eklenmez.
Rapor yanıtına `structure` alanı eklenir. Veri biçimi ve örnek depo seçimi uygulayana kalır.

## Bitti sayılması
Her tür ve her "raporlanmaz" durumu için test vardır. En az 3 gerçek depoda çıkan bulguların tamamı
elle kontrol edilir; kullanım sayısı yanlış olan bulgu kalmaz.
