# PETAL güvenlik rehberi

PETAL'ın ana güven sınırı browser ile Express API arasındadır. UI'daki disabled button veya filtre business rule'ların tek uygulayıcısı değildir. Server her mutation için session, CSRF ve input kurallarını uygular. PostgreSQL ayrıca owner foreign key ve tarih kurallarını denetler.

| Risk | PETAL kontrolü | Kaynak |
| --- | --- | --- |
| Password sızıntısı | bcrypt hash, cost 12, 72 byte sınırı, password hash'i public account response'undan çıkarma | [accounts.mjs](../server/services/accounts.mjs), [validation.mjs](../server/validation.mjs) |
| Session fixation veya eski session | Login/registration sonrası `regenerateSession()`, absolute expiry, logout'ta server store'dan silme | [account controller](../server/controllers/accounts.mjs), [session middleware](../server/middleware/session.mjs) |
| CSRF | Unsafe method'larda session token, `X-CSRF-Token` ve varsa exact browser origin kontrolü | [session.mjs](../server/middleware/session.mjs) |
| Başka account verisine erişim | Owner ID session'dan alınır. SQL sorgusu `user_id` ile scope edilir. Composite FK owner ile habit ilişkisini SQL seviyesinde de korur. | [postgres.mjs](../server/repositories/postgres.mjs), [migration](../server/db/migrations/001_initial.sql) |
| SQL injection | Request değerleri `$1`, `$2` gibi parametrelere bağlanır. Tablo ve sorgu adları uygulama kodunda sabittir. | [postgres.mjs](../server/repositories/postgres.mjs) |
| XSS | User metni `textContent` ile yerleştirilir. Helmet, same-origin CSP ve frame kısıtlamasını uygular. | [script.js](../script.js), [app.mjs](../server/app.mjs) |
| Aşırı request ve credential denemesi | Genel API rate limit ve bağımsız registration/login limitleri. Auth başarısızlığında genel mesaj. | [routes.mjs](../server/routes.mjs) |
| Config veya credential sızıntısı | `.env` Git ve Docker context dışında kalır. HTTP sadece belirli asset'leri sunar. Error log request body veya connection string içermez. | [.gitignore](../.gitignore), [.dockerignore](../.dockerignore), [error-handler.mjs](../server/middleware/error-handler.mjs) |

## Şifreleme ve deployment

Browser'dan production origin'e HTTPS kullanılır. Cookie'nin Secure olabilmesi için deploy topolojisinde güvenilen proxy doğru tanımlanır. Database bağlantısı TLS ile kuruluyorsa `DATABASE_SSL=true`, certificate validation'ı zorlar. Private environment credential'larını repository'ye koymadan secret manager veya hosting environment üzerinden ver. [Deployment ayarları](DEPLOYMENT.md).

Bcrypt için cost ve password byte limiti, senkronize CSRF token ve production header seçenekleri araştırılırken bu kaynaklar kullanıldı. [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) · [OWASP CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) · [Express güvenlik rehberi](https://expressjs.com/en/advanced/best-practice-security/) · [pg parametreli sorgular](https://node-postgres.com/features/queries)

## Mevcut sınırlar

Rate limiter process memory'dedir. Birkaç replica için ortak store gereklidir. Password reset ve email verification ayrı account lifecycle özellikleridir. Hosted deployment yapılmadan proxy, TLS ve backup davranışı o ortamda ayrıca doğrulanır. [Yerel test sonuçları](VERIFICATION.md).

## Alıştırma

Tek bir test kullanıcısıyla `GET /api/profile` yanıtındaki alanları incele. Ardından [API testindeki](../tests/api.test.mjs) iki ayrı Supertest client'ın farklı session cookie jar kullandığını ve owner scope testinin neden 404 beklediğini açıkla.
