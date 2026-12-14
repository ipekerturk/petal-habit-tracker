# PETAL mimarisi

PETAL, browser ve API'yi aynı origin üzerinden sunan bir **monolith**. Browser'daki HTML, CSS ve Vanilla JavaScript arayüzü oluşturur. Express endpoint'leri veriyi doğrular ve service'lere iletir. PostgreSQL kullanıcı, habit, completion, preference ve session verilerini kalıcı olarak saklar. Browser'ın temel çalışma verisi, girişten sonra `GET /api/workspace` ile yüklenen snapshot'tır.

## Önceki sürümden bugüne

Phase 2 aynı habit card template'ini Dashboard ve My Habits'te kullanıyordu. Card'ların state'i browser'daydı ve refresh sonrasında localStorage'dan geliyordu. Bu sürümde aynı template, stil, event delegation ve sayfa geçişi kullanılıyor. `script.js` artık mutasyonları `api()` üzerinden gönderir. Server başarılı response verdikten sonra state ve DOM güncellenir. `local-state.mjs` eski browser kayıtlarını yalnızca kullanıcı onaylı import için okumaya devam eder.

## Bir check-in'in katmanlar boyunca yolculuğu

```mermaid
sequenceDiagram
    participant U as Kullanıcı
    participant B as Browser script.js
    participant R as Express routes + middleware
    participant S as Habit service
    participant P as PostgreSQL repository
    participant D as PostgreSQL
    U->>B: Checkbox change
    B->>R: PUT /api/habits/:id/completions/:date
    R->>R: Session ve CSRF doğrulaması
    R->>S: Owner ID, habit ID, date, completed
    S->>S: Input ve account time zone kontrolü
    S->>P: setCompletion
    P->>D: Transaction, row lock, INSERT veya DELETE
    D-->>P: Commit
    P-->>S: Sonuç
    R-->>B: JSON response
    B-->>U: İki habit listesi ve gerçek progress güncellenir
```

## Kaynak dosyalar

| Dosya veya dizin | Sorumluluk |
| --- | --- |
| [index.html](../index.html) | Session yüklenirken görülen başlangıç alanı, auth form, navigation, Dashboard, Progress, Settings, Profile ve ortak `<template>`. |
| [style.css](../style.css), [assets/](../assets/) | Orijinal botanical kimlik, CSS variables, responsive grid, dark mode, lokal raster görsel ve favicon. |
| [script.js](../script.js) | Browser state, hash routing, form event'leri, habit CRUD, calendar render tetikleme, auth akışı ve hata mesajları. |
| [lib/api-client.mjs](../lib/api-client.mjs) | Fetch, same-origin credentials, CSRF header, timeout ve HTTP hata çevirisi. |
| [lib/progress.mjs](../lib/progress.mjs), [lib/progress-view.mjs](../lib/progress-view.mjs) | İlki environment bağımsız date ve progress fonksiyonlarıdır. İkincisi sonuçlardan browser chart, calendar ve history DOM'u üretir. |
| [lib/local-state.mjs](../lib/local-state.mjs) | Varsayılan preference verisi, kategori ve ikon listeleri, Phase 2 localStorage import parser'ı. |
| [server/index.mjs](../server/index.mjs), [server/config.mjs](../server/config.mjs) | Environment doğrulaması, connection pool, PostgreSQL session store, HTTP listen ve shutdown. |
| [server/app.mjs](../server/app.mjs), [server/routes.mjs](../server/routes.mjs) | Express composition, API middleware sırası, route'lar ve browser'a açık kaynakların allowlist'i. |
| [server/controllers/](../server/controllers/), [server/services/](../server/services/) | Controller HTTP request/response değerlerini çevirir. Service validation, date, login ve progress business rules'larını uygular. |
| [server/validation.mjs](../server/validation.mjs), [server/errors.mjs](../server/errors.mjs), [server/middleware/](../server/middleware/) | Input sözleşmesi, domain hata tipleri, session, CSRF ve merkezi hata response'ları. |
| [server/repositories/postgres.mjs](../server/repositories/postgres.mjs), [server/db/](../server/db/) | SQL, transaction, pool ve checksum kontrollü migration. |
| [tests/](../tests/) | Pure function, HTTP, security ve gerçek PostgreSQL integration testleri. |
| [package.json](../package.json), [package-lock.json](../package-lock.json) | Çalıştırma komutları, Node gereksinimi, dependency ve lockfile. |
| [Dockerfile](../Dockerfile), [compose.yaml](../compose.yaml), [.env.example](../.env.example) | Build, yerel multi-container ortam ve environment örneği. |
| [.github/workflows/ci.yml](../.github/workflows/ci.yml) | Temiz runner'da test otomasyonu. |

## Neden böyle?

Tek origin session cookie'yi sade tutar ve ayrı CORS yapılandırması gerektirmeden browser ile API'yi bağlar. Modüler monolith ile bir check-in'in izi tek process içindeki dosyalardan sürülebilir. Ayrı frontend deployment veya microservice, bağımsız ölçek gerektiğinde düşünülebilir. Şu anda ek ağ sınırları, koordinasyon ve ayrı release akışları getirir.

Business rule'ları route içindeki SQL'e gömmek başlangıçta küçük görünebilir. PETAL bir service ve repository ayırarak aynı hesaplamayı unit testte çalıştırır, route testinde memory test double kullanır ve SQL davranışını ayrıca gerçek PostgreSQL üzerinde doğrular.

## Rehber sırası

| Konu | Rehber |
| --- | --- |
| İlk çalıştırma | [HOW_TO_RUN](HOW_TO_RUN.md) · [DOCKER_GUIDE](DOCKER_GUIDE.md) |
| Kod ve teknolojiler | [TECHNOLOGY_STACK](TECHNOLOGY_STACK.md) · [FRONTEND_GUIDE](FRONTEND_GUIDE.md) · [BACKEND_GUIDE](BACKEND_GUIDE.md) |
| Veriler ve HTTP | [DATABASE_GUIDE](DATABASE_GUIDE.md) · [ERD](ERD.md) · [API_GUIDE](API_GUIDE.md) |
| Auth ve güvenlik | [AUTHENTICATION_GUIDE](AUTHENTICATION_GUIDE.md) · [SECURITY_GUIDE](SECURITY_GUIDE.md) |
| Test ve yayın | [TESTING_GUIDE](TESTING_GUIDE.md) · [VERIFICATION](VERIFICATION.md) · [GIT_GITHUB_GUIDE](GIT_GITHUB_GUIDE.md) · [Yayınlama rehberi](GITHUB_YAYINLAMA_REHBERI.md) · [CICD_GUIDE](CICD_GUIDE.md) · [DEPLOYMENT](DEPLOYMENT.md) |
| Dersler ve mülakat | [COMPUTER_ENGINEERING_CONCEPTS](COMPUTER_ENGINEERING_CONCEPTS.md) · [INTERVIEW_PREPARATION](INTERVIEW_PREPARATION.md) |

## Alıştırma

Browser DevTools'ta **Network** panelini aç. Bir habit'i tamamla ve yukarıdaki diagramdaki her adım için ilgili dosyayı bul. URL'deki habit ID ile status kodunu not et. Sonra [progress testinde](../tests/progress.test.mjs) completion sayısı değişince yüzdeyi hangi satırın hesapladığını bul.
## Proje dizin ağacı

Ağaç Git ile sürümlenen proje dosyalarını gösterir. Kurulan paketler, private environment ve runtime log'ları yerel olarak tutulur.

```text
PETAL/
├── .github/
│   └── workflows/
│       └── ci.yml
├── assets/
│   ├── petal-botanical.webp
│   └── petal-icon.svg
├── docs/
│   ├── screenshots/
│   │   ├── dashboard.jpg
│   │   └── mobile-progress.jpg
│   ├── API_GUIDE.md
│   ├── AUTHENTICATION_GUIDE.md
│   ├── BACKEND_GUIDE.md
│   ├── CICD_GUIDE.md
│   ├── COMPUTER_ENGINEERING_CONCEPTS.md
│   ├── DATABASE_GUIDE.md
│   ├── DEPLOYMENT.md
│   ├── DOCKER_GUIDE.md
│   ├── ERD.md
│   ├── FRONTEND_GUIDE.md
│   ├── GIT_GITHUB_GUIDE.md
│   ├── GITHUB_YAYINLAMA_REHBERI.md
│   ├── HOW_TO_RUN.md
│   ├── INTERVIEW_PREPARATION.md
│   ├── PROJECT_ARCHITECTURE.md
│   ├── SECURITY_GUIDE.md
│   ├── TECHNOLOGY_STACK.md
│   ├── TESTING_GUIDE.md
│   └── VERIFICATION.md
├── lib/
│   ├── api-client.mjs
│   ├── local-state.mjs
│   ├── progress-view.mjs
│   └── progress.mjs
├── server/
│   ├── controllers/
│   │   ├── accounts.mjs
│   │   └── habits.mjs
│   ├── db/
│   │   ├── migrations/
│   │   │   └── 001_initial.sql
│   │   ├── migrate.mjs
│   │   └── pool.mjs
│   ├── middleware/
│   │   ├── error-handler.mjs
│   │   └── session.mjs
│   ├── repositories/
│   │   └── postgres.mjs
│   ├── services/
│   │   ├── accounts.mjs
│   │   └── habits.mjs
│   ├── app.mjs
│   ├── config.mjs
│   ├── errors.mjs
│   ├── index.mjs
│   ├── routes.mjs
│   └── validation.mjs
├── tests/
│   ├── fixtures/
│   │   ├── api.mjs
│   │   └── memory-repository.mjs
│   ├── api.test.mjs
│   ├── database.integration.mjs
│   ├── local-state.test.mjs
│   ├── progress.test.mjs
│   └── security.test.mjs
├── .dockerignore
├── .env.example
├── .gitignore
├── compose.yaml
├── Dockerfile
├── index.html
├── LEARNING_NOTES.md
├── package-lock.json
├── package.json
├── README.md
├── script.js
└── style.css
```
