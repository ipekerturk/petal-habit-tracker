# HTTPS ile deployment planı

PETAL için örnek hedef **Render Docker Web Service ve managed PostgreSQL**. Bu rehber yerel Docker doğrulamasının ardından hazırlanmıştır. Render hizmeti, domain veya harici kaynak oluşturma işlemi kullanıcı tarafından daha sonra yapılır. GitHub yayını için [GitHub rehberine](GIT_GITHUB_GUIDE.md) bak.

## Uygulama ve database

1. GitHub'a yayınlamaya karar verdiğinde PETAL repository'sini hazırla. Render'da bir Docker Web Service oluştur ve onayladığın repository'yi, `main` branch'ini ve kökteki `Dockerfile` dosyasını seç. Deploy ayarını CI geçtikten sonra manuel deploy yapacak şekilde başlatabilirsin. [Render Docker rehberi](https://render.com/docs/docker)
2. Aynı region içinde PostgreSQL 17 database oluştur. Web Service'i provider'ın **internal database URL** değeriyle bağla ve kullanılmayacak external erişimi kapat. Deployment öncesinde seçilen planın saklama, backup ve kaynak sınırlarını kontrol et. Migration çalıştıran rolün şema oluşturma izni olmalı. [Render PostgreSQL rehberi](https://render.com/docs/postgresql-creating-connecting)
3. Aşağıdaki environment variable değerlerini provider'ın service ayarlarında tanımla.

| Variable | Deployment değeri |
| --- | --- |
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `PORT` | Platformun verdiği port. PETAL `server/config.mjs` ile bu değeri okur. |
| `APP_ORIGIN` | Browser'da görülen tam HTTPS origin. Path veya trailing slash ekleme. |
| `SESSION_SECRET` | Ayrı ve güçlü random değer. Üretmek için `openssl rand -hex 32` kullan. |
| `DATABASE_URL` | Provider'ın database URL değeri. |
| `DATABASE_SSL` | Kullanılan database bağlantısı doğrulanabilir TLS sunuyorsa `true`. Dış database trafiğinde TLS kullan. Internal bağlantıda provider'ın ayarını doğrula. |
| `TRUST_PROXY` | Render'ın tek güvenilen proxy hop'u ile doğrudan çalıştığında `1`. Ek proxy eklediğinde gerçek topolojiyi doğrula. |

Render, browser ile edge arasında TLS sağlar ve Node uygulamasına proxy üzerinden yönlendirir. `TRUST_PROXY`, Express'in bu hop üzerinden gelen orijinal HTTPS bilgisini değerlendirmesinde kullanılır. PETAL'ın HTTPS session cookie'si bu bilgiye bağlıdır. [Render web services](https://render.com/docs/web-services) · [Render TLS](https://render.com/docs/tls)

`DATABASE_SSL=true`, node-postgres'a `rejectUnauthorized: true` verir. [pool.mjs](../server/db/pool.mjs), connection URI içindeki çakışan TLS option'larını bu durumda kaldırır. Bu sayede URI parametresi sertifika doğrulamasını değiştiremez. [node-postgres TLS rehberi](https://node-postgres.com/features/ssl)

## Migration ve başlangıç

Provider ayrı pre-deploy command destekliyorsa önce `npm run migrate`, ardından image'ın varsayılan başlangıç komutunu çalıştır. Alternatif olarak Render **Docker Command** alanında şu başlangıç komutunu kullan.

```sh
/bin/sh -c 'npm run migrate && exec node server/index.mjs'
```

Migration advisory lock ile aynı database üzerinde sıralanır. Health check path olarak `/api/health` kullan. Deployment sonrası HTTPS üzerinden registration ve login dene. Browser Storage bölümünde cookie'nin `Secure` ve `HttpOnly` olduğunu doğrula, ikinci kullanıcı ile isolation kontrolünü yap. Daha sonra bir test habit'i kaydedip servis restart sonrası tekrar aç.

PETAL'ın rate limiter'ı process memory içindedir. Birden fazla replica kurulacaksa paylaşılan store planla. Schema migration'dan önce database backup al ve geri yükleme yöntemini dene.
