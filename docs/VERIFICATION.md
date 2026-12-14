# Yerel doğrulama sonuçları

| Alan | Sonuç |
| --- | --- |
| Node test runner ve Supertest | 16 test geçti. HTTP route'lar, kullanıcı izolasyonu, geçersiz input, session rotation ve expiry, CSRF, rate limiting, tarih aritmetiği ve progress hesapları doğrulandı. |
| Gerçek PostgreSQL 17 | 1 integration test geçti. Migration ikinci çalıştırmada tekrar uygulanmadı. Duplicate completion, yabancı owner, tarih aralığı, unique email, preference constraint, session persistence ve tekrarlanan import sınandı. |
| Browser | Registration, sign-in, sign-out, habit create/edit/archive, silme işlemini iptal etme, completion, category filter, takvim, streak, aylık progress, Settings, profile ve açık onaylı import doğrulandı. Başarılı uygulama akışlarında console error gözlenmedi. |
| Responsive | 320, 390, 768 ve 1440 CSS px genişliklerinde progress görünümü test edildi. Ölçülen document width viewport width ile aynıydı. |
| Docker Compose | Node image build edildi, PostgreSQL migration çalıştı ve iki servis health check'i geçti. İki servis durdurulup yeniden açılınca gerçek check-in, habit ve session SQL volume'undan geri okundu. |
| npm audit | Yerel kurulum sırasında registry audit sonucunda bilinen vulnerability rapor edilmedi. Audit sonucunun kapsamı çalıştırıldığı zamandaki registry verisidir. |

[Desktop screenshot](screenshots/dashboard.jpg) ve [mobile dark mode screenshot](screenshots/mobile-progress.jpg) ayrı test database'i üzerinde kullanıcı arayüzünden oluşturulan gerçek kayıtlardan alındı.

GitHub Actions workflow'u için [CI rehberi](CICD_GUIDE.md), ileride yapılacak dış yayın için [deployment rehberi](DEPLOYMENT.md) kullanılabilir. Kamuya açık bir deployment veya hosted GitHub Actions run'u bu yerel doğrulamanın parçası değildir.
