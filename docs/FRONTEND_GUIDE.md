# Frontend rehberi

## Browser nasıl başlatıyor?

[index.html](../index.html), `script.js` dosyasını module olarak yükler. CSS dosyası typography, renk değişkenleri, responsive sidebar ve dialog biçimlerini kurar. [script.js](../script.js) en sonda `applyTheme()` ve `start()` çağırır. `start()`, `GET /api/auth/session` yanıtına göre login formunu gösterir veya `GET /api/workspace` yanıtını `showWorkspace()` ile render eder. Başlangıç isteği başarısızsa **Try again** aynı akışı tekrar başlatır.

Dashboard ve My Habits aynı `habit-card-template` içeriğini kullanır. `createHabitCard(habit, listId)` template'i kopyalar, `data-habit-id` ile record kimliğini card'a bağlar ve isim ile açıklamayı `textContent` ile yazar. Her listeye ayrı DOM ID üretilir. Böylece her checkbox kendi label ve description elementini bulur.

## Navigation, state ve event

`showPage(true)` URL hash'inden route'u okur. Örneğin `#progress` seçildiğinde sadece `data-page="progress"` görünür ve sidebar'daki link `aria-current="page"` alır. `hashchange` browser Back ve Forward ile de çalışır. Navigation sonrası heading'e focus taşınır. Sidebar mobilde altta görünür.

Browser state'te `habits`, `completionsByDate`, `profile` ve `preferences` vardır. Bu object, API'den yüklenen workspace'in UI için kullanılabilir kopyasıdır. Settings kaydedilince server'ın döndürdüğü preference yeni state olur. `renderSettings()` theme'yi `data-theme` üzerinden uygular.

Sabit buton örneği `addHabitButton.addEventListener('click', () => openHabitEditor())`. Sonradan template'ten üretilen butonlar için event delegation kullanılır. `handleHabitMenuClick()`, tıklanan elementin üstünde `[data-habit-action]` arar. Menü button'ı checkbox label'ının dışında olduğu için menü açmak habit'i tamamlamaz.

## Form ve API

Create ve Edit aynı `habitForm` ile çalışır. Formdaki `required` alanlar native validation'dan geçer. `saveHabitFromForm(event)`, `preventDefault()` ile page navigation'ı engeller, `FormData` ile değerleri alır ve `trim()` sonrasında boş alanı raporlar. Server ayrıca alanları bağımsız olarak doğrular.

```js
const habit = await api(existingId ? `/habits/${existingId}` : '/habits', {
  method: existingId ? 'PUT' : 'POST', body: values
});
```

Bu satır [script.js](../script.js) içindedir. `api()`, [api-client.mjs](../lib/api-client.mjs) içinde JSON body, session cookie ve CSRF header'ını ekler. `runChange()` istek sürerken ilgili kontrolü devre dışı bırakır ve hata mesajını doğru formda gösterir. Controller success döndürürse yeni habit state'e eklenir veya mevcut habit güncellenir. Silme onayı varsa backend habit'i arşivler ve arşivlenmiş record'u browser'a döndürür.

## Progress ve accessibility

`updateDailyProgress()` yalnızca o gün başlamış aktif habit'leri haritada arar, iki habit listesindeki checkbox'ları eşitler ve ring yüzdesini `--completion` ile değiştirir. `aria-valuenow` ve `role="status"` sayesinde sayısal sonuç screen reader'a da aktarılır. `createProgressView()` seçilen günün history'sini, haftalık veya aylık bar'ları ve streak'leri çizer. Takvim tarih butonları seçimi `aria-pressed` ile bildirir.

Geçmiş raporlar arşivlenen habit'leri arşiv gününe kadar değerlendirir. Dashboard'un bugünkü özeti aktif habit'leri sayar. Aynı günde bir habit arşivlendiğinde bu iki görünümdeki payda farklı olabilir.

## Alıştırma

Bir check-in gönderirken Network panelinde isteği bul. Browser'ı tekrar yükle ve `GET /api/workspace` verisindeki aynı habit ID'sini kontrol et. Sonra mobil viewport'ta Tab, Shift+Tab ve Escape ile habit dialog'unu dene. Focus'un hangi elemente geri döndüğünü [restoreFocusAfterDialog()](../script.js) ile karşılaştır.
