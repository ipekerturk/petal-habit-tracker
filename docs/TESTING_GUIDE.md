# Software testing rehberi

## Üç farklı doğrulama katmanı

| Katman | Dosya | Öğrendiğin şey |
| --- | --- | --- |
| Unit | [progress.test.mjs](../tests/progress.test.mjs), [local-state.test.mjs](../tests/local-state.test.mjs) | Pure date ve istatistik fonksiyonlarını browser, database ve network olmadan sınamak. |
| HTTP integration | [api.test.mjs](../tests/api.test.mjs), [security.test.mjs](../tests/security.test.mjs) | Doğrudan Express response, cookie, CSRF ve ownership davranışına assertion yazmak. Repository test double giriş ve çıkış sözleşmesini uyguluyor. |
| Database integration | [database.integration.mjs](../tests/database.integration.mjs) | Gerçek SQL migration, constraint, concurrent completion, archive, session persistence ve import davranışını doğrulamak. |

Node'un `node:test` runner'ı test adlarını ve failure detaylarını yazar. Supertest, Express'ten test request'i üretir. [api fixture](../tests/fixtures/api.mjs) içindeki `client()` ayrı cookie jar saklar ve CSRF token'ı güncel tutar. Bu nedenle iki fixture kullanıcı ile authorization senaryosu gerçek HTTP boundary'sinden test edilir.

```bash
npm test
npm run test:db
```

Database testi için `DATABASE_TEST_URL` değeri, adı `test` içeren disposable bir PostgreSQL database'i göstermeli. Test random isimli bir schema oluşturur ve sonrasında yalnız o schema'yı kaldırır. Testler prod database'e bağlanmak için tasarlanmamıştır. [Kurulum](HOW_TO_RUN.md).

## Browser ve Docker kontrolü

Browser testinde account create, login/logout, refresh, create/edit/archive, silme onayı iptali, checkbox, calendar, history, theme, profile ve legacy import akışları izlenir. 320 px genişlikte overflow ve mobil tab bar kontrol edilir. Chart ve progress sayılarının kaydedilen gerçek check-in'lerle uyuşması beklenir. Docker denemesinde iki servis durdurulup açıldıktan sonra session ve veri tekrar okunur. Sondaki gözlemler [doğrulama raporunda](VERIFICATION.md) yer alır.

## Regression örneği ve alıştırma

Filtrelenmiş empty state, genel boş liste selector'ına da dahil olduğunda kategori değişikliği sonrasında mesaj yanlışlıkla gizleniyordu. Düzeltme Dashboard ve My Habits boş liste mesajlarını ID ile seçip filter empty state'i ayrı yönetmekti. Kendi regression test planına şu adımları yaz. Fitness kategorisinde tek habit oluştur, Sleep filtresini seç, empty mesajı doğrula, gösterilen butonla tüm habit'lere geri dön.
