# ملخص شامل لكل الشغل المنفّذ في لوحة تحكم الأدمن (Bloomify Admin Portal)

> هذا الملف يوثّق بالتفصيل كل التعديلات والإضافات التي تم تنفيذها حتى الآن داخل نطاق **صفحات الأدمن وملفات البيانات والمنطق المرتبطة بها فقط**، مع الالتزام الكامل بمتطلبات ملف الـ **SRS (Version 1.0)** وبدون تعديل أي صفحات عملاء أو ملفات المصادقة الخاصة بباقي الفريق.

---

## 1. نظرة عامة على نطاق العمل

- **المسؤولية الأساسية (Member 2):**
  - `FR-05`: إدارة التصنيفات (Manage Categories)
  - `FR-06`: إدارة المنتجات (Manage Products)
  - `FR-07`: حماية السجلات المرتبطة (Protect Related Records)
- **تم استكمال جميع صفحات بوابة الأدمن الـ 5 بالكامل:**
  1. `admin_category_management.html` — إدارة التصنيفات
  2. `admin_product_management.html` — إدارة المنتجات وفحص كل الحقول السبعة
  3. `admin_stock_management.html` — إدارة المخزون والتنبيهات
  4. `admin_order_management.html` — مراجعة وتأكيد/رفض الطلبات
  5. `admin_dashboard_overview.html` — لوحة الملخص والإحصائيات الحقيقية
- **ملفات لم يتم لمسها:** صفحات العملاء (`pages/customer/*`)، `js/auth.js`، `data/users.json`، `js/cart.js`، `js/wishlist.js`، `js/checkout.js`، `css/*`، و `js/dataManager.js`.

---

## 2. قائمة الملفات المعدّلة والمضافة

| الملف | النوع | الحجم / السطور | الوظيفة |
|---|---|---|---|
| `data/products.json` | معدّل | 7,270 bytes / 218 lines | تصحيح 14 مسار صورة لتطابق الأسماء الفعلية داخل `assets/images/` |
| `js/categories.js` | مُنفَّذ (كان فارغاً) | 27,388 bytes / 656 lines | منطق CRUD + Validation + حماية الحذف للتصنيفات + Controller الصفحة |
| `pages/admin/admin_category_management.html` | معدّل | 17,699 bytes / 227 lines | ربط الواجهة بـ `categories.js` وإضافة Confirmation Modal وحالات التحميل/الخطأ |
| `js/products.js` | مُنفَّذ (كان فارغاً) | 75,486 bytes / 1,658 lines | منطق المنتجات (7 حقول) + 24 صورة مرفقة + حسابات القروش + FR-07 + Stock Controller |
| `pages/admin/admin_product_management.html` | معدّل | 26,663 bytes / 309 lines | ربط الواجهة بـ `products.js` + Modal فحص كل الحقول السبعة + معاينة صور |
| `pages/admin/admin_stock_management.html` | معدّل | 17,137 bytes / 234 lines | ربط الواجهة بـ `products.js` + بطاقات إحصائيات حيّة + تعديل مخزون لكل صف |
| `js/orders.js` | مُنفَّذ (كان فارغاً) | 32,794 bytes / 766 lines | قراءة الطلبات (الأحدث أولاً) + `confirmOrder` / `rejectOrder` + Rollback + Controller |
| `pages/admin/admin_order_management.html` | معدّل | 20,213 bytes / 267 lines | ربط الواجهة بـ `orders.js` + Modal تفاصيل الطلب + إخفاء الأزرار للحالات النهائية |
| `js/adminOverview.js` | جديد | 15,616 bytes / 355 lines | حساب مؤشرات لوحة التحكم الحقيقية والرسم البياني الأسبوعي وأحدث الطلبات |
| `pages/admin/admin_dashboard_overview.html` | معدّل | 21,248 bytes / 290 lines | إزالة الأرقام الثابتة وربط كل البطاقات والرسوم والجدول بـ `adminOverview.js` |

*(تم التحقق من عدم وجود أي تعارضات Git أو علامات Merge في الملفات.)*

---

## 3. التفصيل الفني لكل جزء تم تنفيذه

### أولاً: تصحيح مسارات الصور في `data/products.json`
كان هناك 14 مساراً في `products.json` لا يطابق أسماء الملفات الفعلية داخل `assets/images/` (وهو ما كان سيسبب صور مكسورة خصوصاً على الأنظمة الحساسة لحالة الأحرف):

| التصنيف | المسار القديم | المسار الفعلي المصحّح |
|---|---|---|
| Tulips | `assets/images/Tulips/tulip-01..04.jpg` | `assets/images/Tulips/tulips-01..04.jpg` |
| Sunflowers | `assets/images/Sunflowers/Sunflower-01..03.jpg` | `assets/images/Sunflowers/Sunflowers-01..03.jpg` |
| Orchids | `assets/images/Orchids/Orchid-01..03.jpg` | `assets/images/Orchids/Orchids-01..03.jpg` |
| Bouquets | `assets/images/Bouquets/Bouquet-01..04.jpg` | `assets/images/Bouquets/bouquets-01.jpg` و `Bouquets-02..04.jpg` |

**النتيجة بعد الفحص:** `24` منتجاً / `0` صور مفقودة / `0` اختلاف حالة أحرف / `0` تصنيفات غير موجودة.

---

### ثانياً: إدارة التصنيفات (`js/categories.js` + `pages/admin/admin_category_management.html`)
- **الدوال المصدّرة (`export`):**
  - `normalizeCategoryName(rawName)`
  - `validateCategoryName(rawName, categories, excludeId)`
  - `getCategoryById(id, categories)`
  - `getCategoryNameById(id, categories)`
  - `getCategoryProductCount(categoryId, products)`
  - `addCategory(rawName)`
  - `renameCategory(id, rawName)`
  - `deleteCategory(id)`
- **القواعد المطبّقة:**
  - الاسم مطلوب بعد `trim()`، والطول من **2 إلى 30 حرفاً**.
  - الاسم **فريد (Unique)** مع تجاهل حالة الأحرف (`Roses` = `roses`)، مع السماح بتعديل نفس التصنيف.
  - **استقرار الـ IDs (Section 4.1):** التعديل يحتفظ بنفس الـ `id`، والحذف لا يعيد استخدام الـ ID المحذوف أبداً عبر عدّاد محفوظ في `localStorage` بمفتاح `bloomify_last_category_id`.
  - **حماية الحذف (FR-05):** يمنع حذف أي تصنيف مرتبط بمنتجات، ويعرض رسالة واضحة تحدد السبب والخطوة التالية:
    > `"{name} still contains {count} product(s). Move or delete them first."`
  - **Confirmation Dialog (`#cat-delete-modal`):** يطلب تأكيد المستخدم قبل حذف أي تصنيف فاضي، والإلغاء يترك السجل كما هو.
  - **إصلاح أخطاء النسخة القديمة:**
    - إزالة الـ Array الوهمية (`CATS`) وكل الـ inline `onclick`.
    - كانت دالة `saveCat` القديمة تضيف عنصراً جديداً حتى في حالة التعديل (Edit) — تم إصلاحها لتحديث نفس التصنيف.
    - منع كسر القوالب عند كتابة علامات تنصيص أو أحرف خاصة (باستخدام `textContent` و `addEventListener`).
- **الواجهة والوصولية (NFR-01 / NFR-02 / NFR-03):**
  - عمود `ID` + اسم التصنيف + عدد المنتجات المرتبطة + أزرار `Rename` و `Delete` + عداد `#cat-count`.
  - رسالة خطأ أسفل الحقل مباشرة مع الاحتفاظ بالقيمة المدخلة عند الفشل.
  - حالات `Loading` / `Empty` / `Error + Retry`، ورسائل نجاح/خطأ حيّة بدون reload يدوي.
  - التعامل بأمان مع كون `data/users.json` فارغاً حالياً (تابع لـ Member 1)، مع إظهار خطأ واضح مع Retry لو ملفات الكتالوج أو JSON المحفوظ تالف.

---

### ثالثاً: إدارة المنتجات (`js/products.js` + `pages/admin/admin_product_management.html`)
- **الدوال والثوابت المصدّرة (`export`):**
  - `BUNDLED_IMAGES` (قائمة مجمدة بـ **24 صورة محلية** متحقّق من وجودها)
  - `toPiastres(value)` و `formatPriceEGP(price)` (حساب وتنسيق الأسعار بالقروش الصحيحة لتفادي أخطاء الكسور العشرية)
  - `resolveAssetUrl(assetPath, prefix)`
  - `getProductById(id, products)` (Handoff لباقي الفريق)
  - `validateProductInput(input, categories)`
  - `getPendingOrderIdsForProduct(productId, orders)` و `isProductInPendingOrder(productId, orders)`
  - `addProduct(input)` / `updateProduct(id, input)` / `updateProductStock(id, rawStock)` / `deleteProduct(id)`
- **التحقق من الحقول السبعة (FR-06 & FR-15 & Section 4.1–4.2):**
  1. `id`: تلقائي ومستقر، يُحتفظ به عند التعديل ولا يُعاد استخدامه بعد الحذف (`bloomify_last_product_id`).
  2. `name`: مطلوب بعد `trim()`، **2–60 حرفاً**.
  3. `categoryId`: لازم يطابق تصنيفاً موجوداً فعلاً في `getCategories()`.
  4. `price`: رقم موجب (`> 0`) وبحد أقصى **رقمين عشريين** (`/^\d+(\.\d{1,2})?$/`)، ويُعرض بصيغة `EGP 450.00`.
  5. `stockQuantity`: رقم صحيح (`Integer >= 0`, `/^\d+$/`) — يرفض `1.5` والسالب والفاضي.
  6. `image`: اختيار إلزامي من قائمة الصور المرفقة محلياً `BUNDLED_IMAGES` مع معاينة حية للمسار والصورة، و**Fallback icon + alt text** لو صورة مفقودة (`NFR-02`).
  7. `description`: مطلوب بعد `trim()`، **5–250 حرفاً**.
- **فحص كل الحقول السبعة (Inspect Modal `#product-view-modal`):**
  - زر `View` لكل منتج يعرض جميع الحقول السبعة كاملة (`ID`, `Name`, `Category`, `Price`, `Stock Quantity` مع الحالة النصية, `Local Image Path` + معاينة, `Description`) مع زر مباشر `Edit Product`.
- **حماية السجلات المرتبطة (FR-07):**
  - **منع الحذف** إذا كان المنتج موجوداً في أي طلب حالته `Pending` (يدعم شكلَي `order.lines` و `order.items`) ويذكر رقم الطلب/الطلبات في الرسالة.
  - **عند الحذف المسموح:** يحذف المنتج من كل الـ `bloomify_cart` و `bloomify_wishlist` (يدعم الأشكال المسطحة Flat والمركّبة Nested لكل عميل)، مع **الإبقاء التام** على سطور الطلبات المكتملة (`Confirmed` / `Rejected`).
  - **Rollback آمن (NFR-03):** إذا فشل حفظ `cart` أو `wishlist` أثناء الحذف، تتم استعادة قائمة المنتجات السابقة تلقائياً بدون عرض رسالة نجاح.
- **الواجهة:**
  - إزالة الـ Array الوهمية (`ITEMS`) وكل الـ inline handlers (`onclick`, `onchange`, `oninput`, `onsubmit`).
  - بحث بالاسم / الـ ID / التصنيف / الوصف + فلتر تصنيف ديناميكي من `getCategories()` (أي إعادة تسمية لتصنيف تنعكس فوراً).
  - حالة المخزون ظاهرة كنص (`In stock` / `Sold out` — `NFR-01`).
  - رسائل خطأ بجانب كل حقل مع الاحتفاظ بالقيم المدخلة، و Confirmation Modal للحذف.
  - حالات `Loading` / `Empty` (كتالوج فاضي أو لا توجد نتائج مطابقة) / `Error + Retry`.

---

### رابعاً: إدارة المخزون (`pages/admin/admin_stock_management.html` + `js/products.js`)
- إعادة استخدام `products.js` مباشرة بدون إنشاء ملف JS إضافي غير موجود في هيكل المشروع (`initStockPage()` تعمل فقط عند وجود `#stock-body`).
- **بطاقات ملخص حيّة:** `Total Products` / `Out of Stock (0)` / `Low Stock (1–5)` / `Healthy (> 5)`.
- **بحث وفلتر:** بحث بالاسم أو الـ ID أو التصنيف + فلتر تصنيف ديناميكي + فلتر حالة المخزون، مع ترتيب تلقائي من أقل مخزون للأعلى.
- **تعديل مخزون كل صف (`updateProductStock`):**
  - حقل `type="text" inputmode="numeric"` للسماح باختبار القيم الخاطئة (مثل `1.5` أو `-1`) وإظهار رسالة الخطأ أسفل الحقل مباشرة مع الاحتفاظ بالقيمة.
  - يدعم الضغط على `Enter` أو زر `Update` مباشرة بالكيبورد (`NFR-01`).
  - يحافظ على باقي حقول المنتج دون أي تغيير، ويحمي البيانات السابقة عند فشل الحفظ (`NFR-03`).
- **تنبيهات نصية واضحة:** `Out of Stock` / `Low Stock` / `Healthy` + Banner + Toast للنجاح.

---

### خامساً: إدارة الطلبات (`js/orders.js` + `pages/admin/admin_order_management.html`)
- **الدوال المصدّرة (`export`):**
  - `sortOrdersNewestFirst(orders)`
  - `formatPiastresEGP(piastres)`
  - `getOrderById(orderId, orders)`
  - `checkOrderStock(order, products)`
  - `confirmOrder(orderId)`
  - `rejectOrder(orderId)`
- **المتطلبات المطبّقة:**
  - **FR-12:** عرض كل الطلبات للأدمن **الأحدث أولاً** مع رقم الطلب، العميل (الاسم والإيميل من `getUsers()` أو البيانات المحفوظة بالطلب)، التاريخ والوقت، الإجمالي بالقروش (`EGP xx.xx`)، والحالة النصية، مع **بقاء أسعار وقت الطلب كما هي** حتى لو تغيّر سعر المنتج بعدين.
  - **FR-13 (`confirmOrder`):**
    - فحص **كل سطور الطلب ذرياً (Atomically)** قبل تعديل أي رقم مخزون، وتجميع الكميات لو نفس `productId` تكرر في أكثر من سطر.
    - إذا وجد أي نقص في المخزون (سيناريو T09): يبقى الطلب بالكامل `Pending`، ويبقى كل المخزون دون تغيير، مع رسالة تفصيلية بالمنتجات الناقصة والمطلوب والمتاح.
    - إذا توفرت كل الكميات: خصم المخزون **مرة واحدة فقط** وتغيير الحالة إلى `Confirmed`، مع **Rollback** للمخزون إذا فشل حفظ الطلبات (`NFR-03`).
  - **FR-14 (`rejectOrder` والحالة النهائية):**
    - تغيير الحالة إلى `Rejected` دون المساس بالمخزون.
    - `Confirmed` و `Rejected` حالات نهائية: **تُخفى أزرار `Confirm` و `Reject`** من الجدول ومن الـ Modal، ويُمنع أي تغيير أو تكرار على مستوى الدوال أيضاً.
- **الواجهة:**
  - إزالة الـ Array الوهمية (`ORDERS`) وكل الـ inline `onclick`.
  - بطاقات ملخص حيّة (`Total`, `Pending`, `Confirmed`, `Rejected`) + بحث + فلتر حالة.
  - Modal تفاصيل الطلب (`#admin-order-modal`) يعرض جدول السطور (`Product`, `Qty`, `Unit Price`, `Subtotal`, `Total`) وأزرار القرار إذا كان الطلب `Pending`.
  - حالات `Loading` / `Empty` / `Error + Retry` + Banner + Toast.

---

### سادساً: لوحة الملخص (`js/adminOverview.js` + `pages/admin/admin_dashboard_overview.html`)
- **الدالة المصدّرة (`export`):** `computeDashboardMetrics({ products, categories, orders, users, now })`
- **البيانات الديناميكية الحقيقية:**
  - 6 بطاقات: `Total Products`, `Total Categories`, `Total Customers` (مستخدمي `role === "customer"` فقط), `Total Orders`, `Pending Orders`, `Low Stock Products (≤ 5)` مع سطر يوضّح عدد `out of stock`.
  - شارة `Pending Orders` في الهيدر، واسم الأدمن الحالي في الـ sidebar من `getCurrentUser()`.
  - رسم بياني **Weekly Revenue (EGP)** يحسب إيرادات الطلبات الـ `Confirmed` لآخر 7 أيام بالقروش الصحيحة.
  - أشرطة **Orders by Status** بنسب وعرض حقيقي (آمنة ضد القسمة على صفر عند غياب الطلبات — كما تم إصلاح خطأ البيانات الثابتة السابقة حيث كانت `8%` مكتوبة `w-[12%]`).
  - جدول **Recent Orders** يعرض أحدث 5 طلبات، مع حالة فارغة واضحة عند عدم وجود طلبات.
  - حالات `Loading` / `Error + Retry` وصلاحية الأدمن.

---

## 4. تغطية متطلبات الـ SRS والـ Acceptance Tests

| البند | الوصف | الحالة |
|---|---|---|
| `FR-05` | إدارة التصنيفات (عرض، إضافة، إعادة تسمية، حذف بتأكيد، منع حذف المرتبط بمنتجات، تفريد case-insensitive) | ✅ مكتمل |
| `FR-06` | إدارة المنتجات (عرض، فحص كل الحقول السبعة، إضافة، تعديل بنفس ID، حذف بتأكيد، إلغاء دون تغيير) | ✅ مكتمل |
| `FR-07` | حماية السجلات المرتبطة (منع حذف منتج في Pending، تنظيف Cart و Wishlist، إبقاء الطلبات المكتملة) | ✅ مكتمل |
| `FR-12` | عرض كل الطلبات للأدمن الأحدث أولاً مع هوية العميل والأسعار التاريخية | ✅ مكتمل |
| `FR-13` | تأكيد الطلب بفحص ذري كامل وخصم مرة واحدة وعدم تغيير شيء عند النقص | ✅ مكتمل |
| `FR-14` | رفض الطلب بدون خصم مخزون + إخفاء الأزرار وتجاهل التكرار للحالات النهائية | ✅ مكتمل |
| `FR-15` | Validation صارم لكل الحقول مع رسائل خطأ بجانب الحقل + حسابات بالقروش | ✅ مكتمل |
| `NFR-01` | تصميم موحد، حقول بـ labels، keyboard focus واضح، حالات نصية للمخزون والطلبات | ✅ مكتمل |
| `NFR-02` | حالات نجاح/فشل/فارغ، تحديث فوري بدون reload، fallback للصور المفقودة | ✅ مكتمل |
| `NFR-03` | حماية البيانات الموجودة، Retry عند الخطأ، عدم إظهار نجاح عند فشل الكتابة، Rollback | ✅ مكتمل |
| `FR-04` (Hook) | منع أي مستخدم مسجل دخول بدور غير `admin` من التعديل أو الوصول | ⏳ جاهز للربط الكامل فور انتهاء `js/auth.js` |

---

## 5. مفاتيح التخزين (Storage Keys)

- **تُستخدم من `js/dataManager.js`:**
  - `localStorage`: `bloomify_products`, `bloomify_categories`, `bloomify_users`, `bloomify_orders`, `bloomify_cart`, `bloomify_wishlist`
  - `sessionStorage`: `bloomify_current_user`
- **مفاتيح عدادات إضافية لضمان عدم إعادة استخدام الـ IDs المحذوفة (Section 4.1):**
  - `localStorage`: `bloomify_last_category_id`
  - `localStorage`: `bloomify_last_product_id`

---

## 6. نتائج التحقق الآلي (Node v22.20.0)

تم تشغيل اختبارات آلية لكل وحدة بعد تنفيذها ونجحت جميعها بنسبة 100%:

- **الصور والبيانات (`data/products.json` & `data/categories.json`):**
  - `Products count: 24` | `Missing images: 0` | `Case mismatches: 0` | `Categories count: 7` | `Invalid categoryId: 0`
- **التصنيفات (`js/categories.js` + `admin_category_management.html`):**
  - رفض الفاضي، 1 حرف، 31 حرف، والتكرار (`rOsEs`).
  - سيناريو **T03** كامل: إضافة `Books` ← إعادة تسمية `Reading` بنفس الـ ID ← منع حذف `Roses` ← حذف `Reading` ← التأكد إن ID `8` لا يُعاد استخدامه (`9`).
  - اختبار فشل الكتابة (حفظ البيانات القديمة) + منع `customer` + تطابق **28 ID** بين HTML و JS بدون inline handlers.
- **المنتجات (`js/products.js` + `admin_product_management.html`):**
  - التحقق من وجود **24 صورة** في `BUNDLED_IMAGES` بنفس حالة الأحرف.
  - اختبار **T04**: رفض السعر `0`، 3 أرقام عشرية، صورة غير مرفقة، مخزون `1.5`، والأطوال غير الصحيحة.
  - اختبار **FR-07**: منع الحذف في طلب `Pending` (لشكلَي `lines` و `items`)، وتنظيف `cart` و `wishlist` (للأشكال flat و nested) مع بقاء سطور الطلبات المكتملة، وعدم إعادة استخدام ID `25` (`26`).
  - اختبار Rollback عند فشل كتابة `cart` أثناء الحذف + منع `customer` + تطابق **62 ID** بدون inline handlers.
- **المخزون (`admin_stock_management.html`):**
  - رفض `""`, `"   "`, `"-1"`, `"1.5"`, `"abc"`, `"1e3"`, `"10.0"` بدون تغيير المخزون.
  - نجاح التحديث لـ `15` و `0` مع ثبات كل الحقول الأخرى + فشل الكتابة + منع `customer` + تطابق **25 ID** بدون inline handlers.
- **الطلبات (`js/orders.js` + `admin_order_management.html`):**
  - اختبار الترتيب الأحدث أولاً (**FR-12**).
  - اختبار سيناريو **T08 & T09**: تأكيد طلب منى (خصم `3 → 1`) ← منع التكرار ← بقاء السعر `35` بعد تعديل الكتالوج لـ `40` ← فشل تأكيد طلب علي بسبب نقص المخزون مع بقاء الطلب `Pending` ومخزون القلم `5` ← رفض طلب علي ومنع أي تغيير بعده.
  - تجميع السطور المكررة لنفس المنتج + Rollback عند فشل حفظ الطلبات + منع `customer` + تطابق **36 ID** بدون inline handlers.
- **لوحة الملخص (`js/adminOverview.js` + `admin_dashboard_overview.html`):**
  - دقة الـ 6 بطاقات والنسب المئوية (`60% / 20% / 20%`) وإيرادات آخر 7 أيام بالقروش (`9050` = `EGP 90.50`) واستبعاد الطلبات الأقدم من 7 أيام أو غير المؤكدة.
  - أمان الحالة الفارغة (بدون قسمة على صفر) + تطابق **24 ID** بدون inline handlers.

---

## 7. كيفية التشغيل والاختبار اليدوي

1. افتح المشروع في **VS Code** وشغّل إضافة **Live Server** (مطلوب لأن `fetch` و `ES modules` لا تعمل على `file://`).
2. افتح أي صفحة من صفحات الأدمن داخل `pages/admin/`:
   - `admin_dashboard_overview.html`
   - `admin_category_management.html`
   - `admin_product_management.html`
   - `admin_stock_management.html`
   - `admin_order_management.html`
3. للتجربة السريعة لـ **FR-07** أو **T08/T09** قبل اكتمال صفحة الـ Checkout، يمكنك وضع طلب تجريبي في `localStorage` تحت مفتاح `bloomify_orders` من الـ DevTools Console ثم تجربة التأكيد/الرفض أو محاولة حذف المنتج.

---

## 8. ملاحظات للتنسيق مع باقي الفريق (خارج نطاق التعديل الحالي)

1. **`data/users.json` فارغ حالياً (0 bytes):** عند انتهاء Member 1 من تعبئته وكتابة `js/auth.js`، يُنصح بتحويل شرط `isWriteAuthorized` / `isAdminAuthorized` في `categories.js` و `products.js` و `orders.js` و `adminOverview.js` لمنع المستخدم غير المسجّل (`currentUser === null`) أيضاً وإعادة التوجيه لصفحة الدخول لتفعيل **FR-04** بالكامل.
2. **اتفاق شكل السجلات (Section 4.1):** الكود الحالي يدعم تلقائياً الشكل الموصوف في الـ SRS (`order.lines` بـ `productId`, `name`, `unitPrice`, `quantity`, `total`, `status`, `createdAt`, `customerId`) وكذلك الأشكال الشائعة البديلة للـ `cart` و `wishlist` لضمان سهولة الدمج مع باقي التيم.
3. **إصلاح بسيط عند Member 1 / `dataManager.js`:** يفضّل التحقق من سلوك `initializeData()` عند وجود JSON تالف أو فارغ في `users.json` لضمان نجاح اختبار **T11** الكامل على مستوى التطبيق ككل.
