# PETAL Phase 2 öğrenme notları

Bu not, browser-only Phase 2 sürümünün nasıl çalıştığını anlatır. Full-stack sürümün güncel [mimarisi](docs/PROJECT_ARCHITECTURE.md), [çalıştırma adımları](docs/HOW_TO_RUN.md) ve [API rehberi](docs/API_GUIDE.md) için docs bölümünü kullan.

## Phase 1 mimarisi

PETAL, HTML5, CSS ve Vanilla JavaScript ile çalışan bir frontend uygulaması. Phase 1'de Dashboard, altı habit card ve örnek haftalık grafik doğrudan `index.html` içindeydi. `style.css` renkleri, typography'yi, responsive layout'u ve progress ring'i tanımlıyordu. `script.js`, işaretli checkbox'ları DOM üzerinden sayıp Dashboard'u güncelliyordu. Checkbox state tarayıcıdaki elementlerde durduğu için refresh sonrası örnek işaretlere dönülüyordu. Sidebar link'leri aynı sayfadaki bölümlere gidiyordu ve Settings bir popover açıyordu.

Phase 2 aynı dosya yapısını kullanıyor. Her görünüm aynı HTML belgesinde yer alıyor. Ortak header, sidebar, ikonlar, floral görsel ve CSS kuralları paylaşılıyor.

## Hangi dosya neden değişti?

| Dosya | Görevi ve Phase 2 değişikliği |
| --- | --- |
| [index.html](index.html) | Dashboard, My Habits, Progress ve Settings görünümlerini tanımlar. İki listenin paylaştığı `<template>`, habit form için bir `<dialog>` ve silme onayı için ikinci bir `<dialog>` içerir. |
| [style.css](style.css) | Phase 1 görsel dilini korur. Üç nokta menüsü, form alanları, button'lar, empty state ve placeholder card için mevcut renklerden ve ölçülerden yararlanır. |
| [script.js](script.js) | Navigation, render, form validation, CRUD, date-based completion ve localStorage işlemlerini yönetir. |
| [LEARNING_NOTES.md](LEARNING_NOTES.md) | Kodun hangi sırayla ve hangi veriyle çalıştığını örneklerle açıklar. |

`assets/` içindeki floral görsel ve favicon bu aşamada da kullanılıyor. Progress ve Settings birer placeholder sayfa. Dashboard'daki Weekly Progress grafiği Phase 1'den gelen örnek veriyle gösteriliyor.

## State ve bileşenler nasıl iletişim kuruyor?

`script.js` açılışta `state = loadState()` ile veriyi alır. **State**, uygulamanın o anki verisini tutan JavaScript object'tir. `state.habits` array'i habit bilgilerini, `state.completionsByDate` object'i ise tarih başına tamamlanan habit ID'lerini tutar. `editingHabitId` ve `openMenu` gibi geçici UI state değerleri yalnızca sayfa açıkken kullanılır.

Örneğin, tek bir habit içeren örnek bir state JSON olarak şöyle görünebilir.

```json
{
  "habits": [
    {
      "id": "reading",
      "name": "Read 20 Minutes",
      "description": "Make time for a good book.",
      "category": "Learning",
      "icon": "book"
    }
  ],
  "completionsByDate": {
    "2026-12-14": ["reading"]
  }
}
```

`renderHabitLists()` bu state'i okuyup aynı `#habit-card-template` içeriğinden hem Dashboard hem de My Habits için card üretir. `createHabitCard()`, template'i `cloneNode(true)` ile kopyalar, isim ve açıklamayı `textContent` ile yerleştirir, icon için SVG referansını ayarlar. Her checkbox aynı habit ID'sine bağlıdır. Element ID'leri ise listeye göre değişir. Örneğin `dashboard-habit-list-reading-name` ve `managed-habit-list-reading-name` iki farklı element ID'sidir.

İki görünüm ortak state üzerinden iletişim kurar. Bir event handler state'i değiştirir. Render veya progress update fonksiyonu bu state'i okuyarak iki görünümü günceller. Bu yapıda tek veri kaynağı `state` olur. `textContent`, habit adını ve açıklamasını DOM'a düz metin olarak ekler.

## Navigation ve click event

My Habits link'inin `href` değeri `#habits`. Bu link tıklandığında URL'nin hash bölümü değişir. Browser, `hashchange` event'ini çalıştırır. `showPage(true)` bu hash'e karşılık gelen `data-page="habits"` bölümünü gösterir, diğer bölümlere `hidden` uygular ve aktif link'e `aria-current="page"` ekler. İlk açılışta `showPage()` mevcut hash'i de okuduğu için doğrudan `#habits` ile açılan bir link çalışır. Browser'ın Back ve Forward işlemleri de aynı akışı kullanır.

Sabit bir button için listener doğrudan elemente bağlanır.

```js
addHabitButton.addEventListener('click', () => openHabitEditor());
```

Bu satırdaki callback, button tıklandığında boş bir form hazırlayıp `habitDialog.showModal()` çağırır. Sonradan oluşturulan card'lar için **event delegation** kullanılır. Card menüsündeki button'dan çıkan `click` event'i yukarı doğru `document` seviyesine ulaşır. `handleHabitMenuClick()`, `event.target.closest('[data-habit-action]')` ile tıklanan button'ı bulur. `data-habit-action` değeri işlemin `menu`, `edit` veya `delete` olduğunu söyler. Card'lar yeniden render edilince aynı listener yeni button'lar için de çalışır.

Üç nokta button'ı checkbox label'ının dışında durur. Böylece menü açıldığında checkbox değişmez. Card'ın label kısmına tıklamak checkbox'ı değiştirir ve klavyeyle Space tuşu da aynı native kontrolü çalıştırır.

## Form submission ve validation

Add ve Edit aynı `habitForm` ile çalışır. Add sırasında `openHabitEditor()` formu temizler ve `editingHabitId` değerini `null` yapar. Edit sırasında mevcut habit'in ID'sini saklar ve alanları doldurur.

Save button'ı `type="submit"` kullandığı için browser önce dört alandaki `required` kurallarını kontrol eder. Geçerli form, `submit` event'ini üretir. `saveHabitFromForm(event)` içindeki `event.preventDefault()` normal form gönderimini engeller. `new FormData(habitForm)`, input ve select değerlerini `name` attribute'ları üzerinden alır. `trim()`, isim ve açıklamadaki baştaki ve sondaki boşlukları kaldırır. Tamamı boşluktan oluşan bir değer için `setCustomValidity()` mesaj ayarlar ve `reportValidity()` mesajı browser'da gösterir. Kullanıcı alanı düzenlediğinde `input` listener'ı bu özel mesajı temizler.

Cancel button'ı `type="button"` kullanır ve dialog'u kapatır. State güncellemesi `submit` handler'ında gerçekleşir.

## CRUD işlemleri

**CRUD**, Create, Read, Update ve Delete işlemlerinin kısaltmasıdır.

| İşlem | PETAL örneği |
| --- | --- |
| **Create** | My Habits → Add Habit → Save. Örneğin `Evening Walk` için yeni bir ID üretilir ve `state.habits.push({ id, ...values })` ile kayıt eklenir. |
| **Read** | Açılışta `loadState()` kayıtları okur. `renderHabitLists()` bu kayıtların her biri için bir card oluşturur. Edit açılırken handler ilgili habit'i ID üzerinden bulur. |
| **Update** | `Read 20 Minutes` için Edit seçildiğinde `map()`, aynı ID'ye sahip object'e yeni alanları yazar. ID korunduğu için önceki completion kayıtları aynı habit'e bağlı kalır. Checkbox değişimi de ilgili güne ait completion kaydını güncelleyen ayrı bir Update işlemidir. |
| **Delete** | Delete seçilince onay dialog'u açılır. İkinci kez Delete habit seçilirse `filter()` ile ilgili ID aktif listeden çıkarılır. Cancel seçilirse liste olduğu gibi kalır. |

Create, Edit ve onaylı Delete işlemleri `saveState()` sonrasında iki listeyi yeniden render eder. Silinen bir habit'in tarihli completion ID'leri geçmişte saklanır. Günlük özet yalnızca aktif listede bulunan habit'leri sayar.

## localStorage ve tarih anahtarı

`localStorage` veriyi string olarak saklar. PETAL tüm kalıcı state'i `petal-habits-v1` anahtarı altında tutar.

```js
localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
const savedState = localStorage.getItem(STORAGE_KEY);
```

`JSON.stringify()` object'i string'e dönüştürür. Açılışta `loadState()`, varsa string'i `JSON.parse()` ile object'e çevirir ve kayıt yapısına bakar. Anahtar henüz yoksa altı starter habit tamamlanmamış olarak yüklenir. Kullanıcı tüm habit'leri silmişse kaydedilen boş array geçerli bir state'tir ve refresh sonrası da boş kalır. Tarayıcı kaydetmeye izin vermezse uygulama sayfa açıkken işlemeye devam eder ve görünür bir mesaj gösterir.

`getLocalDateKey()` yıl, ay ve günü browser'ın yerel saatine göre birleştirir. Örneğin `2026-12-14` günü `reading` tamamlanınca ID bu tarihin array'ine eklenir. `2026-12-15` için kayıt yoksa yeni günün array'i boş kabul edilir. Önceki tarih kendi kaydını korur. Sayfa açık kalırsa `refreshToday()` tarihi periyodik olarak ve pencereye geri dönüldüğünde kontrol eder.

Depolama, aynı browser profile ve **origin** içinde kullanılır. Örneğin `http://127.0.0.1:8000` ile `http://127.0.0.1:8001` farklı origin'lerdir ve ayrı kayıtları vardır. Kalıcı veriyi düzenli olarak denemek için projeyi aynı localhost adresi ve port üzerinden aç. Dosyayı `file://` üzerinden açtığında localStorage davranışı browser'a göre değişebilir.

## Completion percentage nasıl hesaplanıyor?

`updateDailyProgress()`, bugünün completion ID'lerinden bir `Set` oluşturur. Bu `Set` içinde bulunan aktif habit'leri sayar ve toplamı `state.habits.length` üzerinden alır.

```js
const percentage = total === 0 ? 0 : Math.round((completed / total) * 100);
```

Örneğin altı habit'ten dördü tamamlanmışsa `Math.round((4 / 6) * 100)` sonucu **67** olur. Toplam sıfırsa sonuç **0** olur ve bölme yapılmaz. Fonksiyon metindeki yüzdeyi, tamamlanan ve toplam sayıları, progress ring'in `--completion` CSS custom property değerini ve screen reader için `aria-valuenow` değerini birlikte günceller.

## Bir tıklamadan güncellenen arayüze

1. My Habits sayfasında `Read 20 Minutes` card'ındaki checkbox'ı işaretle.
2. Browser bir `change` event'i üretir. Event, `main` üzerine bağlı `handleHabitCompletion()` listener'ına ulaşır.
3. Handler tarihi kontrol eder, card'ın `data-habit-id` değerinden `reading` ID'sini okur ve ID'yi bugünün completion listesine ekler. Tekrar tıklandığında aynı ID listeden çıkar.
4. `saveState()` güncel state'i JSON olarak localStorage'a yazar.
5. `updateDailyProgress(true)` iki listedeki checkbox'ları, Dashboard sayılarını ve progress ring'i günceller. Dashboard görünürken screen reader özeti de duyurulur.
6. Dashboard'a geçtiğinde aynı habit'i işaretli görürsün. Refresh sonrasında `loadState()` aynı tarihli kaydı yeniden okuyup arayüzü ondan kurar.
