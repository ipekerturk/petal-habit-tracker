# Teknoloji seçimi

| Teknoloji | PETAL'daki iş | Seçim gerekçesi ve alternatif |
| --- | --- | --- |
| HTML, CSS ve Vanilla JavaScript | `index.html`, `style.css`, `script.js` | Browser'ın native form, dialog, checkbox ve history davranışlarını doğrudan öğrenirsin. React, component sayısı ve karmaşıklık büyüdüğünde değerlendirilebilir. |
| ES modules | Browser'da `<script type="module">`, Node'da `.mjs` | Progress fonksiyonları iki tarafta da aynı `import` ile kullanılabilir. Bundler, kaynak dağıtımı veya TypeScript gibi bir ihtiyaç doğduğunda eklenebilir. |
| Node.js 24 ve Express 5 | [server/app.mjs](../server/app.mjs) | Aynı JavaScript diliyle HTTP ve async I/O izlenebilir. Node'un `http` modülüyle middleware sırasını ve request parsing'i elle kurmak mümkün. Express bunları küçük bir router ile sunar. |
| PostgreSQL 17 ve `pg` | [postgres.mjs](../server/repositories/postgres.mjs) | PK, FK, unique constraint ve transaction ilişkisel kuralları korur. SQLite tek makine için daha hafif olabilir. PostgreSQL ayrı database servisini ve SQL bağlantı yönetimini öğretir. |
| bcryptjs ve express-session | [accounts.mjs](../server/services/accounts.mjs), [app.mjs](../server/app.mjs) | bcrypt algorithm'i JavaScript implementasyonu ile kullanılır. Server-side session, logout sırasında session kaydını geçersiz kılar. JWT farklı servisler arasında taşınabilir token gereksinimi olduğunda değerlendirilebilir. |
| Helmet ve express-rate-limit | [app.mjs](../server/app.mjs), [routes.mjs](../server/routes.mjs) | Üretim HTTP header ve rate-limit davranışlarını Express'te merkezi kurar. WAF veya distributed rate limiter, birden fazla instance ve daha geniş bir trafik profili için değerlendirilebilir. |
| Node test runner ve Supertest | [tests/](../tests/) | Node runner ile ekstra test framework'ü gerekmez. Supertest Express app'i HTTP boundary'sinden kurar. Jest, daha kapsamlı mock veya frontend ekosistemi ihtiyacında değerlendirilebilir. |
| Docker Compose | [Dockerfile](../Dockerfile), [compose.yaml](../compose.yaml) | App ve PostgreSQL'i bağımsız process olarak aynı tanımdan başlatır. Manual setup, native PostgreSQL ile pool ve port ayarlarını daha görünür kılar. |
| Git ve GitHub Actions | Lokal commit geçmişi, [ci.yml](../.github/workflows/ci.yml) | Her değişiklikte testleri aynı adımlarla tekrarlar. Railway veya Render gibi bir platformun deploy pipeline'ı, test workflow'undan ayrı yönetilebilir. |

Browser'daki chart bir HTML listesi ve CSS bar'larından oluşur. [progress-view.mjs](../lib/progress-view.mjs) her bar'a `--day-progress` custom property verir ve screen reader metnini üretir. Chart.js, daha çok chart türü veya büyük veri setleri gerektiğinde uygun bir alternatif olabilir. PETAL'ın en büyük tek chart'ı bir ayın gün sayısı kadardır.

## Alıştırma

`package.json` dosyasında `dependencies` ve `devDependencies` bölümlerini karşılaştır. `supertest` neden development grubunda? Ardından Dockerfile'daki `npm ci --omit=dev` satırının hangi paketi image dışında bıraktığını ve production uygulamanın buna neden ihtiyaç duymadığını açıkla.
