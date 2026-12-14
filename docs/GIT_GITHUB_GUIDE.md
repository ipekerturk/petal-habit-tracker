# Git ve GitHub rehberi

Git, dosyaların snapshot'larını ve değişiklik geçmişini lokal repository'de tutar. GitHub, istersen bu repository'yi başka kişilerle paylaşabileceğin remote hizmetidir. PETAL'ın branch'i `main`. Commit geçmişi Phase 2 prototype'ından başlayıp gerçek progress, API, PostgreSQL, auth, browser integration, Docker ve CI aşamalarını ayrı adımlarda gösterir.

```bash
git status --short
git log --oneline
git show c389069 --stat
git diff
git diff --staged
```

Örnek commit `c389069`, calendar, streak, profile ve theme işlerinin hangi dosyaları eklediğini gösterir. **Working tree**, şu an editlediğin dosyalardır. **Index**, bir sonraki commit'e hazırlanan değişikliklerdir. **Commit**, aşamayı açıklayan isimli snapshot'tır.

## Yeni bir çalışma branch'i

1. `git switch -c study/calendar-empty-state` ile bir branch aç.
2. Bir küçük değişiklik yap, `npm test` çalıştır.
3. `git diff` ile sonucu gör. Yalnız ilgili dosyayı `git add <dosya>` ile stage et.
4. `git diff --staged` ile doğrula ve `git commit -m "Clarify the empty calendar state"` yaz.

[.gitignore](../.gitignore) `node_modules/`, gerçek `.env` ve output log'larını Git dışı tutar. `.env.example` yalnız örnek alanları içerir. `git status --ignored` ile kontrol edebilirsin. Stage etmeden önce URL'leri, görüntülerde görünen verileri, credential'ları ve kişisel bilgileri incele. Git author ayarı bu repository'de genel bir proje kimliğiyle başlar. Yeni commit'ler için kendi tercih ettiğin GitHub no-reply adresini local Git config'e yazabilirsin.

## GitHub'a kendin yayınlama

Yayınlamaya karar verdiğinde GitHub üzerinden boş bir repository oluştur. Remote URL'yi kontrol ettikten sonra bu komutları **sen** çalıştırabilirsin.

```bash
git remote add origin <GitHub-repository-URL>
git remote -v
git push -u origin main
```

GitHub'daki **Actions** tab'ında check sonucunu gözden geçir. [CI/CD rehberi](CICD_GUIDE.md) build ve test sonuçlarını okumayı açıklar. README ve screenshot'lar remote repository açıldığında aynı relative path'lerle çalışır.
