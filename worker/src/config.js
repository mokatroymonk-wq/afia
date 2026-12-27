// إعدادات عافية: صلاحيات الخطط (مجاني / بريميوم) وكود تجربة صاحب المشروع.
// ده المكان الوحيد اللي بنحدد فيه إيه مجاني وإيه بريميوم.

export const ADMIN_ACCESS = Object.freeze({
  owner: "محمد",
  envVar: "ADMIN_CODE",
  // كود تجربة مؤقت لصاحب المشروع. في الإنتاج، غيّره من متغير البيئة ADMIN_CODE.
  defaultCode: "AFIA-MOHAMED-2026",
  tier: "premium",
});

export const ENTITLEMENTS = Object.freeze({
  free: Object.freeze({
    id: "free",
    nameAr: "مجاني",
    features: Object.freeze([
      { key: "calculator", titleAr: "حساب السعرات والماكروز" },
      { key: "day1_meals", titleAr: "خطة أكل ليوم واحد" },
      { key: "basic_workout", titleAr: "خطة تمرين أسبوعية أساسية" },
      { key: "weight_tracking", titleAr: "تتبع الوزن" },
    ]),
  }),
  premium: Object.freeze({
    id: "premium",
    nameAr: "عافية بلس",
    features: Object.freeze([
      { key: "meal_plan_7d", titleAr: "خطة أكل ٧ أيام كاملة ببدائل وقائمة مشتريات", available: true },
      { key: "weekly_adjustment", titleAr: "تعديل تلقائي للسعرات كل أسبوع حسب الوزن", available: true },
      { key: "progressive_workout", titleAr: "برنامج تمرين متقدم بتقدم تدريجي", available: true },
      { key: "ramadan_fasting", titleAr: "وضع رمضان والصيام المتقطع", available: true },
      { key: "smart_coach", titleAr: "مدرّب ذكي يجاوب ويبدل الوجبات", available: false },
      { key: "weekly_report", titleAr: "تقارير أسبوعية", available: false },
      { key: "sync", titleAr: "مزامنة بين الموقع والتطبيق", available: false },
    ]),
  }),
});

export const MEDICAL_NOTICE =
  "الخطة دي عامة ومبنية على البيانات اللي دخلتها، ومش بديل عن استشارة دكتور أو أخصائي تغذية. لو عندك مرض مزمن أو بتاخد أدوية أو حامل أو مرضع، استشر دكتورك قبل ما تبدأ.";

export const DISCLAIMER =
  "الأرقام تقديرية والنتيجة تختلف من شخص للتاني. الالتزام بالأكل والتمرين أهم من أي رقم في الخطة.";
