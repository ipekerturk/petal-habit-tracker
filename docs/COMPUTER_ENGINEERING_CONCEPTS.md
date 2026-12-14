# Computer Engineering kavramları

PETAL'ı çalıştırdıktan sonra aşağıdaki kavramları doğrudan kaynak kod ve testlerle eşleştir.

| Kavram | PETAL'daki örnek | İnceleme |
| --- | --- | --- |
| Programming Fundamentals | `if`, iteration, named function ve async/await. `handleHabitCompletion()` önce session'a bağlı girdiyi taşır, sonra sonuç gelirse UI'ı günceller. | [script.js](../script.js) |
| Data Structures | Completion için tarih anahtarlı object ve ID aramak için `Set`. Habit listesi sıralı bir array. | [progress.mjs](../lib/progress.mjs) |
| Algorithms | Arka arkaya gelen date key'ler streak'i oluşturur. Tarihler sıralanırken yaklaşık `O(d log d)`, streak taraması `O(d)` maliyetlidir. Bir period için `d` gün ve `h` habit üzerinde `O(d × h)` temel tarama vardır. | [progress.mjs](../lib/progress.mjs) |
| Database Management | Entity ayrımı, primary key, foreign key, normalization, transaction ve migration. | [ERD](ERD.md), [migration](../server/db/migrations/001_initial.sql) |
| SQL | Parameterized query, `JOIN`, `FOR UPDATE` ve `ON CONFLICT DO NOTHING`. | [postgres.mjs](../server/repositories/postgres.mjs) |
| Computer Networks | Loopback `127.0.0.1`, TCP port, container bridge network ve production TLS proxy. | [DOCKER_GUIDE](DOCKER_GUIDE.md), [DEPLOYMENT](DEPLOYMENT.md) |
| HTTP | GET güvenli okuma, POST oluşturma, PUT hedef durumu ayarlama, status ve headers. PETAL'ın completion PUT'u aynı istek tekrarlandığında aynı durumu bırakır. | [API_GUIDE](API_GUIDE.md) |
| Software Engineering | Route, controller, service ve repository separation. Test double ile hızlı feedback ve gerçek DB ile end-to-end kontrol. | [BACKEND_GUIDE](BACKEND_GUIDE.md) |
| Web Development | Browser DOM, Fetch, form validation, responsive CSS, cookie ve origin. | [FRONTEND_GUIDE](FRONTEND_GUIDE.md) |
| Information Security | bcrypt salt, session rotation, CSRF, owner scope, CSP ve HTTPS. | [SECURITY_GUIDE](SECURITY_GUIDE.md) |
| Data Analysis | `sum(completed) / sum(scheduled)` ile ağırlıklı dönem oranı. Günlük yüzdeleri doğrudan ortalama almak, farklı habit sayıları olduğunda farklı sonuç üretir. | [progress.mjs](../lib/progress.mjs) |
| Data Visualization | Yüzdeyi CSS bar yüksekliği ve progress ring'e çevirme. Renk bilgisi metin ve accessibility attribute'larıyla desteklenir. | [progress-view.mjs](../lib/progress-view.mjs), [style.css](../style.css) |
| Human-Computer Interaction | Delete confirmation, visible focus, click target, empty/error state ve dark mode. | [index.html](../index.html), [FRONTEND_GUIDE](FRONTEND_GUIDE.md) |
| Version Control | Commit, working tree, index ve branch. | [GIT_GITHUB_GUIDE](GIT_GITHUB_GUIDE.md) |
| CI/CD | Tekrarlanabilir build/test ve deployment için ayrı onay. | [ci.yml](../.github/workflows/ci.yml), [CICD_GUIDE](CICD_GUIDE.md) |
| Software Testing | Pure test, HTTP integration ve gerçek PostgreSQL testi ayrı riskleri kapsar. | [TESTING_GUIDE](TESTING_GUIDE.md) |

## Üç küçük uygulama

1. **Network.** Node server açıkken bir tabda `/api/health` isteği gönder. Server durduğunda aynı URL'nin hata davranışını gözlemle. Sonra DB bağlantısı hatası ile TCP bağlantısının reddedilmesini ayır.
2. **Data analysis.** Bir gün 1/1, sonraki gün 1/4 tamamlanan örnekte günlük yüzde ortalaması %62,5, gerçek toplam oran %40. `getPeriodProgress()` neden ikinci değeri üretmeye uygun?
3. **Concurrency.** Testte iki aynı completion PUT isteği aynı anda gönderilir. Unique primary key ve row lock hangi iki farklı problemi çözer? [Database testindeki](../tests/database.integration.mjs) `Promise.all()` ve duplicate insert assertion'ını bul.
