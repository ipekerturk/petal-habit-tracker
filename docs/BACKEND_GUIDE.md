# Backend rehberi

## Process ve middleware

`npm start`, [server/index.mjs](../server/index.mjs) dosyasını çalıştırır. `readConfig()` environment variable'ları doğrular. `createPool()` connection pool açar. Başlangıçta migration tablosu kontrol edilir, `connect-pg-simple` ayrı bir session store olarak bağlanır, ardından Express `HOST` ve `PORT` üzerinde listen eder.

[app.mjs](../server/app.mjs), Express middleware'lerini sıra ile ekler. İlk olarak Helmet header'ları, ardından API için cache policy, rate limit, JSON body parsing, session loading, expiry ve route'lar uygulanır. Static allowlist sadece `index.html`, `style.css`, `script.js`, `assets/` ve `lib/` içeriklerini sunar. Server source'u ve environment dosyaları bu listede yer almaz.

## Route, controller, service ve repository

[routes.mjs](../server/routes.mjs) HTTP method ve URL'yi controller fonksiyonuna bağlar. Protected route önce `requireUser`, ardından yazma istekleri için CSRF middleware'inden geçer.

```js
protectedApi.put('/habits/:id/completions/:date', habits.setCompletion);
```

[habit controller](../server/controllers/habits.mjs), session'daki owner ID'yi kullanır. Browser body içinden bir user ID almaz.

```js
res.json(await habits.setCompletion(req.session.userId, req.params.id, req.params.date, req.body));
```

[Habit service](../server/services/habits.mjs) UUID ve date doğrulaması yapar, tercih edilen time zone'a göre bugünü bulur, future date'i reddeder ve [repository](../server/repositories/postgres.mjs) çağırır. Repository aynı owner ve habit için row lock alır, check-in'i transaction içinde ekler veya siler. İş tamamlandığında response JSON olur.

## Hata yolu

`badInput()` bir `AppError` üretir. `status`, `code` ve güvenli mesaj, [error-handler.mjs](../server/middleware/error-handler.mjs) tarafından ortak response yapısına dönüştürülür. Express 5 async handler rejection'larını error middleware'e iletir. JSON parse hatası 400, limit üstü payload 413 ve beklenmeyen database hatası genel 500 döndürür. Server logunda request body veya credential yerine hata tipi ve kodu bulunur.

## Neden repository?

HTTP ayrıntıları controller'da kalır. SQL ve owner condition'ı repository'de izlenebilir. [memory-repository.mjs](../tests/fixtures/memory-repository.mjs), route testlerinin SQL başlatmadan hızlı çalışmasını sağlar. Gerçek [database integration testi](../tests/database.integration.mjs), aynı davranışın PostgreSQL constraint ve transaction'larıyla çalıştığını ayrıca gösterir.

## Alıştırma

`PUT /api/habits/:id/completions/:date` için sırasıyla geçersiz UUID, future date ve geçerli ama başka kullanıcıya ait habit düşün. Hangi layer'ın hangisini yakaladığını ve beklenen HTTP status değerini [API rehberi](API_GUIDE.md) ile karşılaştır.
