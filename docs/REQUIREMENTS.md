# Overengineering Detector v2: Gereksinim Dokümanı

**Sürüm:** 1.0 (taslak) · **Tarih:** 23 Aralık 2026 · **İncelenen kod:** `depo-analizi` branch'i, `f1c537f`

Bu doküman **yeni sürümü (v2, [`depo-analizi/`](../depo-analizi/))** anlatır. Eski sürüm (v1, [`legacy/`](../legacy/)) yalnızca [Bölüm 2](#2-eski-sürümden-farkı)'de karşılaştırma için geçer. İçindeki bilgiler kod okunarak ve uygulama çalıştırılarak çıkarıldı.

| Etiket | Anlamı |
|---|---|
| ✅ Var | Kodda var ve çalışıyor |
| ⚠️ Eksik | Var ama hatalı ya da yarım |
| 🆕 Öneri | Kodda yok, eklenmesi öneriliyor |

**İçindekiler:** [1 Özet](#1-bu-site-ne-yapıyor) · [2 v1 farkı](#2-eski-sürümden-farkı) · [3 Hedef kitle](#3-hedef-kitle) · [4 Kapsam](#4-kapsam) · [5 Use case'ler](#5-use-caseler) · [6 Fonksiyonel gereksinimler](#6-fonksiyonel-gereksinimler) · [7 Kalite gereksinimleri](#7-kalite-gereksinimleri) · [8 Mimari](#8-mimari) · [9 Veri modeli](#9-veri-modeli-veritabanı-var-mı) · [10 Sequence diyagramları](#10-sequence-diyagramları) · [11 Karar kuralları](#11-karar-nasıl-veriliyor) · [12 Kararlar](#12-karar-bekleyen-konular) · [13 Yol haritası](#13-önerilen-yol-haritası)

---

## 1. Bu site ne yapıyor?

**Tek cümleyle:** Bir GitHub deposunun linkini alır, kodunu okur ve kullandığı npm paketlerinden **hangilerinin gereksiz olabileceğini, koddaki satırları göstererek** söyler.

**Çözdüğü problem:** Bir projeye paket eklemek tek komuttur, ama her paket boyut, güvenlik riski ve bakım yükü getirir. Çoğu zaman "bu paket hâlâ gerekli mi, Node.js bunu zaten yapmıyor mu?" sorusuna kimse dönüp bakmaz.

**Kullanıcı ne yapar?**

1. Siteyi açar. Kayıt ya da giriş yoktur.
2. GitHub linkini yapıştırır ya da hazır örneklerden birine tıklar.
3. **Genel bakış**'ta paketlerin ne kadar yer kapladığını ve önce neye bakması gerektiğini görür.
4. **Bağımlılıklar**'da her paketin kararını görür: *Çıkarılabilir*, *İncele* ya da *Gerekli*.
5. Bir pakete tıklar, kararın dayandığı kod satırlarını okur.

**Örnek:** Kodda `uuid` paketi yalnızca `v4()` için kullanılıyorsa sonuç *Çıkarılabilir* olur ve yerine Node.js'in kendi `crypto.randomUUID()` fonksiyonu önerilir.

![Giriş ekranı: örnek depolar ve kural listeleri](images/v2-giris.png)

![Genel bakış: paket sayısı, kurulum boyutu, ağırlık ve kullanım grafiği](images/v2-genel-bakis.png)

![Bağımlılıklar: her paketin kararı ve sağda kod kanıtı](images/v2-bagimliliklar.png)

### Ne yapmıyor?

- **Paketi senin yerine silmez**, kodu değiştirmez. Yalnızca rapor verir.
- **Depodaki kodu çalıştırmaz**, `npm install` yapmaz. Dosyaları metin olarak okur.
- **Yapay zekâ kullanmaz.** Kararlar sabit kurallardan gelir, aynı kod aynı kararı alır.
- **Mimariyi değerlendirmez.** "Kubernetes gereksiz" ya da "bu sınıf fazla soyut" demez. "Overengineering"in yalnızca *gereksiz bağımlılık* kısmına bakar.

---

## 2. Eski sürümden farkı

| | v1 (`legacy/`) | v2 (`depo-analizi/`) |
|---|---|---|
| Girdi | Kullanıcı teknolojileri elle işaretler | GitHub linki |
| Dayanak | Kullanıcının beyanı | Koddaki satırlar |
| Çıktı | 0'dan başlayan bir puan | Paket başına karar ve gerekçe |
| Giriş / hesap | Var | Yok |
| Veritabanı | PostgreSQL, 7 tablo | Yok |
| Arayüz dili | İngilizce | Türkçe |
| Durum | Arşiv, geliştirilmiyor | **Güncel ürün** |

v2, v1'in devamı değil, aynı soruya farklı bir cevap. Kod paylaşmıyorlar.

---

## 3. Hedef kitle

**Karar: Bu bir portfolyo projesi.** Bu yüzden iki ayrı kitlesi var.

| Kitle | Kim? | Neye ihtiyacı var? |
|---|---|---|
| **Kullanan** (birincil) | Node.js / JavaScript geliştiricisi, özellikle kendi projesini sadeleştirmek isteyen öğrenci ve junior | Hangi paketi güvenle çıkarabileceğini kanıtıyla görmek |
| **Kullanan** (ikincil) | Bir projeyi devralan ya da kod inceleyen kişi | Bağımlılıkların hızlı bir özeti |
| **Değerlendiren** | İşe alım uzmanı, teknik mülakatçı | Linke tıklayıp kurulumsuz, bir dakikada ne yaptığını anlamak |

**Hedef kitle olmayanlar:** Python, Java gibi başka dillerle çalışanlar, özel (private) depolar, büyük monorepo'su olan şirketler.

Kullanan kitle kodda yazmıyor, özelliklerden çıkarıldı.

### Aktörler

| Aktör | Rolü |
|---|---|
| **Ziyaretçi** | Tek kullanıcı türü. Hesap ve rol yok |
| **GitHub** | Deponun arşivini verir |
| **npm kayıt sistemi** | Paketlerin sürüm, boyut ve alt bağımlılık bilgisini verir |

---

## 4. Kapsam

| Kapsam içinde | Kapsam dışında |
|---|---|
| Herkese açık GitHub depoları | Özel depolar, GitLab, Bitbucket |
| JavaScript ve TypeScript | Diğer diller |
| `dependencies` listesi | `devDependencies` ve peer bağımlılıklar |
| Kök klasör ya da linkte verilen alt klasör | Monorepo (`workspaces`) |
| Paket başına karar, gerekçe ve kod kanıtı | Otomatik kod değişikliği, pull request açma |
| Tahmini paket sayısı ve kurulum boyutu | Kilit dosyasına göre kesin boyut |
| 20 paketlik kural listesi (10 birebir, 10 benzer) | Yapay zekâ ile öneri |
| Son 5 analizin tarayıcıda hatırlanması | Hesap, sunucuda geçmiş, rapor paylaşma linki |
| | Güvenlik açığı taraması (`npm audit` bunu yapıyor) |

### Sınırlar

| Sınır | Değer |
|---|---|
| İndirilen arşiv | 20 MB |
| Açılmış hâli | 100 MB |
| Okunan dosya | 2.000 |
| Tek dosya | 1 MB, büyükse okunmaz ve raporda listelenir |
| İndirme süresi | 30 saniye |
| npm sorguları | 20 saniye, en fazla 800 paket |
| İstek sayısı | Ziyaretçi başına dakikada 10, toplamda 60 |
| Aynı anda analiz | 2 |

Örneğin `facebook/react` bu sınırları aştığı için analiz edilemiyor.

---

## 5. Use case'ler

```mermaid
flowchart LR
    V["👤 Ziyaretçi"]
    subgraph S["Overengineering Detector v2"]
        UC1(["UC-01 Depoyu analiz et"])
        UC2(["UC-02 Genel bakışı incele"])
        UC3(["UC-03 Paket kararını ve kanıtını gör"])
        UC4(["UC-04 Listeyi filtrele, ara"])
        UC5(["UC-05 Örnek depo dene"])
        UC6(["UC-06 Son analizi tekrarla"])
        UC7(["UC-07 Kuralları oku"])
    end
    G["🌐 GitHub"]
    N["🌐 npm"]

    V --- UC1
    V --- UC2
    V --- UC3
    V --- UC4
    V --- UC5
    V --- UC6
    V --- UC7
    UC5 -. include .-> UC1
    UC6 -. include .-> UC1
    UC4 -. extend .-> UC3
    UC1 --- G
    UC1 --- N
```

### UC-01 Depoyu analiz et (ana senaryo)

| | |
|---|---|
| **Aktör** | Ziyaretçi. Destekleyen: GitHub, npm |
| **Ön koşul** | Depo herkese açık ve `package.json` içeriyor |
| **Ana akış** | 1. Linki yapıştırır, **Analiz et**'e basar. 2. Sistem linki doğrular. 3. Depoyu GitHub'dan belleğe indirir. 4. Kodda hangi paketin nerede kullanıldığını bulur. 5. Her pakete karar verir. 6. npm'den boyutları hesaplar. 7. Genel bakış açılır. |
| **Son koşul** | Rapor ekranda. Sunucuda hiçbir şey saklanmaz, tarayıcı linki ve özeti hatırlar |

**Hata durumları**

| Durum | Cevap |
|---|---|
| Link GitHub linki değil | 400 "Bağlantı https://github.com/sahip/depo biçiminde olmalı." |
| Depo yok ya da özel | 404 "Depo bulunamadı…" |
| Depo çok büyük | 413 "Depo bu aracın sınırlarından büyük…" |
| `package.json` yok ya da bozuk | 422, nedeni açıklanır |
| Monorepo | 422 "…henüz desteklenmiyor." |
| Çok fazla istek | 429 "Bir dakika sonra tekrar deneyin." |
| Aynı anda 2 analiz sürüyor | 503 "Sunucu şu an meşgul…" |
| GitHub cevap vermiyor / geç kalıyor | 502 / 504 |
| npm cevap vermiyor | Rapor yine gelir, boyutlar "bilinmiyor" görünür |

### UC-03 Paket kararını ve kanıtını gör

| | |
|---|---|
| **Ön koşul** | UC-01 tamamlandı |
| **Ana akış** | 1. Listeden, grafikteki noktadan ya da "Önce bunlara bakın" kutusundan pakete gelir. 2. Karar, gerekçe ve varsa yerine yazılacak kodu görür. 3. Dosya adı ve satır numarasıyla kanıtı okur (en fazla 10 satır, çevresiyle birlikte). |
| **Alternatif** | Paket kodda hiç geçmiyorsa "Kodda kanıt satırı yok" yazar |

### Diğer use case'ler

| Kod | Özet |
|---|---|
| UC-02 | Dört özet kutusu, ağırlık–kullanım grafiği, en fazla 4 öneri ve maliyet tablosu |
| UC-04 | Karara göre filtre, ada göre arama |
| UC-05 | Giriş ekranındaki 5 hazır depodan biriyle tek tıkla analiz |
| UC-06 | Bu tarayıcıdaki son 5 analizden birini yeniden çalıştırma |
| UC-07 | Karar kuralları ve 20 paketlik liste, analiz yapmadan okunur |

---

## 6. Fonksiyonel gereksinimler

| Kod | Gereksinim | UC | Durum |
|---|---|---|---|
| FR-01 | GitHub depo linki kabul edilir, diğer adresler reddedilir | 01 | ✅ |
| FR-02 | `…/tree/dal/klasör` linkiyle yalnızca o klasör incelenir | 01 | ✅ |
| FR-03 | Adında `/` olan branch'ler doğru okunur | 01 | ⚠️ `tree/feature/x` linki, `feature` branch'inin `x` klasörü sanılıyor |
| FR-04 | `import`, `require`, dinamik `import()` ve yeniden dışa aktarma bulunur | 01 | ✅ |
| FR-05 | Her pakete *Çıkarılabilir*, *İncele* ya da *Gerekli* kararı verilir | 01, 03 | ✅ |
| FR-06 | Şüphe varsa *Çıkarılabilir* denmez (okunamayan dosya, `scripts` içinde kullanım, eski Node sürümü) | 01 | ✅ |
| FR-07 | Her karar gerekçesiyle ve kod satırlarıyla gösterilir | 03 | ✅ |
| FR-08 | Paket başına ve toplamda paket sayısı ile boyut tahmin edilir, eksik veri `+` ile işaretlenir | 02 | ✅ |
| FR-09 | "Önce bunlara bakın" yalnızca gerçekten önemli paketleri öne çıkarır | 02 | ⚠️ `expressjs/morgan`'da "basic-auth: **0,0 MB**, 1 yerde" uyarısı çıkıyor. Kural yalnızca orana bakıyor, en düşük boyut şartı yok |
| FR-10 | Liste karara göre filtrelenir, ada göre aranır | 04 | ✅ |
| FR-11 | Hazır örnekler tek tıkla çalışır | 05 | ✅ |
| FR-12 | Örneklerden en az biri *Çıkarılabilir* sonucu gösterir | 05 | ⚠️ Beş örneğin **hiçbiri** göstermiyor. Ürünün en güçlü özelliği ilk denemede görünmüyor |
| FR-13 | Son 5 analiz tarayıcıda hatırlanır | 06 | ✅ |
| FR-14 | Kurallar analizden önce okunabilir | 07 | ✅ |
| FR-15 | Okunamayan dosyalar ve incelenmeyen `package.json`'lar raporda belirtilir | 01 | ✅ |
| FR-16 | Kodda kullanılan ama `package.json`'da olmayan paketler bildirilir | 03 | 🆕 v1'in arka ucunda `zod` tam bu durumda, rapor sessiz kalıyor |
| FR-17 | Rapor linkle paylaşılır (`/?repo=sahip/depo`) | 01 | 🆕 Veritabanı gerektirmez, link açılınca analiz yeniden çalışır |

---

## 7. Kalite gereksinimleri

| Kod | Gereksinim | Durum |
|---|---|---|
| NFR-01 Güvenlik | Depodaki kod çalıştırılmaz, diske yazılmaz | ✅ |
| NFR-02 Güvenlik | Sunucu yalnızca GitHub ve npm'e istek atar, kullanıcının verdiği başka adrese gitmez | ✅ |
| NFR-03 Güvenlik | Arşiv, dosya ve süre sınırları vardır | ✅ |
| NFR-04 Güvenlik | Depodan gelen metin sayfada kod olarak çalışamaz (metin olarak yazılır, CSP başlığı var) | ✅ |
| NFR-05 Güvenlik | İstek sınırı **ziyaretçi başına** çalışır, ayrıca toplam sınır vardır | ✅ Render için `TRUST_PROXY=1` ayarlı. Yayından sonra iki farklı ağdan denenmeli |
| NFR-06 Doğruluk | Yanlış *Çıkarılabilir* kararı, kaçırılmış bir öneriden daha kötüdür. Kurallar temkinli yazılır | ✅ Kurallar böyle kurulmuş, gerçek depolarda ölçülmedi |
| NFR-07 Performans | Orta boy bir depo 5 saniyeden kısa sürede raporlanır | ✅ Tek deneme: `expressjs/express` 1,0 sn. Hedef değer öneridir |
| NFR-08 Dayanıklılık | npm cevap vermezse kararlar yine gösterilir | ✅ npm kapalıymış gibi denendi |
| NFR-09 Test | Birim ve API testleri geçer | ✅ 45 / 45 |
| NFR-10 Test | Testler otomatik çalışır | ✅ Render her yayından önce çalıştıracak şekilde ayarlı. Pull request için ayrı CI yok |
| NFR-11 Kurulum | `npm install && npm start` yeterlidir | ✅ Node.js 22+ gerekir |
| NFR-12 Yayın | Herkese açık canlı adres vardır | ⚠️ `render.yaml` hazır, depoda canlı adres yazmıyor |
| NFR-13 Erişilebilirlik | Klavye ve ekran okuyucuyla kullanılabilir (WCAG 2.1 AA) | Grafik noktaları klavyeyle açılıyor, durumlar duyuruluyor. Tam denetim yapılmadı |
| NFR-14 Görünüm | Etiketler 1280 px ekranda kesilmez | ⚠️ Bağımlılıklar tablosunda "Gerekli" etiketinin sağ kenarı kesiliyor |

---

## 8. Mimari

Tek bir Node.js sunucusu. Kalıcı durum tutmaz: sunucu yeniden başlarsa yalnızca istek sayaçları ve npm önbelleği sıfırlanır.

```mermaid
flowchart TB
    subgraph B["Tarayıcı"]
        FE["Tek sayfalık arayüz<br/>index.html · app.js · styles.css"]
        LS[("localStorage<br/>son 5 analiz")]
    end

    subgraph N["Node.js 22 / Express 5 (port 3002)"]
        APP["app.js<br/>adresler, istek sınırı, hata cevapları"]
        FR["fetchRepo.js<br/>link kontrolü, indirme, arşiv okuma"]
        AN["analyze.js<br/>raporu birleştirir"]
        SC["scanImports.js<br/>kodda paket kullanımını bulur"]
        RU["rules.js<br/>karar verir"]
        RE["replacements.js<br/>20 paketlik kural listesi"]
        ME["measure.js<br/>boyut ve paket sayısı"]
        IN["insights.js<br/>öne çıkan öneriler"]
    end

    GH["GitHub<br/>codeload.github.com"]
    NP["npm<br/>registry.npmjs.org"]

    FE -->|"POST /api/reports<br/>GET /api/rules"| APP
    FE --- LS
    APP --> FR
    APP --> AN
    APP --> ME
    APP --> IN
    AN --> SC
    AN --> RU
    RU --> RE
    FR -->|"tar.gz"| GH
    ME -->|"paket bilgisi"| NP
```

| Katman | Teknoloji |
|---|---|
| Arayüz | HTML, CSS, vanilla JavaScript, SVG grafik |
| Sunucu | Node.js 22+, Express 5 |
| Kod okuma | `@babel/parser` |
| Arşiv / sürüm | `tar`, `semver` |
| Test | Node'un kendi test aracı |
| Yayın | Render ücretsiz web servisi (`render.yaml`). Boştayken uyur, ilk açılış yaklaşık bir dakika sürebilir |

Yalnızca 4 bağımlılığı var. Gereksiz paket arayan bir araç için bu tutarlı bir tercih.

### API

| Adres | Girdi | Çıktı |
|---|---|---|
| `POST /api/reports` | `{ "url": "https://github.com/sahip/depo" }` | Rapor ([Bölüm 9](#9-veri-modeli-veritabanı-var-mı)) ya da `{ "error": { "code", "message" } }` |
| `GET /api/rules` | Yok | Birebir ve benzer paket listeleri |
| `GET /healthz` | Yok | `ok` (yayın ortamının sağlık kontrolü) |

---

## 9. Veri modeli (veritabanı var mı?)

**Veritabanı yok ve v2'nin mevcut kapsamı için gerekmiyor.** Rapor istek geldiğinde hesaplanır, cevap olarak gönderilir ve unutulur. Aynı linkle her zaman yeniden üretilebilir.

Aşağıdaki şema tablo değil, API'nin döndürdüğü raporun yapısıdır.

```mermaid
classDiagram
    direction LR
    class Rapor {
        repo : metin
        unparsed : dosya listesi
        skippedPackages : dosya listesi
    }
    class Paket {
        name : metin
        version : metin
        verdict : removable, review, required
        reason : metin
        files : sayı
        uses : sayı
        fileList : en fazla 30
    }
    class Kanit {
        file : metin
        line : sayı
        code : metin
        context : çevredeki satırlar
    }
    class Alternatif {
        text : metin
        minNode : sürüm
        partial : evet, hayır
    }
    class Agirlik {
        packages : sayı
        bytes : sayı
        complete : evet, hayır
    }
    class Istatistik {
        files : sayı
        devDependencies : sayı
        node : sürüm
    }
    class Oneri {
        name : metin
        kind : metin
        title : metin
        text : metin
    }

    Rapor "1" *-- "0..*" Paket : items
    Rapor "1" *-- "1" Istatistik : stats
    Rapor "1" *-- "1" Agirlik : totals
    Rapor "1" *-- "0..4" Oneri : insights
    Paket "1" *-- "0..10" Kanit : evidence
    Paket "1" *-- "0..1" Alternatif : replacement
    Paket "1" *-- "0..1" Agirlik : weight
```

**Nerede ne saklanıyor?**

| Yer | Ne | Ne kadar? |
|---|---|---|
| Tarayıcı (`localStorage`) | Son 5 linkin adresi ve kısa özeti | Kullanıcı silene kadar |
| Sunucu belleği | IP başına istek zamanları | Yaklaşık 1 dakika, sonra bir sonraki istekte temizlenir |
| Sunucu belleği | npm paket bilgisi önbelleği, en fazla 1.000 paket | 1 saat |
| Disk | Hiçbir şey | |

**Ne zaman veritabanı gerekir?** Yalnızca zaman içindeki değişimi göstermek, kullanıcı hesabı ya da herkese açık istatistik istenirse. Bunlar kapsam dışında.

---

## 10. Sequence diyagramları

### 10.1 Analiz (başarılı)

```mermaid
sequenceDiagram
    actor Z as Ziyaretçi
    participant F as Arayüz
    participant A as Sunucu (app.js)
    participant G as GitHub
    participant K as Kod analizi
    participant N as npm

    Z->>F: Linki yapıştırır, Analiz et
    F->>A: POST /api/reports
    A->>A: İstek sınırı ve link kontrolü
    A->>G: Depo arşivini iste
    G-->>A: tar.gz
    A->>A: Bellekte aç, JS/TS ve package.json'ları al
    A->>K: Dosyalar
    K->>K: Paket kullanımlarını bul
    K->>K: Her pakete karar ver
    K-->>A: Kararlar ve kanıtlar
    loop Her paket ve alt bağımlılığı (aynı anda en fazla 8)
        opt Önbellekte yok
            A->>N: Paket bilgisi
            N-->>A: Sürüm, boyut, bağımlılıklar
        end
    end
    A->>A: Toplamları ve önerileri hesapla
    A-->>F: 200 rapor
    F->>F: Özeti localStorage'a yaz
    F-->>Z: Genel bakış
```

### 10.2 Hata ve eksik veri

```mermaid
sequenceDiagram
    actor Z as Ziyaretçi
    participant F as Arayüz
    participant A as Sunucu
    participant G as GitHub
    participant N as npm

    Z->>F: Link
    F->>A: POST /api/reports
    alt Dakikada 10 istek aşıldı
        A-->>F: 429
    else Link geçersiz
        A-->>F: 400
    else Aynı anda 2 analiz sürüyor
        A-->>F: 503
    else Link geçerli
        A->>G: Arşiv iste
        alt Depo yok ya da özel
            G-->>A: 404
            A-->>F: 404
        else Depo çok büyük
            A->>A: İndirmeyi kes
            A-->>F: 413
        else Depo okundu, npm cevap vermiyor
            A->>N: Paket bilgisi
            N--xA: Hata ya da zaman aşımı
            A-->>F: 200, boyutlar boş
        end
    end
    F-->>Z: Türkçe hata mesajı ya da rapor
```

---

## 11. Karar nasıl veriliyor?

Kaynak: `depo-analizi/src/rules.js` ve `replacements.js`. Kurallar sırayla denenir, **ilk uyan** geçerlidir.

```mermaid
flowchart TB
    S["package.json'daki paket"] --> Q1{"Kodda ya da scripts'te<br/>kullanılıyor mu?"}
    Q1 -->|Hayır| R1["🟡 İncele<br/>kullanım bulunamadı"]
    Q1 -->|Evet| Q2{"Tüm kullanımların Node'da<br/>birebir karşılığı var mı?"}
    Q2 -->|Evet| R2["🟢 Çıkarılabilir"]
    Q2 -->|Hayır| Q3{"Benzeri olan<br/>bir paket mi?"}
    Q3 -->|Evet| R3["🟡 İncele<br/>farkı yazılır"]
    Q3 -->|Hayır| Q4{"Tek öğe, tek yerde mi<br/>kullanılıyor?"}
    Q4 -->|Evet| R4["🟡 İncele<br/>kendin yazabilir misin?"]
    Q4 -->|Hayır| R5["⚪ Gerekli"]
```

**2. adım bilerek zordur.** Paket listede olsa bile şunlardan biri varsa *Çıkarılabilir* denmez:

- Paketin yalnızca bir kısmı ya da farklı bir biçimi kullanılıyor (`uuid`'in `v1`'i gibi)
- Okunamayan bir dosyada adı geçiyor
- `scripts` içinde kullanılıyor
- Projenin desteklediği en düşük Node sürümü, karşılığı içermiyor

| Birebir karşılığı olanlar (10) | Benzeri olanlar (10) |
|---|---|
| `uuid`, `node-fetch`, `mkdirp`, `rimraf`, `isarray`, `object-assign`, `has`, `hasown`, `strip-ansi`, `abort-controller` | `axios`, `request`, `dotenv`, `nodemon`, `chalk`, `glob`, `moment`, `lodash.isequal`, `left-pad`, `body-parser` |

**Kuralların zayıf yanları**

| Durum | Sonuç |
|---|---|
| *Gerekli*, "kesinlikle gerekli" demek değildir | Listede olmayan ve birden çok yerde kullanılan her paket *Gerekli* çıkar. "Çıkarmak için kanıt yok" anlamına gelir |
| Paket yalnızca testlerde kullanılıyor | *Gerekli* çıkar. Aslında `devDependencies`'e taşınması gerekir |
| Paket yalnızca ayar dosyasında metin olarak geçiyor (`tailwindcss` gibi) | "Kullanım bulunamadı" ile *İncele* çıkar |
| `nodemon` kuralı var ama `devDependencies` incelenmiyor | Çoğu projede bu kural hiç çalışmaz |

---

## 12. Karar bekleyen konular

**Verilen kararlar:** Ürün v2, v1 arşiv. Amaç portfolyo (23 Aralık 2026).

| Kod | Soru | Önerim | Neyi değiştirir? |
|---|---|---|---|
| **K1** | Bölüm 4'teki kapsam v2'nin ilk yayını için yeterli mi? | Evet, yeni özellik eklemeden yayınla | Yayın tarihi |
| **K2** | Arayüz dili Türkçe mi kalsın? | Türkçe kalsın, README'ye İngilizce özet ekle. Yurt dışına başvurulacaksa arayüz İngilizce olmalı | Tüm metinler |
| **K3** | Ürünün adı ne? Depoda "Overengineering Detector", sitede "Depo analizi" yazıyor | Sitede de "Overengineering Detector" kullan, "Depo analizi" alt başlık olsun | Başlık, README |
| **K4** | Yayından sonra ilk ne eklensin? | Eksik bildirilen paketler (FR-16) ve paylaşım linki (FR-17). Monorepo ve `devDependencies` sonra | Sonraki sürüm |

---

## 13. Önerilen yol haritası

| Aşama | İçerik | Bitti sayılması için |
|---|---|---|
| **1. Yayına hazırla** | *Çıkarılabilir* gösteren örnek depo (FR-12), anlamsız öneriler (FR-09), kesilen etiket (NFR-14) | Bir örnek *Çıkarılabilir* sonucu verir, 0,0 MB'lık öneri çıkmaz |
| **2. Yayınla** | Render'da yayın, README'de link ve ekran görüntüsü, isim kararı (K3) | Biri linke tıklayıp bir dakika içinde *Çıkarılabilir* bir örnek görür |
| **3. Geliştir** | FR-16, FR-17, FR-03 | Her biri için test vardır |
| **4. Genişlet** | `devDependencies`, yalnızca testte kullanılan paketler, monorepo | İhtiyaç görülürse |
