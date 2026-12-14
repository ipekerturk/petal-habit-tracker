# CI/CD ve GitHub Actions

**Continuous Integration (CI)** her değişiklikte aynı testleri temiz bir ortamda çalıştırır. **Continuous Delivery (CD)** çalışan sürümün deployment için hazır tutulmasını sağlar. PETAL'ın [workflow'u](../.github/workflows/ci.yml) CI çalıştırır. Deployment, [yayın rehberi](DEPLOYMENT.md) üzerinden planlanır ve ayrı bir kullanıcı kararıdır.

## Workflow adımları

1. `main` branch'ine push, pull request veya manuel `workflow_dispatch` bir job başlatır.
2. Runner repository'yi checkout eder ve Node.js 24 kurar. Action'lar tam commit SHA'larına sabitlenmiştir. Workflow token'ı için `contents: read` kullanılır ve checkout credentials disk üzerinde kalıcı bırakılmaz. [Checkout action](https://github.com/actions/checkout) · [Setup Node action](https://github.com/actions/setup-node)
3. `npm ci --ignore-scripts` lockfile'daki dependency sürümlerini temiz ortamda kurar. `npm test` unit, route ve security testlerini çalıştırır.
4. **Start isolated PostgreSQL** adımı rastgele bir test parolası üretir, loglarda maskeler ve PostgreSQL 17 container'ını runner'ın loopback portuna bağlar. `pg_isready` başarılı olunca `DATABASE_TEST_URL` sonraki step'e aktarılır.
5. `npm run test:db` migration'ları ve gerçek database işlemlerini doğrular. `if: always()` ile test database'i başarısızlık halinde de durdurulur. [GitHub PostgreSQL workflow rehberi](https://docs.github.com/en/actions/tutorials/use-containerized-services/create-postgresql-service-containers)

```mermaid
flowchart LR
    A["Push veya pull request"] --> B["Node 24 ve npm ci"]
    B --> C["Unit, API ve security testleri"]
    C --> D["PostgreSQL 17 test container"]
    D --> E["Migration ve integration testleri"]
    E --> F["GitHub check sonucu"]
```

Bir komut başarısız olursa job kırmızı görünür. Actions ekranında önce başarısız step'i, sonra ilgili test adını ve HTTP veya database hata çıktısını oku. Yerelde `npm test` ve `npm run test:db` ile aynı suite'leri çalıştırabilirsin. Hosted Actions run'u repository GitHub'da yayınlandıktan sonra doğrulanabilir.

## Alıştırma

Bir test branch'inde [progress testindeki](../tests/progress.test.mjs) beklenen yüzdelerden birini bilerek değiştir. Testin failure çıktısında **actual** ile **expected** değerlerini karşılaştır. Düzeltmeyi commit'lemeden önce geri al. GitHub'a kendi yayının sonrasında aynı workflow'u manuel çalıştırıp test adlarının runner loglarında nasıl göründüğünü incele.
