# Overengineering Detector

Projedeki gereksiz karmaşıklığı bulmaya yardım eder.

| Sürüm | Klasör | Ne yapar |
|---|---|---|
| **v2 (güncel)** | [`depo-analizi/`](depo-analizi/) | GitHub deposunu okur, hangi bağımlılığın çıkarılabileceğini koddaki kanıtıyla gösterir. |
| v1 (eski) | [`legacy/`](legacy/) | Elle seçilen teknoloji listesini puanlayan ilk uygulama (Express + PostgreSQL). |

## v1'den v2'ye ne değişti
- Kullanıcının beyanı yerine koddaki kanıt kullanılıyor.
- Puan yerine her bağımlılık için "Çıkarılabilir", "İncele" ya da "Gerekli" kararı veriliyor.
- Veritabanı ve giriş sistemi gerekmiyor.

## Çalıştırma (v2)

```bash
cd depo-analizi
npm install
npm start
```

Eski sürümün kurulumu için [`legacy/README.md`](legacy/README.md).
