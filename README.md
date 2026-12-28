# عافية — Afia

موقع + سيرفر (Cloudflare Worker) بالعربي لحساب الاحتياج اليومي، خطة أكل عربية متوفرة في مصر، وخطة تمرين مقاومة.

> الخطة عامة ومش بديل عن استشارة دكتور أو أخصائي تغذية.

## الهيكل

```
afia/
├── worker/                 # Cloudflare Worker + API + اختبارات
│   ├── src/
│   │   ├── config.js       # التقسيم مجاني/بريميوم + كود الإدارة + التنبيه الطبي (المكان الوحيد)
│   │   ├── nutrition.js    # BMR (Mifflin-St Jeor) → TDEE → سعرات الهدف الآمنة → الماكروز
│   │   ├── foods.js        # قاعدة الأكلات (قيم لكل 100 جرام + ألياف)
│   │   ├── mealParser.js   # محلل الأكل بالمكونات من العربي المصري (جرام/كوب/معلقة/عدد/رغيف/كف/شريحة)
│   │   ├── prices.js       # الأسعار الحية (livePrices.json) + جدول تقدير محلي احتياطي + تاريخ التحديث بالعربي + نص التنبيه
│   │   ├── priceSources.js # قراءة صفحات المصادر الأونلاين (سوق العبور + كارفور + The Angry Shopper) وتحويلها لجدول أسعار
│   │   ├── carrefour.js    # قارئ كارفور مصر أونلاين (فرع المعادي): منتجات Next.js، تحويل الوزن/العدد للكيلو، قواعد المطابقة
│   │   └── livePrices.json # آخر أسعار حية اتجابت (بيتحدّث أوتوماتيك من GitHub Actions)
│   │   ├── mealPlan.js     # قوالب الوجبات، البدائل، توزيع 7 أيام، قائمة المشتريات
│   │   ├── workouts.js     # التمارين، البدائل، تقسيم أسبوعي، برنامج تقدم 4 أسابيع
│   │   ├── plan.js         # تجميع الخطة وتقسيمها لـ free / premium
│   │   └── index.js        # الراوتر: /api/* + تقديم ملفات web/
│   ├── test/               # اختبارات node --test
│   ├── wrangler.jsonc      # إعدادات Worker والموقع الثابت (assets: ../web)
│   └── package.json
├── web/                    # الموقع: index.html + styles.css + app.js
├── android/                # تطبيق أندرويد (Kotlin + Jetpack Compose) — عافية v0.4
│   ├── app/src/main/java/com/afia/app/
│   │   ├── data/           # PlanPayload + PlanParser + AfiaApi + التخزين المحلي
│   │   ├── domain/         # منطق الوزن والتنسيق وفحص النموذج (بدون أندرويد، متختبر)
│   │   ├── updates/        # فحص التحديث وتنزيل الـ APK والتحقق منه
│   │   └── ui/             # شاشات Compose (RTL، أخضر/برتقالي)
│   └── app/src/test/       # اختبارات الوحدة (JUnit) + عينات ردود الـ API
├── .github/workflows/      # بناء APK ونشره على GitHub Releases
└── README.md
```

## التشغيل المحلي

```bash
cd worker
npm install
npm test            # اختبارات الوحدة (node --test)
npm run dev         # http://localhost:8787
```

الموقع والـ API بيشتغلوا من نفس السيرفر على المنفذ 8787 (الملفات من `web/` وطلبات `/api/*` من الـ Worker).

## النشر على Cloudflare

1. حط التوكن والـ Account ID في إعدادات المشروع (Secrets) أو في بيئة الطرفية:

   ```bash
   export CLOUDFLARE_API_TOKEN=...      # توكن فيه صلاحية Workers Scripts: Edit + Account Settings: Read
   export CLOUDFLARE_ACCOUNT_ID=...
   ```

2. انشر:

   ```bash
   cd worker
   npm install
   npx wrangler deploy
   ```

3. الرابط العام: `https://afia.mokatroymonk.workers.dev` (الاسم متحدد في `wrangler.jsonc`). السيرفر المنشور بيقدم الموقع + الـ API مع بعض.

كود الإدارة في الإنتاج: حط متغير بيئة سري للـ Worker اسمه `ADMIN_CODE` بالقيمة اللي تختارها:

```bash
npx wrangler secret put ADMIN_CODE
```

لو مش موجود، الـ Worker بيستخدم الكود الافتراضي اللي في `worker/src/config.js`.

## الـ API

### `POST /api/plan`

ياخد JSON:

```json
{
  "sex": "male",
  "age": 30,
  "heightCm": 175,
  "weightKg": 85,
  "activity": "light",
  "goal": "fatLoss",
  "daysPerWeek": 3,
  "place": "gym",
  "preferences": {
    "dislikes": ["سمك"],
    "mealsPerDay": 3,
    "fasting": "none"
  }
}
```

- `sex`: `male` | `female`
- `activity`: `sedentary` (1.2) | `light` (1.375) | `moderate` (1.55) | `high` (1.725)
- `goal`: `fatLoss` | `maintain` | `muscleGain`
- `daysPerWeek`: من 2 لـ 6
- `place`: `home` | `gym`
- `preferences.mealsPerDay`: 3 | 4 | 5
- `preferences.fasting`: `none` | `intermittent` (16:8) | `ramadan`
- `preferences.dislikes`: أسماء أكلات أو تصنيفات (سمك، بيض، فراخ، لحوم، ألبان، فول، بقوليات، مكسرات، عيش، أرز، مكرونة، خضار، فاكهة...)

الرد (مختصر):

```jsonc
{
  "ok": true,
  "access": { "tier": "free", "isAdmin": false, "labelAr": "مجاني" },
  "profile": { /* البيانات بعد التحقق */ },
  "summary": {
    "bmr": 1799, "tdee": 2474, "targetCalories": 1924,
    "direction": -1, "weeklyRateKg": 0.5, "weeklyRatePct": 0.6,
    "bmi": 27.8, "bmiLabelAr": "...", "goalLabelAr": "تخسيس دهون",
    "notes": ["..."],
    "macros": { "proteinG": 153, "fatG": 68, "carbsG": 175, "pct": { "protein": 32, "fat": 32, "carbs": 36 } }
  },
  "free": {
    "day1Meals": { "day": 1, "totals": { /* ... */ }, "meals": [ /* مكونات بالجرام + بديل لكل وجبة */ ] },
    "workout": { "days": [ /* تمرين كل يوم + شرح + بديل */ ] },
    "weightTracking": { "enabled": true, "howToAr": "..." },
    "notes": []
  },
  "premium": {
    "locked": true,
    "features": [ /* ... */ ],
    "preview": { "mealPlanDays": [ /* 7 أيام */ ], "shoppingListItems": 21, "workoutDays": 3 },
    // لو البريميوم مفتوح (كود الإدارة أو اشتراك لاحقًا):
    "mealPlan": { "days": [ /* 7 أيام كاملة ببدائل */ ] },
    "shoppingList": { "groups": [ /* ... */ ], "totalItems": 21 },
    "weeklyAdjustment": { /* ... */ },
    "workoutProgram": { "weeks": [ /* 4 أسابيع تقدم تدريجي */ ] },
    "ramadanMode": { "active": false, "tipsAr": [ /* ... */ ] },
    "coach": { "available": false }, "weeklyReport": { "available": false }, "sync": { "available": false }
  },
  "meta": { "app": "afia", "version": "0.1.0", "generatedAt": "...", "medicalNotice": "...", "disclaimer": "..." }
}
```

الطلب من تطبيق أندرويد (CORS مفتوح): نفس الـ endpoint مع الهيدر `x-afia-unlock` لو معاه كود إدارة.

في `premium.shoppingList` (لما البريميوم مفتوح) كل صنف فيه كمان `priceEgp` (رقم)، `priceDisplayAr` («حوالي 12 ج.م»)، `priceSourceAr` (مصدر السعر: سوق العبور للجملة أو كارفور أونلاين (القاهرة) أو متوسط سوبر ماركت القاهرة أو متوسط سعر السوق المحلي أو تقدير محلي)، و`priceUpdatedAt` (تاريخ آخر تحديث للسعر). والقايمة فيها `estimatedTotalEgp` و`estimatedTotalDisplayAr` و`priceNoteAr` («الأسعار تقريبية ومحدّثة من السوق المصري (أونلاين ومن السوق المحلي)، وممكن تختلف من متجر للتاني ومن وقت للتاني.») و`priceBasisAr` و`pricesUpdatedAt` و`pricesUpdatedAr` («النهاردة 6 صباحًا» / «امبارح 4 عصرًا») و`pricesUpdatedDisplayAr` («آخر تحديث للأسعار: ...») و`pricesStale` و`pricesStaleNoteAr` (بتبقى true لو آخر تحديث بقاله أكتر من 48 ساعة) و`pricesSourcesAr`.

### `POST /api/meal-macros` (مجاني)

حاسبة الأكل بالمكونات. بتاخد JSON:

```json
{ "text": "2 بيضة وكوب رز وصدر فراخ 200 جرام ومعلقتين زيت زيتون" }
```

وفيه اختياريًا نفس حقول `/api/plan` (sex, age, ...) — لو اتبعتت، الرد بيرجع `daily` فيه نسبة الأكلة من احتياج اليوم.

الرد (مختصر):

```jsonc
{
  "ok": true,
  "free": true,
  "text": "2 بيضة وكوب رز وصدر فراخ 200 جرام ومعلقتين زيت زيتون",
  "items": [
    { "raw": "2 بيضة", "foodId": "egg", "nameAr": "بيض مسلوق", "matchedAr": "بيضة", "grams": 100,
      "quantityAr": "2 بيضات", "kcal": 155, "proteinG": 13, "carbsG": 1.1, "fatG": 11, "fiberG": 0,
      "assumed": false, "assumptionAr": null }
  ],
  "unknown": [ { "raw": "كوب سحلب", "messageAr": "مش عارف أقدّر (كوب سحلب)، اكتبه بطريقة تانية أو اكتب الجرام" } ],
  "assumptions": [ "فراخ: افترضنا حصة عادية (150 جم)" ],
  "totals": { "kcal": 519, "proteinG": 75.6, "carbsG": 46, "fatG": 20.4, "fiberG": 0.6 },
  "noteAr": "المجموع ده من غير المكوّن اللي في قايمة «مش عارف أقدّره» فوق.",
  "disclaimerAr": "ده تقدير — مش بديل عن دكتور تغذية.",
  "daily": { "targetCalories": 1924, "kcalPct": 27, "proteinTargetG": 153, "proteinPct": 49, "carbsTargetG": 175, "carbsPct": 26, "fatTargetG": 68, "fatPct": 30 },
  "meta": { "app": "afia", "version": "0.4.0", "free": true, "disclaimer": "..." }
}
```

القواعد:

- الأوزان والمقادير المدعومة: جرام/كجم (ونص وربع)، كوب (وكوبين)، معلقة كبيرة/صغيرة (ومعلقتين و«معلقة ونص»)، رغيف/ربع رغيف/رغيفين، عدد/حبة/قطعة (وحبتين وقطعتين)، كف/حفنة، شريحة، علبة. فيه جدول أوزان لكل أكلة في `worker/src/mealParser.js`.
- **صفر خطأ**: أي مكوّن مش معروف أو كمية مش مفهومة بيرجع في `unknown` برسالة عربية، ومش بيتحسب في `totals`، و`noteAr` بيوضح كده. مفيش تخمين صامت.
- لو مكوّن معروف من غير كمية: بنفترض حصة عادية وبنكتبها في `assumptionAr` و`assumptions`.
- `totals` دايمًا = مجموع `items` بالظبط (بعد تقريب كل مكوّن).
- لو بيانات المستخدم اتبعتت وهي ناقصة/غلط: `daily` بيكون `null` و`dailyErrorAr` فيه سبب، من غير أي نسبة غلط.

### باقي المسارات

| المسار | الطريقة | الوظيفة |
| --- | --- | --- |
| `/api/health` | GET | حالة السيرفر |
| `/api/features` | GET | قايمة المجاني والبريميوم (بدون كود الإدارة) |
| `/api/admin/unlock` | POST `{ "code": "..." }` | التحقق من كود الإدارة (200 لو صح، 401 لو غلط) |
| `/api/meal-macros` | POST `{ "text": "...", ...بيانات اختيارية }` | حاسبة الأكل بالمكونات (مجاني) |

الأخطاء بترجع JSON بالشكل `{ "ok": false, "error": "رسالة بالعربي", "errors": ["..."] }` مع كود 400 للبيانات الغلط.

## المجاني والبريميوم

التقسيم متسجل في مكان واحد: `worker/src/config.js` (`ENTITLEMENTS`).

- **مجاني**: حساب السعرات والماكروز، **حاسبة الأكل بالمكونات «احسب أكلة»** (مجانية دايمًا ومش جزء من عافية بلس)، خطة تمرين أسبوعية أساسية، يوم واحد من خطة الأكل، تتبع الوزن.
- **عافية بلس (بريميوم)**: خطة أكل 7 أيام كاملة ببدائل وقائمة مشتريات، تعديل السعرات أسبوعيًا حسب الوزن، برنامج تمرين بتقدم تدريجي (4 أسابيع)، وضع رمضان/الصيام، ومدرّب ذكي وتقارير أسبوعية ومزامنة (معلّمين «قريبًا» لحد ما يتنفذوا).

الـ API بيرجع الجزئين في حقول منفصلة (`free` / `premium`) عشان الموقع والتطبيق يقفلوا اللي مش متاح. في وضع المجاني، `premium.locked = true` ومفيش تفاصيل خطة الأسبوع جواه، بس معاينة بسيطة.

### كود الإدارة (تجربة محمد)

- الكود الافتراضي: موجود في `worker/src/config.js` (`ADMIN_ACCESS.defaultCode`).
- بيتفعّل من الموقع من زر «عندك كود تجربة؟»، أو من الـ API بالهيدر `x-afia-unlock: <code>` أو `POST /api/admin/unlock`.
- في الإنتاج غيّره من متغير البيئة `ADMIN_CODE` (Secret على Cloudflare).

## قواعد الحساب

- **BMR**: Mifflin-St Jeor (راجل: `10×وزن + 6.25×طول − 5×سن + 5`، ست: نفس المعادلة − 161).
- **TDEE**: BMR × معامل النشاط.
- **سعرات الهدف**: عجز 0.5 كجم/أسبوع للتخسيس (550 سعرة)، زيادة 0.25 كجم/أسبوع لبناء العضل (275 سعرة)، والتثبيت على TDEE. في التخسيس: العجز بيتظبط لو النزول هيزيد عن 1٪ من الوزن أو عن 0.75 كجم/أسبوع، ومش بينزل تحت 1200 سعرة للستات ولا 1500 للرجالة. لو الوزن أقل من الطبيعي مع هدف تخسيس، الخطة بتتحول لتثبيت الوزن.
- **الماكروز**: بروتين 1.6–2.2 جم/كجم حسب الهدف والنشاط، دهون 0.8–1 جم/كجم، والباقي كارب (بحد أدنى 50 جم).
- **خطة الأكل**: كل قالب وجبة بيتوزع على هدف سعرات وبروتين ودهون الوجبة، ومكوناته بالجرام بخطوات عملية (نص رغيف، بيضة، 5 جم زيت...). قائمة المشتريات بتحوّل أوزان الطهي لوزن شراء تقريبي (الرز والمكرونة والعدس نيء، الفراخ واللحمة والسمك نيء).

## تطبيق أندرويد (v0.4)

تطبيق Kotlin + Jetpack Compose عربي RTL، أندرويد 8 (API 26) وأعلى، `versionCode 4` و`versionName 0.4`. بيستخدم نفس `POST /api/plan` و`POST /api/admin/unlock`، وبيعرض أسعار المشتريات التقريبية والمجموع وتاريخ آخر تحديث للأسعار والتنبيه في قائمة المشتريات.

- **رابط الـ API في مكان واحد**: `android/app/build.gradle.kts` → `apiBaseUrl` (الافتراضي `https://afia.mokatroymonk.workers.dev`) وبيدخل التطبيق عن طريق `BuildConfig.API_BASE_URL`. لو الموقع اتنشر على دومين تاني، غيّر القيمة دي أو حط متغير البيئة `AFIA_API_BASE_URL` وقت البناء.
- **الشاشات**: تعريف أول مرة → البيانات → النتيجة (الأرقام والماكروز، اليوم الأول كامل مجانًا، جدول التمرين الأسبوعي) → عافية بلس (معاينة مقفولة بعلامة «للمشتركين» وزر اشتراك بدون دفع، أو المحتوى الكامل لو الكود مفعّل: خطة 7 أيام + قائمة المشتريات بأسعارها التقريبية ومجموعها + برنامج التمرين) → تتبع الوزن برسم بياني (محفوظ على الجهاز) → شاشة «المزيد» (كود التجربة، التحديثات، عن عافية).
- **التخزين**: آخر بيانات وآخر خطة وكود التجربة وتسجيلات الوزن محفوظة على الجهاز (`SharedPreferences`).
- **الصلاحيات**: الإنترنت، وتسطيب التحديث (المستخدم بيوافق من شاشة أندرويد)، وإشعار التنزيل.

### التحديث من جوه التطبيق

- شاشة «المزيد» تقرأ آخر إصدار من GitHub Releases وتقارن `version.json` (`versionCode`) مع النسخة المسطبة، وتنزّل `afia.apk` وتفتح شاشة التسطيب. الفحص التلقائي مرة في اليوم وبيعرض «مش عارفين نتأكد من التحديثات دلوقتي» بس في الفحص اليدوي لو مش عارفين نوصل، من غير رسالة إنترنت مضلّلة.
- التنزيل شغال في Foreground Service بإشعار تقدم (`UpdateService`، `START_STICKY` + WAKE_LOCK) فبيكمّل لو الشاشة طفت أو المستخدم خرج من التطبيق.
- التنزيل قابل للاستكمال: الملف الجزئي `afia-<version>.apk.part` بيفضل على الجهاز، وأول ما التنزيل يكمل بيطلب باقي الملف بـ HTTP `Range` من نفس المكان. لو النت قطع، بيعيد المحاولة 4 مرات ويكمّل من الجزئي (مش بيمسحه)، وبعدها بيقول «التنزيل وقف قبل ما يخلص. جرّب تاني وهيكمّل من مكانه.».
- `ApkUpdater.verify` بيتأكد إن الـ APK: نفس التطبيق، `versionCode` أكبر من المسطبة، ونفس التوقيع (`GET_SIGNING_CERTIFICATES` على أندرويد 9+). أي ملف ناقص أو غلط بيتمسح.
- `UpdateManager` بيحفظ التنزيل الحالي في `SharedPreferences` عشان لو أندرويد قفل الخدمة والـ process، الخدمة لما ترجع تكمّل من نفس النقطة.
- لينكات ثابتة:
  - `https://github.com/mokatroymonk-wq/afia/releases/latest/download/afia.apk`
  - `https://github.com/mokatroymonk-wq/afia/releases/latest/download/version.json`
- **تغيير التوقيع** في `android/app/build.gradle.kts`. لازم يكون ثابت لكل النسخ عشان التحديث يسطّب فوق القديم.

### البناء والنشر (GitHub Actions)

`.github/workflows/android-apk.yml` بيشتغل مع أي تعديل في `android/` (أو يدويًا): اختبارات الوحدة → `assembleRelease` → رفع `dist/afia.apk` و`dist/version.json` على إصدار GitHub باسم `v<versionName>`.

أسرار الريبو (Settings → Secrets and variables → Actions):

| السر | إيه ده |
| --- | --- |
| `AFIA_KEYSTORE_B64` | ملف الـ keystore (PKCS12) بصيغة base64 — مضاف ومضبوط |
| `AFIA_KEYSTORE_PASSWORD` | كلمة سر الـ keystore — مضاف ومضبوط |
| `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID` | لو اتضافوا، الـ workflow بينشر الـ Worker (الـ API + الموقع) كمان مع كل تعديل. من غيرهم التحديث بيوصل للريبو لكن الموقع المنشور بيفضل على النسخة القديمة |

### إصدار جديد

1. زوّد `versionCode` و `versionName` في `android/app/build.gradle.kts` (الـ workflow بيفشل لو `versionCode` مش أكبر من آخر Release).
2. ارفع التعديل على `main` — الـ workflow يبني وينشر، واللي معاه نسخة قديمة هيلاقي التحديث جوه التطبيق.

### تحديث جدول الأسعار (أسعار حية أونلاين)

الأسعار الحية في `worker/src/livePrices.json` وبتتحدّث أوتوماتيك مرتين في اليوم (4:00 و13:00 UTC) من workflow «Update Afia prices» (`.github/workflows/update-prices.yml`). السكربت `worker/scripts/sync-prices.mjs` (أو `npm run prices` جوه `worker/`) بيجيب:

- **سوق الخضار (souqkhodar.com/prices)** — نشرة أسعار سوق العبور للجملة يوميًا: خضار وفاكهة وسمك. السعر المعروض متوسط المدى مضروب في هامش تجزئة تقديري 1.35.
- **كارفور مصر أونلاين (carrefouregypt.com/mafegy/en، فرع المعادي - القاهرة)** — المصدر الأساسي للبروتين والألبان والبقالة: صدور فراخ فيلية طازجة (Chicken Breast Fillet 500 جم)، لحمة بقري ومفرومة، بيض (يتحوّل لكيلو بمعادلة 20 بيضة/كجم)، لبن، زبادي يوناني، رز، مكرونة، توست، فول، عدس، زيت زيتون، سمنة، سكر، وكمان بطاطس وطماطم وخيار وخس وملوخية مجمدة وموز وتفاح وبرتقال وسمك بلطي. كارفور بيحمي صفحاته بأكاماي (curl بيرجع صفحة فاضية 53 بايت)، فالسكربت بيجيب صفحات البحث بمتصفح Chromium حقيقي عن طريق Playwright (`worker/src/carrefour.js` للقراءة والتحويل). السكربت بيشغّل المتصفح بـ`channel: "chromium"` (الـheadless الجديد) لأن الـheadless shell القديم بياخد `ERR_HTTP2_PROTOCOL_ERROR` من أكاماي على GitHub Actions. لو كارفور رجّع أقل من 10 أصناف (أو صفر صفحات)، السكربت بيحتفظ بأسعار كارفور القديمة زي ما هي (نفس القيمة والتوقيت) ومصادر أقل أولوية مش بتستبدلها، والتشغيل بيفشل بشكل ظاهر (`::error::` وexit code 1) بعد ما يكتب الملف.
- **The Angry Shopper (theangryshopper.com)** — متوسط أسعار السوبر ماركت في القاهرة (بتتحدث مرتين يوميًا): بديل احتياطي للبروتين والألبان والبقالة لو كارفور مفيهوش الصنف.

**قواعد المطابقة (مراجعة 2026-12-28):** كل صنف بيستبعد الماركات البريميوم والوجبات الجاهزة والمحضّرات والمصنّعات (meal, glaze, marinated, nuggets, pane, strips, escalope, piccata, steak, روست...)، والسكر البني الخام والبودرة، والتوست اللو كارب/الشوفان، وزيت الزيتون المستورد/البخاخ. الحساب بالوسيط (median) عشان الشواذ ما تأثرش، والتوست بياخد الربع الأدنى (lowerQuartile).

**أولوية المصادر:** الخضار والفاكهة والسمك من سوق العبور زي الأول. البروتين والألبان والبقالة: كارفور أونلاين (القاهرة) لو عنده الصنف، وإلا The Angry Shopper، وإلا التقدير المحلي. كل قاعدة عندها حدود واقعية (مثلاً صدور الفراخ 190–250 ج.م/كجم)، ولو كارفور رجّع رقم برّه المدى بيتستبعد ومش بيتكتب.

**قواعد مطابقة كارفور:** البحث بكلمة لكل صنف (`chicken breast`, `beef`, `minced beef`, `eggs`, `milk`, `greek yogurt`, `white rice`, `spaghetti`, `toast`, `fava beans`, `yellow lentils`, `olive oil`, `vegetable ghee`, `white sugar`, `potato`, `tomato`, `cucumber`, `lettuce`, `frozen molokhia`, `banana`, `apple fruit`, `orange`, `fish`) مع استبعاد الماركات البريميوم والمجمّد والوجبات الجاهزة والمدخّن واللانشون والستيك (للحمة) والآيفون (بحث apple) والعصير (بحث orange) وخراطيم الغاز/Logitech (بحث bolti) والعبوات الصغيرة الغالية للزيت. الوزن/السعر بيتحوّل للكيلو/اللتر من آخر الكارت (500g / 1Kg / 250ml / 30 Eggs...)، ولو الوزن مش مكتوب (زي الخس بالحبة) المنتج بيتستبعد. الحساب بالوسيط (median).

**صدور الفراخ (البانيه):** من كارفور أونلاين (Chicken Breast Fillet 500 جم = 122.50 ج.م → 245 ج.م/كجم)، والمصدر اللي بيتعرض للمستخدم: «كارفور أونلاين (القاهرة)». لو كارفور وقع أو رجّع سعر برّه 190–250 ج.م/كجم، بنرجع لمعايرة السوق المحلي المكتوبة في `LOCAL_MARKET_FOODS` في `worker/src/priceSources.js` (200 ج.م/كجم، المصدر «متوسط سعر السوق المحلي»).

أي صنف ملهاش مصدر أونلاين بياخد التقدير المحلي من `SHOP_PRICES` في `worker/src/prices.js`، وبيتعلّم في الرد بمصدره `priceSourceAr: "تقدير محلي"`. لو مصدر وقع أو صفحته اتغيرت، السكربت بيحتفظ بآخر أسعار شغالة من `livePrices.json` ومش بيكتب صفر ولا ملف فاضي. لو الأسعار بقالها أكتر من 48 ساعة من غير تحديث، الرد بيعلم `pricesStale: true` والواجهة بتعرض تحذير. بعد ما الأسعار تتحدّث، الـ workflow بينشر الـ Worker لو أسرار `CLOUDFLARE_API_TOKEN` و`CLOUDFLARE_ACCOUNT_ID` موجودة.

### اختبارات أندرويد

```bash
cd android
gradle testDebugUnitTest     # فحص الطلب والرد والوزن وفحص التحديث والتنسيق وحسابات التنزيل القابل للاستكمال والأسعار
```

## الخطوات الجاية

1. حسابات ومزامنة بين الموقع والتطبيق.
2. اشتراكات ودفع، والمدرّب الذكي والتقارير الأسبوعية.
3. إشعارات تذكير بالوجبات والتمرين.

## الترخيص

خاص — كل الحقوق محفوظة لصاحب المشروع.
