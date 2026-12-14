# Teknik mülakat hazırlığı

Yanıtı proje üzerinden kur. Önce kullanıcı davranışını söyle, sonra ilgili source file'ı göster, son olarak trade-off'u açıkla. Örneğin bir check-in için [mimari sequence diagramı](PROJECT_ARCHITECTURE.md) üzerinden browser click, HTTP PUT, owner kontrolü, SQL transaction ve render akışını iki dakikada anlat.

| Soru | PETAL ile yanıtı nasıl kurarsın? |
| --- | --- |
| Neden Vanilla JavaScript? | Native checkbox ve dialog, küçük bir UI'da fazla abstraction gerektirmez. [script.js](../script.js) template, event delegation ve state update ile component davranışı sağlar. Daha karmaşık UI'da doğrudan DOM yönetiminin maliyetini ve React alternatifini anlat. |
| Habit'i silince geçmiş neden duruyor? | Delete archive date yazar. SQL completion satırları kalır ve progress arşiv gününe kadar habit'i dahil eder. Fiziksel DELETE, historian veriyi kaybettirir. |
| Session ile JWT arasındaki fark ne? | PETAL session ID cookie ile PostgreSQL'de tutulan state'e erişir. Logout store kaydını yok eder. Stateless JWT ile farklı servislerin token doğrulaması ve revocation tasarımı farklı olur. |
| CSRF ve XSS nasıl ayrılır? | CSRF başka origin'den mevcut session adına write tetiklemeye çalışır. XSS sayfa içinde script çalıştırma riskidir. PETAL token ve origin kontrolü, ardından CSP ve güvenli DOM metin yerleştirmesi kullanır. |
| İki kullanıcı birbirinin kayıtlarını nasıl göremez? | Session'daki owner ID her repository sorgusuna parametre olarak verilir. Composite FK başka owner için completion yazılmasını database seviyesinde de engeller. |
| Check-in'i iki kez gönderirsem? | PUT hedef durumu ayarlar. Completed satırı için composite PK ve `ON CONFLICT DO NOTHING` kullanılır. Integration testinde aynı çağrılar eşzamanlı çalışır. |
| Zaman dilimi nasıl işleniyor? | Account timezone bugün sınırını belirler, completion bir `date` kolonudur. Streak takvim günlerini karşılaştırır, timestamp sürelerini toplamaya dayanmaz. |
| İlerleme yüzdesini nasıl test ettin? | Testte gün başına gerçek scheduled check-in sayısı toplanır. Future days ve archive sınırları kontrol edilir. Browser'da gerçek check-in girince chart ve Dashboard sayısı değişir. |
| Test double ve gerçek integration test arasında fark var mı? | Memory repository HTTP/auth davranışını hızlı sınar. PostgreSQL suite'i migration, integrity ve transaction davranışını gerçek engine'de doğrular. |
| Docker ve CI ne kazandırıyor? | Compose app, network, health check ve volume ile tekrar kurulabilir ortam verir. CI dependency lockfile, Node 24 ve disposable PostgreSQL ile aynı test suite'lerini otomatik çalıştırır. |
| Daha büyük ölçek için ne değiştirirsin? | Tek process rate limiter'ı distributed hale getir, history endpoint'ine pagination ekle, CSS chart'ın veri sınırını gözden geçir ve DB index etkisini ölç. Ölçümler değişikliği yönlendirmeli. |

## Canlı kod alıştırmaları

1. **Debugging.** Login olmuş bir kullanıcıda başka bir owner ID'siyle yapılan habit erişimi için 404 döndüğünü [api.test.mjs](../tests/api.test.mjs) içinde bul. 404 ile 403 arasındaki bilgi sızıntısı farkını açıkla.
2. **API tasarımı.** Haftalık progress için `GET /api/progress?period=week` çağrısı varken browser neden paylaşılan pure fonksiyonla tekrar hesaplayabiliyor? Server aggregation, browser cache ve network istek sayısı arasında karar ver.
3. **SQL.** Bir kullanıcı için tarih sıralı completion sorgusunu yaz. Hangi index'in kullanılabileceğini söyle ve gerçek test database'inde `EXPLAIN` ile doğrula.
4. **HCI.** Keyboard ile dialog aç, Space ile checkbox değiştir ve Escape ile menü kapat. Focus davranışı ve screen reader etiketleri için en az bir test senaryosu yaz.
5. **Teslim.** Yeni branch'te küçük bir CSS değişikliği yap, testleri çalıştır, diff'i incele ve İngilizce anlamlı bir commit mesajı ekle. Arşiv verisini etkileyen bir migration olsaydı rollout ve backup planının neye benzeyeceğini anlat.
