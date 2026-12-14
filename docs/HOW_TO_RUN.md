# PETAL'ı Codex olmadan çalıştırma

Terminal'de proje kaynaklarının yer aldığı, `package.json` ve `compose.yaml` dosyalarını içeren klasörü aç. Bu çalışma alanında o klasörün adı `outputs`.

## Docker ile

**Gerekenler:** Docker Engine veya Docker Desktop, Docker Compose ve boş bir yerel HTTP portu.

1. Environment örneğini kopyala ve iki farklı random değer üret.

   ```bash
   cp .env.example .env
   openssl rand -hex 32
   openssl rand -hex 32
   ```

2. `.env` içindeki `POSTGRES_PASSWORD` için ilk değeri, `SESSION_SECRET` için ikinci değeri kullan. Compose, iç database URL'sini bu database parolasıyla üretir. `DATABASE_URL` örnek satırını yalnız native kurulumda güncellemen gerekir.
3. Servisleri başlat.

   ```bash
   docker compose up -d --build --wait
   docker compose ps
   ```

4. [http://127.0.0.1:8000](http://127.0.0.1:8000) adresinden bir hesap oluştur. Durdurmak için `docker compose stop`, yeniden açmak için `docker compose up -d --wait` kullan.

Port 8000 kullanılıyorsa `.env` içine `PETAL_HTTP_PORT=8001` ekle ve `APP_ORIGIN=http://127.0.0.1:8001` olarak ayarla. Browser'da da aynı adresi kullan. Bir port değişikliği localStorage origin'ini değiştirir. Daha önceki PETAL kayıtlarını import etmek istiyorsan, Express uygulamasını eski kaydın oluşturulduğu **aynı host, protokol ve port** üzerinde aç. Hesabına giriş yapıp **Settings → Import habits** seç. Import, önceki browser verisini PostgreSQL hesabına kopyalar.

## Node.js ve native PostgreSQL ile

**Gerekenler:** Node.js 24, npm ve çalışan PostgreSQL 17. Database yöneticisi olarak `petal` adlı bir login role ve sahibinin bu role olduğu `petal` adlı database oluştur. `psql` ile örnek etkileşim aşağıdaki gibi olabilir. Password sorulduğunda kendi random parolanı gir.

```sql
CREATE ROLE petal LOGIN;
\password petal
CREATE DATABASE petal OWNER petal;
```

`.env.example` dosyasını `.env` olarak kopyala. `DATABASE_URL` içindeki password alanını güncelle, `SESSION_SECRET` için ayrı bir random değer kullan. `DATABASE_URL`'deki portu çalışan PostgreSQL portuyla eşleştir. Server başlangıcı şöyledir.

```bash
npm ci
npm run migrate
npm start
```

[127.0.0.1:8000](http://127.0.0.1:8000) açılır. Node'u terminalden durdurmak için **Control+C** kullan. PostgreSQL ayrı process olarak çalışır.

## Test ve sorun çözme

| Gözlem | Kontrol |
| --- | --- |
| Browser bağlantıyı reddediyor | Docker için `docker compose ps`, native için Node terminal çıktısını kontrol et. Browser portu server portuyla aynı olmalı. |
| Health check hatalı | `docker compose logs app db` çalıştır. PostgreSQL credentials, migration ve `DATABASE_URL` değerlerinin doğru ortama ait olduğunu doğrula. |
| Login security check hatası | Browser URL'sini `APP_ORIGIN` ile eşleştir. Eski sekmeyi yenileyip yeniden dene. |
| Eski localStorage verisi görünmüyor | Aynı browser profile ve aynı origin üzerinde olduğunu, browser storage'ın erişilebilir olduğunu kontrol et. Import paneli uygun kayıt bulduğunda görünür. |
| SQL testleri başlamıyor | Örneğin `CREATE DATABASE petal_test OWNER petal;` ile ayrı bir database kur. `DATABASE_TEST_URL` değerini bu database'e yönelt, sonra `npm run test:db` çalıştır. |

HTTP service çalışırken `GET /api/health` hem Express'e hem PostgreSQL'e erişilebildiğini gösterir. [Test rehberi](TESTING_GUIDE.md) hangi komutun hangi katmanı sınadığını açıklar.
