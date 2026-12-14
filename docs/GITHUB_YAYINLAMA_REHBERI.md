# PETAL v1.0.0 Git ve GitHub yayın rehberi

[GitHub deposu](https://github.com/ipekerturk/petal-habit-tracker) · [v1.0.0 release](https://github.com/ipekerturk/petal-habit-tracker/releases/tag/v1.0.0) · [Sürüm commit'inin GitHub Actions sonucu](https://github.com/ipekerturk/petal-habit-tracker/actions/runs/49303269318)

`v1.0.0` etiketi, 11 özgün commit'in sonuncusu olan `7077511` commit'ini gösterir. Bu sürümün GitHub Actions akışı, PostgreSQL integration testi dahil başarıyla tamamlandı. Yayın rehberi sürümden sonra `main` dalına eklenen documentation commit'idir.

## Yayın sırasında çalıştırılan komutlar

Yerel denetimde proje `outputs` klasöründeydi. `git -C outputs` komutları o klasöre geçici olarak geçip Git işlemini yapar. Zaten proje klasöründeysen `-C outputs` bölümünü yazmana gerek yoktur.

### Geçmiş ve güvenlik denetimi

| Git komutu | Ne yapar ve neden kullanıldı? |
| --- | --- |
| `git status --short --branch`, `git status --short --ignored` | Branch'i, working tree değişikliklerini ve ignore edilen dosyaları gösterir. Yayımdan önce branch'in temiz olduğunu ve yerel `node_modules/` içeriğinin izlenmediğini kontrol ettik. |
| `git log --format='%h %s' -15`, `git log --all --format='…'` | İlki kısa commit kimliklerini ve mesajlarını gösterir. İkincisinde author ve committer alanları seçildi. Böylece sürüm geçmişi ve Git metadata'sı incelendi. |
| `git remote -v`, `git tag --list`, `git for-each-ref --format='%(refname:short)'` | Kayıtlı remote'ları, tag'leri ve ref'leri listeler. Yayın öncesi sadece `main` ref'inin bulunduğu ve hedef remote'un yeni olduğu doğrulandı. |
| `git fsck --full --strict` | Git object veritabanını ve bağlantılarını doğrular. Push işleminden önce repository bütünlüğü kontrol edildi. |
| `git ls-files`, `git ls-files --stage` | Git'in takip ettiği dosyaları ve gerekirse mode ile object ID'lerini gösterir. Bu listeyle yayınlanacak dosyalar, link ya da submodule mode'ları ve uzak tree karşılaştırıldı. |
| `git rev-list --all`, `git ls-tree -r -z <commit>`, `git cat-file blob <oid>` | Reachable commit'leri listeler, her snapshot'taki dosya yolunu verir ve blob'un içeriğini okur. Bu üçüyle 11 commit'teki 84 benzersiz dosya sürümü tarandı. |
| `git show -s --format='…' <commit>` | Dosya diff'ini açmadan commit mesajını ve seçilen metadata'yı okur. Mesaj, author ve committer bilgileri de taramaya dahil edildi. |
| `git rev-list --reverse main`, `git rev-list --reverse v1.0.0`, `git rev-parse HEAD` | Commit listelerini eskiden yeniye çıkarır veya ilgili ref'in kimliğini çözer. Orijinal sıra ile release sırası birebir karşılaştırıldı, yayımlanan head kaydedildi. |

Taramada gerçek environment dosyası, database dump'ı, secret, kişisel bilgi veya üretilmiş dependency klasörü bulunmadı. `.env.example` örnek değerleri içeren kurulum dosyasıdır. npm audit ayrı olarak dependency advisory kontrolü yaptı ve çalıştırıldığı sırada sıfır advisory raporladı.

### GitHub oturumu

| Komut | Ne yapar ve neden kullanıldı? |
| --- | --- |
| `git config --get-all credential.helper` | HTTPS kimlik bilgisini Git'e sağlayan helper ayarlarını gösterir. Mevcut helper'ın türünü belirlemek için kullanıldı. |
| `git credential fill` | GitHub host bilgisine göre credential helper'dan bir kayıt ister. Çıktı doğrudan private subprocess içinde tutuldu. Bu kayıtla yapılan GitHub isteği HTTP 401 döndürdü. |
| `gh --version`, `gh auth status --hostname github.com` | Doğrulanan CLI binary sürümünü ve GitHub oturum durumunu kontrol eder. Önce giriş eksikliği, daha sonra aktif oturum ve `workflow` izni kontrol edildi. |
| `gh api --hostname github.com --include user`, `gh api --hostname github.com user --jq '…'` | GitHub API üzerinden credential'ın kabul edilip edilmediğini ve hesabın login bilgisini doğrular. İlk istek eski kayıtla başarısız oldu. İkinci istek onaylanan hesabı doğruladı. |
| `gh auth login --hostname github.com --git-protocol https --web --scopes workflow` | Browser device authorization akışını başlatır. HTTPS, Git taşıma protokolüdür. `workflow` izni, repodaki GitHub Actions dosyasının da gönderilmesini sağlar. İlk işlem Control+C ile durduruldu ve kullanıcı ikinci kodu kendi browser'ında onayladı. |
| `gh config set -h github.com git_protocol https` | Login sırasında CLI'ın uyguladığı Git protokol ayarıdır. Bu işlem görev için ayrılan CLI config dizininde gerçekleşti. |

Bu oturumda `GH_CONFIG_DIR` geçici dizine işaret etti ve otomatik açılan browser yerine device URL'si kullanıcıya verildi. Push işlemlerinde komuta özel `git -c credential.helper= -c 'credential.helper=!…gh auth git-credential' …` kullanıldı. İlk ayar o komut için eski helper listesini temizler, ikinci ayar Git'e onaylanan CLI oturumunu sağlar. Repo adresine token yerleştirilmez. [GitHub CLI giriş rehberi](https://cli.github.com/manual/gh_auth_login)

### Repository, push, CI ve release

| Komut | Ne yapar ve neden kullanıldı? |
| --- | --- |
| `gh api repos/ipekerturk/petal-habit-tracker --jq .full_name` | İstenen repository adının hesapta zaten kullanılıp kullanılmadığını sorguladı. Oluşturma öncesi HTTP 404 görüldü. |
| `gh repo create ipekerturk/petal-habit-tracker --public --description "…"` | Kullanıcının istediği açıklamayla boş public repository açtı. Boş repository, orijinal history'yi doğrudan push etmeyi mümkün kıldı. |
| `git remote add origin https://github.com/ipekerturk/petal-habit-tracker.git` | Yerel repository'ye GitHub hedefini `origin` adıyla ekledi. |
| `git push -u origin main` | 11 özgün commit'i GitHub'a gönderdi ve yerel `main` dalını `origin/main` ile ilişkilendirdi. |
| `gh repo view … --json …`, `git ls-remote --heads origin refs/heads/main` | İlki görünürlük, açıklama, URL ve varsayılan dalı okudu. İkincisi GitHub'daki `main` commit kimliğini yerel HEAD ile karşılaştırdı. |
| `gh api 'repos/ipekerturk/petal-habit-tracker/git/trees/main?recursive=1' --jq '…'` | Uzak tree'nin dosya listesini çıkardı. Sürüm snapshot'ının yerelde denetlenen 62 dosyayla aynı olduğu doğrulandı. |
| `gh run list --workflow ci.yml --branch main --json …`, `gh run view <run-id> --json …` | CI run'ını bulup commit kimliğini, job'ları ve her step'in sonucunu okudu. Böylece yeşil check'in doğru release commit'ine ait olduğu doğrulandı. |
| `git tag -a v1.0.0 -m 'PETAL v1.0.0' <commit>` | Test edilmiş commit'e annotated tag ekledi. Mesaj ve tagger metadata'sı tag object'inde bulunur. |
| `git push origin refs/tags/v1.0.0` | Yalnız istenen tag'i GitHub'a gönderdi. |
| `gh release create v1.0.0 --verify-tag --title 'PETAL v1.0.0' --notes-file <dosya>` | GitHub'daki tag üzerinden release notlarını yayınladı. `--verify-tag`, eksik bir tag'in yanlış commit üzerinde otomatik oluşturulmasını engeller. |
| `gh release view v1.0.0 --json …`, `git ls-remote --tags origin 'refs/tags/v1.0.0*'`, `git rev-parse 'v1.0.0^{commit}'` | Release URL'sini, public release durumunu ve tag'in işaret ettiği gerçek commit'i doğruladı. |
| `git diff --check`, `git add <dokümanlar>`, `git diff --cached --check`, `git diff --cached --name-only`, `git commit -m "Document the PETAL GitHub publication in Turkish"`, `git push origin main` | Yayın rehberi ve bağlantıları için whitespace kontrolü yaptı, yalnız documentation dosyalarını stage edip commit'ledi ve gönderdi. Release tag'i önceki test edilmiş commit'te kaldı. |
| `git merge-base --is-ancestor v1.0.0 main`, `git status --porcelain`, `git rev-parse HEAD` | Release'in hâlâ `main` geçmişinin parçası olduğunu, working tree'nin temizliğini ve son commit'i kontrol etti. |
| `gh auth logout --hostname github.com --user ipekerturk` | İş bitiminde yalnız bu yayına ayrılan CLI config dizinindeki geçici oturum kaydını kaldırdı. Kendi terminalinde daha sonra ayrıca oturum açabilirsin. |

[GitHub CLI release rehberi](https://cli.github.com/manual/gh_release_create) · [GitHub'ın secret scanning rehberi](https://docs.github.com/en/code-security/concepts/secret-security/secret-scanning)

## PETAL'ı kendi bilgisayarında klonla ve aç

Terminal'de proje için bir üst klasöre geç ve aşağıdaki komutları çalıştır.

```bash
git clone https://github.com/ipekerturk/petal-habit-tracker.git
cd petal-habit-tracker
code .
```

`git clone` geçmişi indirir ve `origin` bağlantısını hazırlar. `cd` proje klasörüne geçirir. `code .` klasörü VS Code'da açar. Komut bulunamazsa VS Code'da **File → Open Folder** ile aynı klasörü seç. Uygulamayı VS Code'un **Terminal → New Terminal** bölümünden de çalıştırabilirsin.

Belirli bir sürüm üzerinde çalışmak için örneğin `git switch -c study-v1.0.0 v1.0.0` kullan. Bu komut tag'den düzenlenebilir bir branch açar. Güncel kodu incelemek için `main` dalına dön.

## Docker ile çalıştır ve durdur

Docker Desktop'ı veya Docker Engine'i başlat. Proje klasöründe environment örneğini bir kez kopyala ve iki ayrı rastgele değer üret.

```bash
cp .env.example .env
openssl rand -hex 32
openssl rand -hex 32
```

`.env` içindeki `POSTGRES_PASSWORD` ve `SESSION_SECRET` alanlarına ürettiğin iki farklı değeri yaz. Docker Compose iç database URL'sini servis bilgileriyle kurar. Dosyayı kaydettikten sonra servisleri başlat.

```bash
docker compose up -d --build --wait
docker compose ps
```

Browser'da [yerel PETAL adresini](http://127.0.0.1:8000) aç ve hesap oluştur. Port doluysa `.env` içinde `PETAL_HTTP_PORT=8002` ve `APP_ORIGIN=http://127.0.0.1:8002` değerlerini birlikte ayarla ve o adresi aç.

```bash
docker compose logs -f app
docker compose stop
docker compose up -d --wait
```

`logs -f app` canlı logları gösterir. Terminalde Control+C log izlemeyi sonlandırır. Servisler `stop` ile durur. Named volume, sonraki başlangıçta PostgreSQL kayıtlarını saklar. Node.js ve PostgreSQL'i doğrudan çalıştırma seçeneği için [ayrıntılı kurulum rehberine](HOW_TO_RUN.md) bak.

## Düzenle, test et ve güncelle

1. Temiz bir working tree ile `main` dalını güncelle, sonra yeni dal aç.

   ```bash
   git status
   git switch main
   git pull --ff-only origin main
   git switch -c study/petal-improvement
   ```

2. VS Code'da örneğin [style.css](../style.css) içinde bir düzenleme yap. Browser'da sonucu görmek için Docker image'ını yeniden build et. Node.js 24 ve npm ile unit ve API testlerini yerelde çalıştır.

   ```bash
   docker compose up -d --build --wait
   npm ci --ignore-scripts
   npm test
   git diff
   ```

3. Değişikliği paylaşmaya karar verirsen ilgili dosyayı seç, stage'deki diff'i incele, commit oluştur ve kendi dalını gönder.

   ```bash
   git add style.css
   git diff --cached
   git commit -m "Refine dashboard spacing"
   git push -u origin study/petal-improvement
   ```

GitHub'da branch'ten pull request açıp Actions sonucunu inceleyebilirsin. Kendi Terminal'inde push için GitHub CLI oturumu gerekiyorsa `gh auth login --hostname github.com --git-protocol https --web` ile giriş yap. Gerekirse `gh auth setup-git` ile CLI'ı kendi Git credential helper'ın olarak ayarlayabilirsin. Public clone için auth gerekmez.

Pull request birleştirildikten sonra `git switch main`, `git pull --ff-only origin main` ve `docker compose up -d --build --wait` komutları seni güncel sürüme taşır. GitHub'dan kodu güncellemek named database volume'unu değiştirmez. Var olan database'de yeni schema migration'ı varsa uygulama başlangıcında çalışır.
