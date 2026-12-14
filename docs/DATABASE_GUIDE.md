# PostgreSQL rehberi

## Tablolar ve veri türleri

Şema [001_initial.sql](../server/db/migrations/001_initial.sql) ve [ERD](ERD.md) içinde bulunur.

- `users` account, email ve password hash tutar. Email normalleştirilir ve unique constraint ile tekilleştirilir.
- `categories` paylaşılan kategori kataloğudur. `habits.category_id` bir foreign key ile buraya gider.
- `habits` her kaydı owner, category, name, description ve icon ile bağlar. `created_on` takvimde ilk gün, `archived_on` son gündür. `legacy_id`, aynı owner'ın eski browser kayıtlarını bir kez import etmesine yardım eder.
- `habit_completions` tamamlanan günleri tutar. Satırın varlığı completed durumudur. `user_settings` kullanıcının theme, week start ve timezone seçeneklerini tutar.
- `user_sessions` session payload ve expiry kaydını, `schema_migrations` uygulanan dosya adı ve checksum değerini saklar.

`date`, `2026-12-14` gibi saatten bağımsız takvim gününü ifade eder. `timestamptz`, row creation ve session expiry gibi gerçek zaman anlarında kullanılır. Uygulama time zone'a göre bugünün date key'ini JavaScript'te hesaplar ve PostgreSQL'e o değeri gönderir.

## Normalization, constraint ve index

Tekrarlanan kategori adları ayrı tabloya taşınır. Habit ile kullanıcı ayarları farklı lifecycle'lara sahip olduğu için ayarlar bir `user_settings` satırıdır. Completion tablosundaki owner bilgisi composite foreign key içinde habit owner'ıyla doğrulanır. `PRIMARY KEY (user_id, habit_id, completion_date)` sayesinde aynı habit ve gün için iki satır eklenemez. `habit_completions_user_date_idx` tarih aralığı history sorgusuna yardımcı olur.

```sql
INSERT INTO habit_completions (user_id, habit_id, completion_date)
VALUES ($1, $2, $3) ON CONFLICT DO NOTHING
```

Bu [repository sorgusu](../server/repositories/postgres.mjs), parametreleri ayrı iletir. Aynı `PUT` tekrarlanırsa conflict yeni satır üretmez. Archive ve completion aynı habit'in row lock'ını kullanır. Migration trigger'ları bir completion date'in habit aralığı dışında kaydedilmesini ve archive tarihinin mevcut check-in'i dışarıda bırakmasını engeller.

## Migration ve import

`npm run migrate`, [migrate.mjs](../server/db/migrate.mjs) üzerinden SQL dosyalarını ad sırasıyla uygular. Bir transaction içinde advisory lock alınır ve her migration'ın hash'i yazılır. İkinci çalıştırmada aynı checksum tekrar SQL çalıştırmaz. Yeni schema değişikliği için yeni numaralı bir dosya oluşturmak geçmişi izlenebilir tutar.

Kullanıcı eski browser verisini açıkça import ederse service tarih, ID, kategori, ikon ve payload sınırlarını doğrular. Repository yeni SQL habit ID'lerini üretip eski ID'leri `legacy_id` olarak saklar. Tekrar import edilen habit'ler atlanır. Phase 2'de silinmiş ve kimliği katalogda bulunmayan kayıtlar yeni habit'e bağlanamaz.

## Alıştırma

Test database'inde *aynı* completion için iki geçerli `PUT` gönder. Sonra test çıktısındaki unique constraint kontrolünü [database.integration.mjs](../tests/database.integration.mjs) içinde bul. Bir habit'i arşivle ve Progress'te eski günün neden hâlâ tamamlanmış göründüğünü tarih aralığı üzerinden açıkla.
