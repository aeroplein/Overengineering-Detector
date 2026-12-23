# Overengineering Detector: Gereksinim Dokümanı

**Sürüm:** 0.2 (taslak) · **Tarih:** 23 Aralık 2026 · **İncelenen kod:** `9e02c66`

Bu doküman iki soruya cevap verir: **Bu proje bugün ne yapıyor?** ve **Bundan sonra ne yapmalı?**
İlk kısım koddan ve çalıştırılmış uygulamadan çıkarıldı. İkinci kısım öneridir, [Bölüm 12](#12-karar-bekleyen-konular)'deki kararlarla kesinleşir.

| Etiket | Anlamı |
|---|---|
| ✅ Var | Kodda var ve çalışıyor |
| ⚠️ Eksik | Kodda var ama hatalı ya da yarım |
| 🆕 Öneri | Kodda yok, eklenmesi öneriliyor |

**İçindekiler:** [1 Özet](#1-proje-ne-işe-yarıyor) · [2 Bu hangi sürüm?](#2-bu-hangi-sürüm) · [3 Hedef kitle](#3-hedef-kitle-ve-roller) · [4 Kapsam](#4-kapsam) · [5 Use case'ler](#5-use-caseler) · [6 Fonksiyonel gereksinimler](#6-fonksiyonel-gereksinimler) · [7 Kalite gereksinimleri](#7-kalite-gereksinimleri) · [8 Mimari](#8-mimari) · [9 Veritabanı](#9-veritabanı) · [10 Sequence diyagramları](#10-sequence-diyagramları) · [11 Puanlama](#11-puanlama-nasıl-çalışıyor) · [12 Kararlar](#12-karar-bekleyen-konular) · [13 Yol haritası](#13-önerilen-yol-haritası)

---

## 1. Proje ne işe yarıyor?

**Tek cümleyle:** Bir yazılım projesi için seçilen teknolojilerin, projenin büyüklüğüne göre **fazla mı, az mı, yerinde mi** olduğunu puanlayan bir web uygulaması.

**Çözdüğü problem:** Günde 50 kişinin gireceği bir portfolyo sitesi için Kubernetes, AWS ve Redis kurmak gereksizdir (*overengineering*). Günde 10.000 kullanıcılı kurumsal bir sistemi yalnızca React ve Node.js ile, veritabanı olmadan kurmak ise yetersizdir (*underengineering*). Uygulama bu uyumsuzluğu gösterir.

**Kullanıcı ne yapar?**

1. Kayıt olur, giriş yapar.
2. Projesini tanımlar: ad, günlük kullanıcı sayısı, ölçek (Personal / Startup / Enterprise).
3. Kullandığı teknolojileri listeden **elle** işaretler.
4. **Analyze** düğmesine basar.
5. Puan, risk seviyesi, uyarılar ve öneriler görür. İsterse farklı bir senaryo dener, iki projeyi karşılaştırır ya da raporu yazdırır.

![Çalışma alanı: solda projeler, sağda proje formu ve teknoloji seçimi](images/ui-workspace.png)

![Analiz sonucu: puan, grafikler, uyarılar ve öneriler](images/ui-analysis.png)

### Ne yapmıyor?

Adından farklı şeyler beklenebileceği için açıkça yazıyoruz:

- **Kod okumaz.** GitHub deposunu ya da `package.json` dosyasını taramaz. Bildiği tek şey kullanıcının işaretledikleridir.
- **Yapay zekâ kullanmaz.** Kodda "AI explanation" diye geçen metin, sabit bir cümle kalıbına sayıların yerleştirilmesidir. Hiçbir modele istek gitmez.
- **Proje paylaşmaz.** Formda "Public" seçeneği var ama bir etkisi yok. Public proje de yalnızca sahibine görünür.

---

## 2. Bu hangi sürüm?

Depodaki ipuçları bunun **bir ders projesi olarak yazılmış, senin bilgisayarından gelen sürüm** olduğunu düşündürüyor:

| İpucu | Nerede |
|---|---|
| Dosya yolu `Downloads/OverEngineeringDetector_swagger_fixed_port3001/` klasörünü gösteriyor | `EXPLAIN.md` |
| "Beyond the **required** CRUD", "educational purposes", "your institution's policies" | `README.md` |
| Tek commit var: 21 Mayıs 2026, "initial commit" | git geçmişi |

Yani bu, hatırladığın legacy sürümün kendisi ya da "Swagger + port 3001" düzeltmesi yapılmış hâli olabilir. **Depoda karşılaştırılacak ikinci bir sürüm yok**, bu yüzden kesin söylenemez. Bkz. [K1](#12-karar-bekleyen-konular).

---

## 3. Hedef kitle ve roller

**Karar (K2): Bu bir portfolyo projesi.** Bu yüzden iki ayrı kitle var: ürünü kullanan ve projeyi değerlendiren. Kullanan kitle kodda yazmıyor, özelliklerden çıkarıldı.

| Öncelik | Kim? | Neye ihtiyacı var? |
|---|---|---|
| Değerlendiren | **İşe alım uzmanı / teknik mülakatçı** | Birkaç dakikada projeyi anlamak, kurulum yapmadan denemek, temiz ve test edilmiş kod görmek |
| Birincil kullanıcı | **Öğrenci / junior geliştirici** | "Bu projeye bu kadar teknoloji gerekli mi?" sorusuna gerekçeli bir cevap |
| İkincil kullanıcı | **Küçük ekip ya da startup kurucusu** | Başlamadan önce alternatif stack'leri kıyaslamak |
| İkincil kullanıcı | **Eğitmen / mentor** | Mimari tartışmasını somut bir puan üzerinden yürütmek |

**Enterprise mimarları hedef kitle değil.** "Enterprise" yalnızca bir ölçek seçeneği. Ekip büyüklüğü, bütçe, güvenlik ya da mevzuat gibi kurumsal kararları belirleyen bilgiler sorulmuyor.

### Sistemdeki roller

| Rol | Ne yapabilir? | Nasıl alınır? |
|---|---|---|
| **Ziyaretçi** | Kayıt, giriş | Varsayılan |
| **Kullanıcı** | Kendi projeleri, analiz, simülasyon, karşılaştırma, bilgi bankası | Kayıt olarak |
| **Admin** | Teknoloji kataloğu ve bilgi bankası | E-postası `ADMIN_EMAIL` ayarıyla aynı olan hesap |

Admin ekranında proje ve analiz bölümleri gizlidir. Bu kısıt yalnızca arayüzde var, API admin'in proje oluşturmasına izin verir.

---

## 4. Kapsam

### Önerilen v1 kapsamı

Amaç özellik sayısını artırmak değil, **var olanı güvenilir ve kolay denenir hâle getirmek**. Tek yeni özellik önerisi demo girişidir. Ana özellik puanlama ve puanlama şu an kendisiyle çelişiyor ([Bölüm 11](#çelişkiler)).

| Kapsam içinde | Kapsam dışında |
|---|---|
| Hesap açma, giriş, çıkış | Depodan / `package.json`'dan otomatik teknoloji tespiti |
| Proje oluşturma, düzenleme, silme | Gerçek yapay zekâ entegrasyonu |
| Katalogdan teknoloji seçimi | Public proje paylaşımı, topluluk, yorum |
| Puanlama, uyarı ve öneriler | Takım hesabı, ortak düzenleme |
| Analiz geçmişi | Ödeme, abonelik |
| What-if simülasyonu | Mobil uygulama |
| İki projeyi karşılaştırma | Şifre sıfırlama, e-posta doğrulama, SSO |
| Rapor yazdırma | Bütçe / ekip büyüklüğü gibi yeni girdiler |
| Bilgi bankası ve admin katalog yönetimi | |
| **Puanlama ve kurulum hatalarının giderilmesi** | |
| **Canlı demo ve tek tıkla demo girişi** (🆕 öneri) | |

Kapsam dışı kalanlar "kötü fikir" değil, "v1'de yok" demek. Bu araç gereksiz karmaşıklığı ölçtüğü için kendisi de sade kalmalı.

### Varsayımlar ve kısıtlar

- Kullanıcının verdiği bilgi doğru kabul edilir.
- Puan bir uzman görüşü değil, tartışma başlatan bir göstergedir. Ağırlıkların bilimsel bir kaynağı yok.
- Mevcut teknoloji korunur: Express, PostgreSQL, framework'süz HTML/CSS/JS.

---

## 5. Use case'ler

```mermaid
flowchart LR
    V["👤 Ziyaretçi"]
    U["👤 Kullanıcı"]
    A["👤 Admin"]

    subgraph S["Overengineering Detector"]
        UC1(["UC-01 Kayıt ol"])
        UC2(["UC-02 Giriş / çıkış yap"])
        UC3(["UC-03 Projelerini yönet"])
        UC4(["UC-04 Teknoloji seç"])
        UC5(["UC-05 Projeyi analiz et"])
        UC6(["UC-06 Geçmişi gör"])
        UC7(["UC-07 What-if dene"])
        UC8(["UC-08 İki projeyi karşılaştır"])
        UC9(["UC-09 Raporu yazdır"])
        UC10(["UC-10 Bilgi bankasını oku"])
        UC11(["UC-11 Teknoloji kataloğunu yönet"])
    end

    V --- UC1
    V --- UC2
    U --- UC2
    U --- UC3
    U --- UC4
    U --- UC5
    U --- UC6
    U --- UC7
    U --- UC8
    U --- UC9
    U --- UC10
    A --- UC2
    A --- UC10
    A --- UC11
    UC5 -. "include: seçimi kaydeder" .-> UC4
    UC9 -. "extend: analizden sonra" .-> UC5
```

### UC-05 Projeyi analiz et (ana senaryo)

| | |
|---|---|
| **Aktör** | Kullanıcı |
| **Ön koşul** | Giriş yapılmış, en az bir proje var ve seçili |
| **Ana akış** | 1. Teknolojileri işaretler. 2. **Analyze**'a basar. 3. Sistem seçimi kaydeder. 4. Puan, uyarı ve önerileri hesaplar. 5. Sonucu geçmişe yazar. 6. Grafikleri ve metni gösterir. |
| **Alternatif** | Proje seçili değil → "Select a project first." · Hiç teknoloji yok → analiz yine çalışır, ölçeğe göre "underengineered" çıkabilir · Proje başkasına ait → 404 |
| **Son koşul** | Geçmişe yeni ve değiştirilemez bir kayıt eklenir |

### UC-07 What-if dene

| | |
|---|---|
| **Aktör** | Kullanıcı |
| **Ön koşul** | Bir proje seçili |
| **Ana akış** | 1. Farklı günlük kullanıcı sayısı ve ölçek girer, isterse teknoloji işaretlerini değiştirir. 2. **Run what-if**'e basar. 3. Sistem aynı puanlamayı bu değerlerle yapar. 4. Sonucu gösterir. |
| **Son koşul** | **Hiçbir şey kaydedilmez.** Proje ve geçmiş aynı kalır |

### UC-11 Teknoloji kataloğunu yönet

| | |
|---|---|
| **Aktör** | Admin |
| **Ana akış** | Teknoloji ekler, düzenler ya da pasife alır: ad, kategori, ağırlık (1–10), açıklama, uygun kullanım, riskler, alternatifler, doküman linki |
| **Kural** | Silme kalıcı değildir, kayıt pasife alınır ve seçim listesinden kalkar |
| **Son koşul** | Sonraki analizler yeni ağırlığı kullanır, geçmiş puanlar değişmez |

### Diğer use case'ler

| Kod | Özet | Önemli kural |
|---|---|---|
| UC-01 | E-posta ve en az 6 karakterli şifreyle kayıt, ardından otomatik giriş | E-posta tekil |
| UC-02 | Giriş bir gün geçerlidir | Oturum, JavaScript'in okuyamadığı bir çerezde durur |
| UC-03 | Proje oluştur, düzenle, onaylayarak sil | Silinen projenin analizleri de silinir |
| UC-04 | Katalogdan çoklu seçim | Her kayıt önceki seçimin tamamının yerine geçer |
| UC-06 | Önceki analizler, yeniden eskiye | Yalnızca proje sahibi görür |
| UC-08 | Seçili projeyi bir diğeriyle kıyasla | İki proje de aynı kullanıcının olmalı |
| UC-09 | Yazdırılabilir rapor penceresi | O oturumda analiz yapılmış olmalı |
| UC-10 | Teknoloji açıklamaları | Yalnızca aktif teknolojiler |

---

## 6. Fonksiyonel gereksinimler

| Kod | Gereksinim | UC | Durum |
|---|---|---|---|
| FR-01 | E-posta ve şifreyle kayıt olunur, aynı e-posta ikinci kez kabul edilmez | 01 | ✅ |
| FR-02 | Giriş ve çıkış yapılır | 02 | ✅ |
| FR-03 | Admin yetkisi, e-postanın sahibi doğrulanmadan verilmez | 02 | ⚠️ `ADMIN_EMAIL` adresiyle ilk kayıt olan kişi admin olur. Örnek ayardaki `admin@example.com` değiştirilmezse bunu herkes yapabilir |
| FR-04 | Kullanıcı kendi projelerini oluşturur, listeler, düzenler, siler | 03 | ✅ |
| FR-05 | Kullanıcı başkasının projesine erişemez | 03 | ✅ |
| FR-06 | "Public" seçeneği ya çalışır ya da kaldırılır | 03 | ⚠️ Seçilebiliyor ama etkisi yok |
| FR-07 | Projeye katalogdan teknoloji atanır | 04 | ✅ |
| FR-08 | Pasife alınan teknoloji, onu kullanan projeden habersizce silinmez | 04, 11 | ⚠️ Listede görünmediği için sonraki "Analyze" onu projeden siler |
| FR-09 | Puan, uyarı, öneri ve rozet üretilir, geçmişe yazılır | 05 | ✅ |
| FR-10 | Puan, değerlendirme metni ve rozet **birbiriyle tutarlıdır** | 05 | ⚠️ Çelişebiliyor, bkz. [Bölüm 11](#çelişkiler) |
| FR-11 | Ekrandaki "Necessary complexity" hesaplanan değerdir | 05 | ⚠️ Gerçek değer 0 iken seçilen stack'in puanını gösteriyor |
| FR-12 | Geçmişte her analizin açıklaması görünür | 06 | ⚠️ Kaydedilmiyor, hep "No explanation saved for this run." yazıyor |
| FR-13 | What-if hiçbir şeyi kaydetmez | 07 | ✅ |
| FR-14 | What-if geçersiz girdiyi reddeder | 07 | ⚠️ `scale: "Galaxy"`, `daily_users: -5` kabul edildi |
| FR-15 | Aynı kullanıcının iki projesi karşılaştırılır | 08 | ✅ |
| FR-16 | Analiz raporu yazdırılır / PDF kaydedilir | 09 | ✅ |
| FR-17 | Kullanıcı ve admin bilgi bankasını okur | 10 | ✅ |
| FR-18 | Admin teknoloji ekler, düzenler, pasife alır | 11 | ✅ |
| FR-19 | Kategori sabit listeden seçilir | 11 | ⚠️ Serbest metin. "Blockchain" gibi tanınmayan bir kategori, ağırlığı 10 olsa bile **0 puan** sayılır |
| FR-20 | Aynı ad ve kategoriyle ikinci teknoloji eklenemez | 11 | ⚠️ Eklenebiliyor |
| FR-21 | Ziyaretçi kayıt olmadan, örnek projeler içeren ve admin yetkisi olmayan bir demo hesabıyla uygulamayı dener | 02 | 🆕 |

---

## 7. Kalite gereksinimleri

| Kod | Gereksinim | Durum |
|---|---|---|
| NFR-01 Güvenlik | Şifreler hash'lenerek saklanır (bcrypt), SQL sorguları parametrelidir | ✅ |
| NFR-02 Güvenlik | Oturum çerezi HttpOnly, SameSite=Lax, production'da Secure | ✅ |
| NFR-03 Güvenlik | Giriş denemeleri sınırlandırılır | 🆕 Sınır yok |
| NFR-04 Güvenlik | Hata cevapları iç detay sızdırmaz | ⚠️ Bozuk JSON gönderilince, `NODE_ENV=production` değilse sunucu dosya yolları görünüyor |
| NFR-05 Güvenlik | Production'da veritabanı sertifikası doğrulanır | ⚠️ Doğrulama kapalı |
| NFR-06 Güvenlik | Teşhis adresleri herkese açık değildir | ⚠️ `/db-test` girişsiz erişilebilir |
| NFR-07 Kurulum | README izlenince temiz bir bilgisayarda çalışır | ⚠️ Çalışmıyor, aşağıya bak |
| NFR-08 Test | Testler veritabanı istemez ve gerçek `.env` dosyasına dokunmaz | ⚠️ İkisi de ihlal ediliyor |
| NFR-09 Doğruluk | Aynı girdi her zaman aynı puanı verir | ✅ |
| NFR-10 Hata yönetimi | Geçersiz ID 400 döner, tüm hatalar JSON'dur | ⚠️ `/projects/abc` 500 dönüyor, bozuk JSON'a HTML dönüyor |
| NFR-11 Performans | 100 eşzamanlı kullanıcıda analiz 500 ms altında biter | 🆕 Önerilen hedef, ölçülmedi |
| NFR-12 Erişilebilirlik | Temel akışlar klavyeyle kullanılabilir (WCAG 2.1 AA) | 🆕 Önerilen hedef, denetlenmedi |
| NFR-13 Sunum | README; projenin amacını, ekran görüntüsünü ve canlı demo linkini ilk ekranda gösterir | 🆕 |
| NFR-14 Sunum | Testler her push'ta otomatik çalışır (CI) | 🆕 |

**README neden çalışmıyor?** Kurulumu adım adım denedik:

1. `npm ci` hata veriyor: kilit dosyası (`package-lock.json`) `.gitignore`'da.
2. `npm install` sonrası sunucu açılmıyor: `zod` paketi kullanılıyor ama `package.json`'da yok.
3. README `DATABASE_URL` istiyor, kod `DB_USER`, `DB_HOST`, `DB_NAME`, `DB_PASSWORD`, `DB_PORT` okuyor.
4. README'deki `init.sql` yok. Doğru sıra: `tables.sql` → `populate_data.sql` → `migration_roles_and_technology_metadata.sql`. Sonuncusu atlanırsa bilgi bankası boş kalır.

**Testler:** `npm test` başarısız. Puanlama testleri veritabanına bağlanmaya çalışıyor, ayar testleri de aynı anda gerçek `.env` dosyasını değiştiriyor. Dosyalar ayrı ayrı çalıştırılınca 8 puanlama testi (veritabanı açıkken) ve 3 ayar testi geçiyor.

---

## 8. Mimari

Tek sunuculu, katmanlı bir monolit. Bu ölçek için doğru seçim, değiştirilmesi önerilmiyor.

```mermaid
flowchart TB
    subgraph B["Tarayıcı"]
        FE["Tek sayfalık arayüz<br/>index.html · app.js · styles.css"]
    end

    subgraph N["Node.js / Express sunucusu (port 3001)"]
        ST["Statik dosyalar"]
        SW["Swagger UI<br/>/api-docs · /openapi.json"]
        MW["Kimlik ve admin kontrolü<br/>authMiddleware"]
        RT["Routes"]
        CT["Controllers + validators<br/>istek, doğrulama, cevap"]
        subgraph SV["Services"]
            AS["authService"]
            PS["projectService"]
            TS["technologyService"]
            AN["analysisService"]
            SC["scoringService<br/>puan kuralları"]
            EX["aiExplanationService<br/>metin şablonu"]
        end
    end

    DB[("PostgreSQL")]

    FE -->|"sayfa yükleme"| ST
    FE -->|"JSON + çerez"| RT
    RT --> MW --> CT
    CT --> AS & PS & TS & AN
    AN --> SC
    AN --> EX
    PS --> TS
    AS & PS & TS & AN -->|"SQL"| DB
```

Kayıt, giriş ve çıkış adresleri kimlik kontrolünden geçmez. `scoringService` veritabanı bilmeyen saf fonksiyonlardan oluşur, bu yüzden kolay test edilir ve değiştirilir.

| Katman | Teknoloji |
|---|---|
| Arayüz | HTML, CSS, vanilla JavaScript |
| Sunucu | Node.js 20+, Express 5 |
| Kimlik | JWT (1 gün), bcrypt |
| Veritabanı | PostgreSQL, `pg` ile doğrudan SQL (ORM yok) |
| Yayın ortamı | Tanımlı değil: Dockerfile, CI ya da deploy ayarı yok |

### API özeti

| Alan | Adresler | Yetki |
|---|---|---|
| Hesap | `POST /auth/register`, `/auth/login`, `/auth/logout` | Herkes |
| Proje | `GET, POST /projects` · `GET, PUT, DELETE /projects/:id` · `GET, POST /projects/:id/technologies` | Giriş |
| Katalog | `GET /technologies`, `/technologies/:id`, `/knowledge/technologies` | Giriş |
| Analiz | `POST /analysis/:id` · `GET /analysis/:id/dashboard`, `/analysis/:id/history` · `POST /analysis/:id/what-if` · `GET /analysis/compare` | Giriş |
| Yönetim | `GET, POST /admin/technologies` · `PUT, DELETE /admin/technologies/:id` | Admin |
| Sistem | `GET /health`, `/db-test`, `/openapi.json`, `/api-docs` | Herkes |

---

## 9. Veritabanı

7 tablo var. Eski `sql_scripts/mermaid-diagram.png` güncel değil: `role` alanı ve teknoloji açıklama alanları orada yok.

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : "sahibidir"
    PROJECTS ||--o{ PROJECT_TECHNOLOGIES : "kullanır"
    TECHNOLOGIES ||--o{ PROJECT_TECHNOLOGIES : "seçilir"
    PROJECTS ||--o{ ANALYSIS_RESULTS : "analiz edilir"
    ANALYSIS_RESULTS ||--o{ ANALYSIS_FLAGS : "uyarı içerir"
    ANALYSIS_RESULTS ||--o{ RECOMMENDATIONS : "öneri içerir"

    USERS {
        int id PK
        varchar email UK
        varchar password_hash
        varchar role "user | admin"
        timestamptz created_at
    }
    PROJECTS {
        int id PK
        int user_id FK
        text name
        int daily_users "0 veya üstü"
        varchar scale "Personal | Startup | Enterprise"
        varchar visibility "private | public"
        timestamptz created_at
    }
    TECHNOLOGIES {
        int id PK
        varchar name
        varchar category
        int complexity_weight "1-10"
        text description
        text best_for
        text risk_notes
        text alternatives
        text docs_url
        boolean is_active
    }
    PROJECT_TECHNOLOGIES {
        int id PK
        int project_id FK
        int technology_id FK
    }
    ANALYSIS_RESULTS {
        int id PK
        int project_id FK
        int total_score
        int frontend_score
        int backend_score
        int infrastructure_score
        text evaluation
        timestamptz created_at
    }
    ANALYSIS_FLAGS {
        int id PK
        int analysis_id FK
        varchar flag_name
        varchar severity "LOW | MEDIUM | HIGH"
    }
    RECOMMENDATIONS {
        int id PK
        int analysis_id FK
        text recommendation_text
    }
```

**Kurallar**

- Bir proje aynı teknolojiyi iki kez içeremez (`project_id` + `technology_id` tekil).
- Kullanıcı silinirse projeleri, proje silinirse analizleri, analiz silinirse uyarı ve önerileri de silinir.
- Başlangıç kataloğunda 35 teknoloji var. JavaScript ve TypeScript hem "Frontend" hem "Language" altında ayrı kayıt, ikisi birden seçilirse iki kez puanlanır.

**Eksikler**

| Eksik | Sonucu |
|---|---|
| Analizde o anki teknoloji listesi, ölçek ve kullanıcı sayısı saklanmıyor | Eski bir puanın **neden** öyle çıktığı sonradan görülemez |
| Ceza ve eksiklik puanları ile açıklama metni saklanmıyor | Geçmişte yalnızca toplam puan var, FR-12 bu yüzden eksik |
| `technologies` için ad + kategori tekilliği yok | Tohum verisi iki kez yüklenirse her şey çoğalır |
| Sık sorgulanan yabancı anahtarlarda indeks yok (`projects.user_id`, `analysis_results.project_id`) | Şimdi sorun değil, veri büyüyünce yavaşlar |

---

## 10. Sequence diyagramları

### 10.1 Giriş

```mermaid
sequenceDiagram
    actor K as Kullanıcı
    participant F as Arayüz
    participant A as API
    participant D as PostgreSQL

    K->>F: E-posta ve şifre girer
    F->>A: POST /auth/login
    A->>A: Biçim kontrolü
    A->>D: Kullanıcıyı e-postayla bul
    D-->>A: Kayıt ve şifre hash'i
    A->>A: Şifreyi karşılaştır (bcrypt)
    alt Bilgiler yanlış
        A-->>F: 401 Invalid email or password
        F-->>K: Hata mesajı
    else Bilgiler doğru
        opt E-posta ADMIN_EMAIL ile aynı ve rol farklı
            A->>D: Rolü admin yap
        end
        A-->>F: 200 + HttpOnly çerez (1 gün)
        F-->>K: Çalışma alanı açılır
    end
```

### 10.2 Analiz

```mermaid
sequenceDiagram
    actor K as Kullanıcı
    participant F as Arayüz
    participant N as API (servisler)
    participant P as scoringService
    participant D as PostgreSQL

    K->>F: Teknolojileri işaretler, Analyze'a basar
    F->>N: POST /projects/:id/technologies
    N->>D: Eski seçimi sil, yenisini yaz
    N-->>F: 200
    F->>N: POST /analysis/:id
    N->>D: Proje bu kullanıcının mı?
    alt Değil ya da yok
        N-->>F: 404
    else Evet
        N->>D: Projenin teknolojilerini getir
        N->>P: Puan, metin, uyarı, öneri, rozet
        P-->>N: Sonuç
        Note over N,D: Tek transaction
        N->>D: Analizi, uyarıları ve önerileri yaz
        N-->>F: 201 sonuç
        F->>N: GET dashboard ve history
        N-->>F: Zaman çizelgesi, öneriler, geçmiş
        F-->>K: Grafikler ve açıklama
    end
```

Sade kalması için kimlik kontrolü ve controller adımları çizilmedi.

### 10.3 What-if

```mermaid
sequenceDiagram
    actor K as Kullanıcı
    participant F as Arayüz
    participant N as analysisService
    participant P as scoringService
    participant D as PostgreSQL

    K->>F: Yeni ölçek ve kullanıcı sayısı
    F->>N: POST /analysis/:id/what-if
    N->>D: Projeyi ve teknolojileri oku
    N->>N: Projenin geçici kopyasını değiştir
    N->>P: Aynı puanlama
    P-->>N: Sonuç
    N-->>F: 200 (veritabanına yazma yok)
    F-->>K: Varsayımsal sonuç
```

---

## 11. Puanlama nasıl çalışıyor?

Kaynak: `backend/src/services/scoringService.js`

```mermaid
flowchart LR
    T["Seçilen teknolojiler"] --> S["Stack puanı<br/>ağırlıkların toplamı"]
    P["Ölçek + günlük kullanıcı"] --> G["Gerekli karmaşıklık"]
    P --> C["Ceza puanı"]
    T --> C
    S --> E["Eksiklik puanı<br/>gerekli − stack, en az 0"]
    G --> E
    S --> TO["TOPLAM =<br/>stack + ceza + eksiklik"]
    C --> TO
    E --> TO
    TO --> R["Değerlendirme, uyarı, rozet"]
```

**1. Stack puanı.** Her teknolojinin 1–10 arası ağırlığı toplanır. Örnek: SQLite 2, React 6, AWS 9, Kubernetes 10.

| Alan | Kategoriler |
|---|---|
| Frontend | Frontend, Mobile |
| Backend | Backend, Language, Database, Cache |
| Infrastructure | DevOps, Cloud |

**2. Gerekli karmaşıklık.** Personal 0, Startup 12, Enterprise 25. Günlük kullanıcı 1.000 ve üstüyse +6, 10.000 ve üstüyse +12.

**3. Ceza puanı**

| Koşul | Ceza |
|---|---|
| Personal ve 6'dan fazla teknoloji | +5 |
| Startup ve en az bir teknoloji | +4 |
| 100'den az kullanıcı varken Kubernetes, AWS, GCP, Azure ya da Redis | Her biri için +4 |
| Altyapı puanı, frontend + backend toplamından büyük | +6 |

**4. Değerlendirme.** Yukarıdan aşağı ilk uyan satır geçerlidir.

| Koşul | Sonuç |
|---|---|
| Eksiklik ≥ 20 | Underengineered for the project scale |
| Eksiklik ≥ 10 | Possibly underengineered |
| Toplam ≥ 55 | Highly overengineered |
| Toplam ≥ 35 | Possibly overengineered |
| Toplam ≥ 20 | Moderately complex but acceptable |
| Diğer | Reasonable stack |

**5. Uyarılar**

| Uyarı | Önem | Ne zaman? |
|---|---|---|
| `MICROSERVICE_DELUSION` | HIGH | Personal ve altyapı ≥ 10 |
| `PREMATURE_OPTIMIZATION` | HIGH | 100'den az kullanıcı ve ağır altyapı aracı |
| `INFRASTRUCTURE_OVERLOAD` | HIGH | Personal ve en az 2 altyapı aracı |
| `CONTEXT_MISMATCH` | HIGH | Ceza ≥ 10 |
| `UNDERENGINEERED_FOR_SCALE` | HIGH | Eksiklik ≥ 20 |
| `THIN_STACK_FOR_SCALE` | MEDIUM | Eksiklik 10–19 |
| `RESUME_DRIVEN_DEVELOPMENT` | MEDIUM | 8'den fazla teknoloji |
| `FRONTEND_FRAMEWORK_OVERLOAD` | MEDIUM | En az 3 frontend / mobil teknoloji |
| `CLOUD_OVERKILL` | LOW | Altyapı, frontend + backend toplamından büyük |

### Çelişkiler

Kurallar gerçek kodla çalıştırıldı. **Bu, projedeki en önemli sorun**, çünkü puan ürünün kendisi.

**Örnek: Enterprise, günde 10.000 kullanıcı, React + Node.js + Express + PostgreSQL + Docker + AWS.** Gerekli karmaşıklık 37, stack 36. Neredeyse tam isabet, ama sistem üç farklı şey söylüyor:

| Sonucun geldiği yer | Dediği |
|---|---|
| Değerlendirme metni | **Possibly overengineered** |
| Yön bilgisi | **underengineering** |
| Rozet | **Balanced** |

| # | Sorun | Neden? |
|---|---|---|
| P1 | Enterprise + 10.000 kullanıcıda "Reasonable" ya da "acceptable" sonucu almak **imkânsız** | Gereken puan 37, "Possibly overengineered" sınırı 35. Sınırlar sabit, projenin ihtiyacına göre değişmiyor |
| P2 | Eksiklik de fazlalık da toplamı artırıyor. Bu projede hiç teknoloji seçmemek ile 37 puanlık uygun bir stack aynı puanı (37) alıyor | İki zıt sorun tek sayıda toplanıyor |
| P3 | Her Startup projesi, tek bir teknoloji seçse bile +4 ceza alıyor | `technologies.length` koşulunda sınır yok, muhtemelen unutulmuş |
| P4 | 1 milyon kullanıcılı Personal proje yalnızca JavaScript ile "Reasonable stack" alıyor | Kullanıcı sayısı en fazla 12 puan ekliyor, eksiklik 8'de kalıyor |

**Önerilen düzeltme:** Tek toplam yerine *stack ile ihtiyaç arasındaki farka* bakmak. Fark sıfıra yakınsa "yerinde", çok pozitifse "fazla", çok negatifse "az". Metin, rozet ve risk seviyesi aynı farktan türetilirse çelişki kalmaz.

---

## 12. Karar bekleyen konular

**Verilen karar:** K2, projenin amacı **portfolyo** (23 Aralık 2026).

| Kod | Soru | Önerim | Neyi değiştirir? |
|---|---|---|---|
| **K1** | Bu depo hatırladığın legacy sürüm mü, yoksa başka bir kopya daha mı var? | Başka kopya yoksa bunu temel al | Varsa iki sürümü karşılaştırıp kapsamı ona göre güncelleriz |
| **K3** | Puanlama yeniden tasarlansın mı? | Evet, fark temelli model | Eski puanlar yenileriyle kıyaslanamaz |
| **K4** | "Public" seçeneği ne olsun? | v1'de kaldır | Tutulursa paylaşım sayfası gerekir |
| **K5** | "AI explanation" ne olsun? | Adını "Özet" yap, model bağlama | Bağlanırsa API anahtarı, maliyet ve gizlilik gündeme gelir |
| **K6** | Arayüz dili? | Şimdilik İngilizce kalsın | Türkçe istenirse tüm metinler ve öneri kuralları çevrilir |

---

## 13. Önerilen yol haritası

| Aşama | İçerik | Bitti sayılması için |
|---|---|---|
| **1. Çalışır hâle getir** | `zod` bağımlılığı, kilit dosyası, README'nin kurulum bölümü, SQL sırası, CI (NFR-14), testlerin veritabanından ve `.env`'den ayrılması | Temiz bilgisayarda README ile açılır, `npm test` geçer, CI yeşil |
| **2. Puanlamayı düzelt** | P1–P4, FR-10, FR-11, analiz anındaki girdilerin saklanması, FR-12 | Yukarıdaki örnek üç yerde de aynı sonucu verir, her ölçek için test vardır |
| **3. Güven ve veri** | FR-03, FR-08, FR-14, FR-19, FR-20, NFR-03–06, NFR-10 | Listedeki her madde için test vardır |
| **4. Sadeleştir ve yayınla** | K4 ve K5 kararları, uzun tek sayfanın bölünmesi, demo girişi (FR-21), deploy, README sunumu (NFR-13) | Biri linke tıklayıp kayıt olmadan ilk analizini yapabilir |
