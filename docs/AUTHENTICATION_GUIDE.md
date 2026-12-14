# Authentication ve server-side session

Authentication, kullanıcının kimliğini doğrular. Authorization, doğrulanan kullanıcının bir kaynağa erişim hakkını denetler. PETAL bu iki işlemi farklı yerde yapar. Login [accounts service](../server/services/accounts.mjs) üzerinden doğrulanır. Habit ownership [PostgreSQL repository](../server/repositories/postgres.mjs) sorgularındaki `user_id` ile uygulanır.

## Registration ve login

1. [script.js](../script.js), `GET /api/auth/session` isteği ile anonymous session ve CSRF token alır. [api-client.mjs](../lib/api-client.mjs) token'ı module memory'de tutar.
2. Create account formu email, display name ve password gönderir. Server email'i trim ve lowercase işlemleriyle normalize eder. Registration için en az 12 karakter ister ve bcrypt'in 72 UTF-8 byte sınırını denetler.
3. `bcrypt.hash(password, bcryptCost)` salt ve work factor içeren hash'i üretir. Production ve normal yerel çalıştırmada cost 12'dir. SQL yalnızca hash'i yazar. Login sırasında `bcrypt.compare()` girilen password'ü mevcut hash ile karşılaştırır. Bilinmeyen email için dummy hash kullanılır ve geçersiz girişte aynı genel hata verilir.
4. Başarı halinde [account controller](../server/controllers/accounts.mjs) session ID'yi yeniler. Cookie, session kaydının imzalı ID'sini taşır. User bilgisi ve CSRF token ilişkili olan PostgreSQL session satırında kalır.

```js
await regenerateSession(req);
req.session.userId = account.profile.id;
req.session.signedInAt = Date.now();
const csrfToken = createCsrfToken(req);
await saveSession(req);
```

## Cookie ve logout

`HttpOnly` cookie değerinin browser JavaScript ile okunmasını sınırlar. `SameSite=Lax` çoğu cross-site request'te cookie gönderimini kısıtlar. HTTPS'te `Secure` ve `__Host-` öneki kullanılır. PETAL ayrıca state değiştiren isteklerde session'a bağlı CSRF token ister. Bu kontroller birbirini tamamlar. [Express session rehberi](https://expressjs.com/en/resources/middleware/session/)

[Session middleware](../server/middleware/session.mjs), `signedInAt` üzerinden normal çalışmada yedi günlük absolute expiry uygular. Logout, server-side session'ı silip cookie'yi temizler. PostgreSQL session store sayesinde uygulama aynı secret ve database ile yeniden başladığında geçerli session tekrar çalışır.

Bir JWT yaklaşımı signature doğrulamasını ayrı servisler arasında taşımayı kolaylaştırabilir. PETAL'ın tek server ve aynı origin akışında persistent session, logout ve expiry kontrolünü merkezi tutar.

## Alıştırma

Başarılı login öncesi ve sonrası Network panelindeki `Set-Cookie` header'larını incele. Cookie değerini herhangi bir yere kopyalamadan ID'nin değiştiğini ve response body'de password hash bulunmadığını doğrula. Logout sonrası Dashboard'u yenile ve hangi API isteğinin önceki oturumun sona erdiğini gösterdiğini bul.
