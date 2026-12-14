# PETAL REST API

Base path `/api`. Route'lar [routes.mjs](../server/routes.mjs) içinde tanımlıdır. Request body olan endpoint'ler JSON alır. Public auth bootstrap `GET /api/auth/session` ile başlar. Protected endpoint'ler session cookie ister. POST, PUT, PATCH ve DELETE isteklerinde `X-CSRF-Token` header'ı gönderilir. Browser'ın same-origin Fetch client'ı bunu [api-client.mjs](../lib/api-client.mjs) içinde yapar.

## Endpoint sözleşmesi

| Method ve path | Input | Başarı |
| --- | --- | --- |
| `GET /health` | Public | 200, PostgreSQL yanıt verirse `{"status":"ok"}` |
| `GET /auth/session` | Cookie varsa session bağlamı | 200, `authenticated`, `csrfToken` ve giriş yapılmışsa profile ve preferences |
| `POST /auth/register` | `email`, `displayName`, `password`, isteğe bağlı `timeZone` | 201 ve yeni session |
| `POST /auth/login` | `email`, `password` | 200 ve yenilenen session |
| `POST /auth/logout` | Giriş yapılmış session | 204 ve temizlenen cookie |
| `GET /profile` · `PATCH /profile` | PATCH body `displayName` | 200, profile ve preferences |
| `GET /preferences` · `PUT /preferences` | PUT body `theme`, `weekStartsOn`, `timeZone` | 200, preferences |
| `GET /habits` | Session | 200, aktif ve arşivlenmiş habit array'i |
| `POST /habits` | `name`, `description`, `category`, `icon` | 201, yeni habit ve `Location` header |
| `GET /habits/:id` | UUID | 200, kullanıcının habit'i |
| `PUT /habits/:id` | UUID ve dört habit alanı | 200, güncellenmiş habit |
| `DELETE /habits/:id` | UUID | 200, arşivlenmiş habit. Aynı DELETE tekrarlanırsa aynı archive sonucu döner. |
| `PUT /habits/:id/completions/:date` | Habit UUID, `YYYY-MM-DD`, boolean `completed` | 200, habit ID, tarih, sonuç. `false` mevcut check-in'i kaldırır. |
| `GET /history` | İsteğe bağlı `start`, `end` tarihleri | 200, tarihe göre tamamlanan habit ID'leri |
| `GET /progress` | `period=day\|week\|month` ve isteğe bağlı `date` | 200, period, tarih aralığı, günler, toplamlar ve streak'ler |
| `GET /workspace` | Session | 200, `profile`, `preferences`, `habits`, `completionsByDate` |
| `POST /import` | `habits` ve `completionsByDate` | 200, `imported`, `skipped` ve `checkIns` |

`theme` değerleri `system`, `light`, `dark`. `weekStartsOn` için 0 Pazar, 1 Pazartesi. Date alanları browser timezone'undan bağımsız bir takvim günü taşıyan ISO date string'leridir. Today sınırını server account time zone ile hesaplar.

## İki örnek

Browser'ın kullandığı create payload şöyle bir object olabilir. Kategori ve ikon değerleri [local-state.mjs](../lib/local-state.mjs) içindeki katalogla eşleşir.

```json
{
  "name": "Read before bed",
  "description": "Read one chapter.",
  "category": "Learning",
  "icon": "book"
}
```

Sonra browser, server'ın döndürdüğü UUID ile check-in çağrısı yapar. UI'daki aynı request'in örneği [script.js](../script.js) içindedir.

```js
await api(`/habits/${habitId}/completions/${date}`, { method: 'PUT', body: { completed } });
```

Başarısız response'larda `error.code` ve `error.message` bulunur. 400 geçersiz payload için, 401 geçersiz session veya login için, 403 CSRF için, 404 erişilemeyen kaynağı göstermek için, 409 duplicate email için, 413 büyük body için, 429 rate limit için ve 500 beklenmeyen hata için kullanılır. Başka kullanıcıya ait bir habit için 404 döndürmek kaynağın varlığını açıklamaz.

## Alıştırma

[tests/fixtures/api.mjs](../tests/fixtures/api.mjs) içindeki Supertest client'ın sırayla hangi endpoint'leri çağırdığını oku. Browser Network panelinde aynı bootstrap, registration ve bir habit create isteğini bul. Response status ve method'u tabloyla karşılaştır.
