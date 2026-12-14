# Docker ve Compose rehberi

[Dockerfile](../Dockerfile), Node 24 image'ından PETAL'ın app image'ını üretir. Önce `package.json` ve `package-lock.json` kopyalanır ve `npm ci --omit=dev` çalışır. Uygulama kaynakları daha sonra eklenir. Bu katman sırası, sadece JavaScript kodu değiştiğinde dependency katmanının tekrar kullanılabilmesini sağlar. Image `USER node` ile root yetkileri olmadan çalışır. [.dockerignore](../.dockerignore) environment, lokal dependency ve eğitim dokümanlarını build context dışında bırakır.

[compose.yaml](../compose.yaml) iki servis açar. `app` Express'i, `db` PostgreSQL'i çalıştırır. Compose internal network içinde app database'e `db:5432` ile ulaşır. Host tarafında yalnız app, `127.0.0.1` üzerinden yayınlanır. DB health check'i başarılı olunca app önce migration'ı, sonra HTTP server'ı başlatır. App health check'i `/api/health` üzerinden database bağlantısını da denetler.

```mermaid
flowchart LR
    U["Browser 127.0.0.1:8000"] --> A["app container :8000"]
    A -->|"Compose network db:5432"| D["PostgreSQL container"]
    D --> V[("postgres-data volume")]
```

## Kullanışlı komutlar

```bash
docker compose up -d --build --wait
docker compose ps
docker compose logs app
docker compose stop
docker compose up -d --wait
```

`stop` process'leri durdurur. `down` container ve network'ü kaldırır, named volume'u tutar. `down -v` database volume'u ve içeriğini siler. Kayıtlarını tutmak istediğinde `stop` kullan. Startup için [.env.example](../.env.example) ve [adım adım çalışma rehberi](HOW_TO_RUN.md) var.

## Alıştırma

Bir habit oluştur ve tamamla. `docker compose stop` ile iki servisi durdur, sonra `up -d --wait` ile aç. Aynı session içindeki habit ve check-in'i görüntüle. Bu deneyde image, container, volume ve browser cookie'sinin rollerini ayrı ayrı tanımla.
