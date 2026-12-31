// خطة تمرين المقاومة: تمارين، بدائل، تقسيم أسبوعي حسب الأيام والمكان، وبرنامج تقدم 4 أسابيع.

export const LEVELS = Object.freeze({ beginner: "مبتدئ", intermediate: "متوسط", advanced: "متقدم" });

export function levelFromActivity(activity) {
  if (activity === "high") return "advanced";
  if (activity === "moderate") return "intermediate";
  return "beginner";
}

const WARMUP_AR =
  "5 دقايق مشي في المكان أو نط خفيف، وبعدها تحريك للمفاصل: رقبة، كتف، وسط، ركب وأكواع. متسيبش التمرين على عضلات باردة.";
const COOLDOWN_AR = "5 دقايق تمدد هادي لأهم العضلات اللي لعبتها، ومية كفاية طول اليوم.";

// كل تمرين: الاسم، العضلة، الشرح، وبديل لو الجهاز أو الأداة مش متاحة.
export const EXERCISES = Object.freeze({
  barbell_squat: {
    nameAr: "سكوات بالبار",
    focusAr: "أرجل وأرداف",
    howToAr: "حط البار على أعلى الضهر، قدميك بعرض الكتفين، وانزل بوسطك لتحت كأنك بتقعد على كرسي، وبعدين اطلع بضهر مستقيم.",
    altAr: "لو البار مش متاح، اعمل سكوات بدمبل أو سكوات بوزن جسمك.",
  },
  leg_press: {
    nameAr: "دفع الأرجل بالجهاز",
    focusAr: "أرجل وأرداف",
    howToAr: "اقعد في الجهاز وحط رجليك على المنصة بعرض الكتفين، وانزل لحد ما ركبك تقرب من صدرك، وبعدين ادفع من غير ما تقفل ركبك للآخر.",
    altAr: "لو الجهاز مشغول، اعمل سكوات بدمبل أو سكوات بوزن الجسم.",
  },
  goblet_squat: {
    nameAr: "سكوات بدمبل",
    focusAr: "أرجل وأرداف",
    howToAr: "امسك دمبل قدام صدرك بإيديك الاتنين، وانزل بوسطك ورا كأنك بتقعد على كرسي، وبعدين اطلع.",
    altAr: "لو مفيش دمبل، امسك إزازة ماية كبيرة أو شنطة تقيلة، أو اعمل سكوات بوزن جسمك.",
  },
  bodyweight_squat: {
    nameAr: "سكوات بوزن الجسم",
    focusAr: "أرجل وأرداف",
    howToAr: "قف بقدمين بعرض الكتفين وإيديك قدامك للتوازن، وانزل بوسطك لتحت وبعدين اطلع.",
    altAr: "لو ركبك بتتعب، انزل لنص الحركة بس، أو اعمل سكوات على كرسي.",
  },
  lunge: {
    nameAr: "الطعن (لانجز)",
    focusAr: "أرجل وأرداف",
    howToAr: "خطوة كبيرة لقدام وانزل بركبتك اللي ورا قريب من الأرض، وبعدين اطلع. بدّل الرجلين.",
    altAr: "لو المساحة ضيقة، اعمل الحركة في مكانك من غير خطوة.",
  },
  glute_bridge: {
    nameAr: "جسر الأرداف",
    focusAr: "أرداف وأسفل الضهر",
    howToAr: "نام على ضهرك وركبك مثنية، وارفع وسطك لفوق كأن جسمك بيقفل خط، واقعد بالراحة.",
    altAr: "لو سهل، ارفع رجل واحدة للفوق.",
  },
  rdl: {
    nameAr: "الرفعة الرومانية",
    focusAr: "أرداف وأسفل الضهر",
    howToAr: "امسك البار أو الدمبل قدام فخدك، وانزل بوسطك ورا وركبك شبه مثنية مع ضهر مستقيم، وبعدين اطلع.",
    altAr: "لو مفيش بار أو دمبل، اعمل جسر الأرداف أو استخدم شنطة تقيلة.",
  },
  calf_raise: {
    nameAr: "رفع السمانة",
    focusAr: "سمانة الرجل",
    howToAr: "قف وارفع كعبيك لتحت على أطراف صوابعك وبعدين انزل بالراحة.",
    altAr: "اعملها على درجة سلم عشان المدى يبقى أطول.",
  },
  pushup: {
    nameAr: "الضغط",
    focusAr: "صدر وكاتف وترايسبس",
    howToAr: "جسمك خط مستقيم، إيديك أعرض من كتفك، وانزل لحد ما صدرك يقرب من الأرض وبعدين اطلع.",
    altAr: "لو صعب، اعمل الضغط بميل على الحيطة أو على ركبك.",
  },
  bench_press: {
    nameAr: "بنش برس بالبار",
    focusAr: "صدر وترايسبس",
    howToAr: "نام على البنش، امسك البار أعرض من كتفك، ونزله لحد صدرك وبعدين ادفعه لفوق.",
    altAr: "لو البنش مش متاح، اعمل ضغط دمبل على الأرض أو ضغط بوزن الجسم.",
  },
  db_press: {
    nameAr: "ضغط دمبل",
    focusAr: "صدر وترايسبس",
    howToAr: "نام على البنش أو الأرض، امسك دمبل في كل إيد، وانزلهم لجانب صدرك وبعدين ادفعهم لفوق.",
    altAr: "استخدم إزازتين ماية أو شنطة في كل إيد، أو اعمل ضغط بوزن الجسم.",
  },
  pike_pushup: {
    nameAr: "ضغط الكتف على شكل V",
    focusAr: "كتف",
    howToAr: "اقعد في وضع الضغط بس وسطك لفوق عشان جسمك يبقى شكل V، ونزل راسك ناحية الأرض وبعدين اطلع.",
    altAr: "لو صعب، اعمل الضغط العادي أو ابدأ بمدى أقل.",
  },
  overhead_press: {
    nameAr: "ضغط الكتف واقف",
    focusAr: "كتف",
    howToAr: "قف وارفع الدمبل من عند كتفك لفوق لحد ما إيدك تعدل، وبعدين نزله بالراحة.",
    altAr: "استخدم إزازة ماية أو شنطة، أو اعمل ضغط الكتف على شكل V بوزن الجسم.",
  },
  lateral_raise: {
    nameAr: "رفع جانبي بالدمبل",
    focusAr: "كتف",
    howToAr: "ارفع الدمبل لجانبك لحد ما يوصل لمستوى الكتف من غير ما تهز جسمك.",
    altAr: "استخدم إزازة ماية صغيرة أو كيس رمل أو مطاط.",
  },
  pullup: {
    nameAr: "العقلة",
    focusAr: "ضهر وبايسبس",
    howToAr: "امسك العقلة أعرض من كتفك واسحب جسمك لفوق لحد ما دقنك تعدي البار، وبعدين انزل بالراحة.",
    altAr: "لو مش قادر، اعمل سحب بمطاط أو سحب بالدمبل على البنش.",
  },
  lat_pulldown: {
    nameAr: "سحب أمامي بالجهاز",
    focusAr: "ضهر وبايسبس",
    howToAr: "اقعد واسحب البار من فوق لحد صدرك، ورجعها بالراحة من غير ما تهز جسمك.",
    altAr: "لو الجهاز مش متاح، اعمل سحب بمطاط أو عقلة.",
  },
  seated_row: {
    nameAr: "سحب أرضي بالجهاز",
    focusAr: "ضهر وبايسبس",
    howToAr: "اقعد واسحب المقبض ناحية بطنك وضهرك مستقيم، وبعدين رجع بالراحة.",
    altAr: "اعمل سحب دمبل منحنٍ أو سحب بمطاط.",
  },
  db_row: {
    nameAr: "سحب دمبل منحني",
    focusAr: "ضهر وبايسبس",
    howToAr: "ميّل بوسطك لقدام وضهرك مستقيم، واسحب الدمبل ناحية وسطك وبعدين نزله.",
    altAr: "استخدم شنطة تقيلة أو إزازة ماية، أو اعمل سحب بمطاط.",
  },
  band_row: {
    nameAr: "سحب بمطاط",
    focusAr: "ضهر وبايسبس",
    howToAr: "ثبت المطاط قدامك واسحبه ناحية وسطك مع تثبيت الكوع جنب جسمك.",
    altAr: "لو مفيش مطاط، اعمل سحب بدمبل أو شنطة تقيلة.",
  },
  face_pull: {
    nameAr: "سحب الحبل ناحية وشك",
    focusAr: "ضهر علوي وكتف",
    howToAr: "اسحب الحبل من مستوى الوش ناحية وشك مع فتح الكوع، ورجع بالراحة.",
    altAr: "لو الكابل مش متاح، ثبّت مطاط عند مستوى وشك واسحبه.",
  },
  bicep_curl: {
    nameAr: "بايسبس بالدمبل",
    focusAr: "بايسبس",
    howToAr: "امسك الدمبل وإيدك جنب جسمك، وارفعها لحد كتفك من غير ما تهز الكوع، وبعدين نزلها بالراحة.",
    altAr: "استخدم إزازة ماية أو شنطة أو مطاط.",
  },
  tricep_pushdown: {
    nameAr: "ترايسبس بالكابل",
    focusAr: "ترايسبس",
    howToAr: "امسك الحبل من فوق وكوعك جنب جسمك، ومد إيدك لتحت كاملة وبعدين ارجع بالراحة.",
    altAr: "اعمل تريسبس بالدمبل أو تريسبس على الكرسي.",
  },
  tricep_dip: {
    nameAr: "ترايسبس على الكرسي",
    focusAr: "ترايسبس",
    howToAr: "حط إيديك على حرف الكرسي وجسمك قدامه، وانزل بجسمك لتحت بالكوع وبعدين اطلع.",
    altAr: "لو كتفك بيتعب، اعمل تريسبس بالدمبل أو بالمطاط.",
  },
  plank: {
    nameAr: "البلانك",
    focusAr: "بطن ووسط",
    howToAr: "اتكئ على ساعديك وأطراف صوابع رجليك، وجسمك خط مستقيم، وشد بطنك ومتسيبش وسطك ينزل.",
    altAr: "لو صعب، اعمل بلانك على ركبك أو على الحيطة.",
  },
  dead_bug: {
    nameAr: "ديد باج",
    focusAr: "بطن ووسط",
    howToAr: "نام على ضهرك وارفع رجلك وإيدك لفوق، ونزل رجل واحدة وإيدك اللي وراها بالتبادل مع تثبيت وسطك.",
    altAr: "ابدأ برجل واحدة بس لحد ما تقوى.",
  },
  russian_twist: {
    nameAr: "الروسي تويست",
    focusAr: "بطن وجانبين",
    howToAr: "اقعد وسطه لفوق شوية، ولف جسمك يمين وشمال بالتبادل.",
    altAr: "استخدم إزازة ماية أو كرة صغيرة عشان تقوى الحركة.",
  },
});

// صور خطوات الحركة: لكل تمرين صورتين (بداية ونهاية) أو 3 صور (بداية، نص، نهاية). الفيديو القصير مش متاح حاليًا.
export const EXERCISE_MEDIA_NOTE_AR =
  "فيديو قصير لكل تمرين مش متاح دلوقتي. بدلًا منه، لكل تمرين صور توضّح الحركة خطوة بخطوة: وضع البداية، ومنتصف الحركة لو الحركة محتاجة، ونهاية الحركة. الصور تقريبية لتوصيل الفكرة.";
export const EXERCISE_VIDEO_AVAILABLE = false;
const FRAME_LABELS_3 = Object.freeze(["وضع البداية", "منتصف الحركة", "نهاية الحركة"]);
const FRAME_LABELS_2 = Object.freeze(["وضع البداية", "نهاية الحركة"]);
// تمارين الحركة فيها واضحة بين البداية والنهاية، فصورتين يكفوا.
const TWO_FRAME_EXERCISES = new Set([
  "leg_press", "glute_bridge", "bench_press", "db_press", "overhead_press", "lateral_raise",
  "pullup", "lat_pulldown", "seated_row", "db_row", "band_row", "face_pull", "bicep_curl",
  "tricep_pushdown", "tricep_dip", "dead_bug", "plank",
]);
const CUSTOM_FRAME_LABELS_AR = Object.freeze({
  lunge: Object.freeze(["الوقوف", "النزول للطعن", "الرجوع للوقوف"]),
  plank: Object.freeze(["الاستناد على اليدين", "بلانك على الساعدين وشد البطن"]),
  dead_bug: Object.freeze(["وضع البداية", "نمد إيد ورجل بالتبادل"]),
  russian_twist: Object.freeze(["وضع البداية", "اللف يمين", "اللف شمال"]),
});

// مسار صورة الغلاف (منتصف الحركة أو نهايتها) وصور الخطوات بأسمائها ووصفها.
export function exerciseMedia(id) {
  const labels = CUSTOM_FRAME_LABELS_AR[id] || (TWO_FRAME_EXERCISES.has(id) ? FRAME_LABELS_2 : FRAME_LABELS_3);
  return {
    image: `workouts/${id}-2.jpg`,
    frames: labels.map((labelAr, i) => ({ src: `workouts/${id}-${i + 1}.jpg`, labelAr })),
  };
}

// دليل كل التمارين بصورها، لـ GET /api/exercises.
export function buildExercisesGuide() {
  return Object.entries(EXERCISES).map(([id, ex]) => ({
    id,
    nameAr: ex.nameAr,
    focusAr: ex.focusAr,
    howToAr: ex.howToAr,
    altAr: ex.altAr,
    ...exerciseMedia(id),
  }));
}

// كل سطر: [معرف التمرين، المجاميع، التكرارات، الراحة بالثواني]
const BLUEPRINTS = Object.freeze({
  gym: Object.freeze({
    fullA: [["barbell_squat", 3, "8-10", 90], ["bench_press", 3, "8-10", 90], ["lat_pulldown", 3, "10-12", 90], ["lateral_raise", 3, "12-15", 60], ["rdl", 3, "10-12", 90], ["plank", 3, "30-45 ثانية", 60]],
    fullB: [["leg_press", 3, "10-12", 90], ["db_press", 3, "10-12", 75], ["seated_row", 3, "10-12", 75], ["overhead_press", 3, "8-12", 75], ["lunge", 3, "10 لكل رجل", 75], ["dead_bug", 3, "10 لكل جهة", 45]],
    fullC: [["goblet_squat", 3, "10-12", 75], ["pushup", 3, "10-15", 60], ["pullup", 3, "6-10", 90], ["face_pull", 3, "12-15", 60], ["rdl", 3, "10-12", 90], ["russian_twist", 3, "15 لكل جهة", 45]],
    upperA: [["bench_press", 4, "8-10", 90], ["lat_pulldown", 4, "8-12", 90], ["overhead_press", 3, "8-12", 75], ["seated_row", 3, "10-12", 75], ["bicep_curl", 3, "10-12", 60], ["tricep_pushdown", 3, "10-12", 60]],
    upperB: [["db_press", 4, "8-12", 75], ["pullup", 4, "6-10", 90], ["lateral_raise", 3, "12-15", 60], ["db_row", 3, "10-12", 75], ["bicep_curl", 3, "12-15", 60], ["tricep_pushdown", 3, "12-15", 60]],
    lowerA: [["barbell_squat", 4, "6-8", 120], ["rdl", 4, "8-10", 90], ["leg_press", 3, "10-12", 75], ["calf_raise", 3, "12-15", 60], ["plank", 3, "30-45 ثانية", 60], ["dead_bug", 3, "10 لكل جهة", 45]],
    lowerB: [["leg_press", 4, "10-12", 90], ["goblet_squat", 3, "10-12", 75], ["lunge", 3, "10 لكل رجل", 75], ["glute_bridge", 3, "12-15", 60], ["calf_raise", 3, "15-20", 45], ["russian_twist", 3, "15 لكل جهة", 45]],
    pushA: [["bench_press", 4, "6-10", 90], ["overhead_press", 3, "8-10", 90], ["db_press", 3, "10-12", 75], ["lateral_raise", 3, "12-15", 60], ["tricep_pushdown", 3, "10-12", 60], ["plank", 3, "30-45 ثانية", 60]],
    pushB: [["db_press", 4, "8-12", 75], ["overhead_press", 3, "8-12", 75], ["pushup", 3, "10-15", 60], ["lateral_raise", 3, "12-15", 60], ["tricep_pushdown", 3, "12-15", 60], ["russian_twist", 3, "15 لكل جهة", 45]],
    pullA: [["lat_pulldown", 4, "8-12", 90], ["seated_row", 3, "10-12", 75], ["db_row", 3, "10-12", 75], ["face_pull", 3, "12-15", 60], ["bicep_curl", 3, "10-12", 60], ["dead_bug", 3, "10 لكل جهة", 45]],
    pullB: [["pullup", 4, "6-10", 90], ["seated_row", 4, "10-12", 75], ["db_row", 3, "10-12", 75], ["face_pull", 3, "12-15", 60], ["bicep_curl", 3, "12-15", 60], ["plank", 3, "30-45 ثانية", 60]],
    legsA: [["barbell_squat", 4, "6-8", 120], ["rdl", 4, "8-10", 90], ["leg_press", 3, "10-12", 75], ["lunge", 3, "10 لكل رجل", 75], ["calf_raise", 4, "12-15", 60], ["plank", 3, "30-45 ثانية", 60]],
    legsB: [["leg_press", 4, "10-12", 90], ["goblet_squat", 3, "10-12", 75], ["rdl", 3, "10-12", 90], ["lunge", 3, "10 لكل رجل", 75], ["calf_raise", 4, "15-20", 45], ["dead_bug", 3, "10 لكل جهة", 45]],
  }),
  home: Object.freeze({
    fullA: [["goblet_squat", 3, "10-12", 75], ["pushup", 3, "8-15", 60], ["db_row", 3, "10-12", 75], ["lateral_raise", 2, "12-15", 60], ["glute_bridge", 3, "12-15", 60], ["plank", 3, "30-45 ثانية", 60]],
    fullB: [["lunge", 3, "10 لكل رجل", 75], ["pike_pushup", 3, "8-12", 60], ["band_row", 3, "12-15", 60], ["overhead_press", 2, "10-12", 60], ["rdl", 3, "10-12", 75], ["dead_bug", 3, "10 لكل جهة", 45]],
    fullC: [["bodyweight_squat", 3, "15-20", 60], ["db_press", 3, "10-12", 75], ["band_row", 3, "12-15", 60], ["lateral_raise", 2, "12-15", 60], ["glute_bridge", 3, "15-20", 60], ["russian_twist", 3, "15 لكل جهة", 45]],
    upperA: [["pushup", 4, "8-15", 60], ["db_row", 4, "10-12", 75], ["overhead_press", 3, "10-12", 60], ["lateral_raise", 3, "12-15", 60], ["bicep_curl", 3, "10-12", 60], ["tricep_dip", 3, "8-12", 60]],
    upperB: [["db_press", 4, "10-12", 75], ["band_row", 4, "12-15", 60], ["pike_pushup", 3, "8-12", 60], ["lateral_raise", 3, "12-15", 60], ["bicep_curl", 3, "12-15", 60], ["tricep_dip", 3, "10-12", 60]],
    lowerA: [["goblet_squat", 4, "10-12", 75], ["rdl", 4, "10-12", 75], ["lunge", 3, "10 لكل رجل", 75], ["glute_bridge", 3, "12-15", 60], ["calf_raise", 3, "15-20", 45], ["plank", 3, "30-45 ثانية", 60]],
    lowerB: [["bodyweight_squat", 4, "15-20", 60], ["lunge", 3, "12 لكل رجل", 60], ["glute_bridge", 3, "15-20", 60], ["rdl", 3, "12-15", 75], ["calf_raise", 4, "15-20", 45], ["dead_bug", 3, "10 لكل جهة", 45]],
    pushA: [["pushup", 4, "8-15", 60], ["db_press", 3, "10-12", 75], ["pike_pushup", 3, "8-12", 60], ["lateral_raise", 3, "12-15", 60], ["tricep_dip", 3, "8-12", 60], ["plank", 3, "30-45 ثانية", 60]],
    pushB: [["db_press", 4, "10-12", 75], ["pushup", 3, "10-15", 60], ["pike_pushup", 3, "8-12", 60], ["lateral_raise", 3, "12-15", 60], ["tricep_dip", 3, "10-12", 60], ["russian_twist", 3, "15 لكل جهة", 45]],
    pullA: [["band_row", 4, "12-15", 60], ["db_row", 3, "10-12", 75], ["face_pull", 3, "12-15", 60], ["bicep_curl", 3, "10-12", 60], ["dead_bug", 3, "10 لكل جهة", 45], ["plank", 3, "30-45 ثانية", 60]],
    pullB: [["band_row", 4, "12-15", 60], ["db_row", 4, "10-12", 75], ["face_pull", 3, "12-15", 60], ["bicep_curl", 3, "12-15", 60], ["dead_bug", 3, "10 لكل جهة", 45], ["plank", 3, "30-45 ثانية", 60]],
    legsA: [["goblet_squat", 4, "10-12", 75], ["rdl", 4, "10-12", 75], ["lunge", 3, "10 لكل رجل", 75], ["glute_bridge", 4, "15-20", 60], ["calf_raise", 4, "15-20", 45], ["plank", 3, "30-45 ثانية", 60]],
    legsB: [["lunge", 4, "10-12 لكل رجل", 75], ["goblet_squat", 3, "12-15", 60], ["glute_bridge", 4, "15-20", 60], ["rdl", 3, "12-15", 75], ["calf_raise", 4, "15-20", 45], ["dead_bug", 3, "10 لكل جهة", 45]],
  }),
});

export const SPLITS = Object.freeze({
  2: Object.freeze(["fullA", "fullB"]),
  3: Object.freeze(["fullA", "fullB", "fullC"]),
  4: Object.freeze(["upperA", "lowerA", "upperB", "lowerB"]),
  5: Object.freeze(["pushA", "pullA", "legsA", "upperA", "lowerA"]),
  6: Object.freeze(["pushA", "pullA", "legsA", "pushB", "pullB", "legsB"]),
});

const WEEK_DAYS = Object.freeze({
  2: ["السبت", "الثلاثاء"],
  3: ["السبت", "الاثنين", "الأربعاء"],
  4: ["السبت", "الأحد", "الثلاثاء", "الأربعاء"],
  5: ["السبت", "الأحد", "الاثنين", "الأربعاء", "الخميس"],
  6: ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"],
});

const DAY_META = Object.freeze({
  fullA: { titleAr: "تمرين جسم كامل (أ)", focusAr: "كل الجسم" },
  fullB: { titleAr: "تمرين جسم كامل (ب)", focusAr: "كل الجسم" },
  fullC: { titleAr: "تمرين جسم كامل (ج)", focusAr: "كل الجسم" },
  upperA: { titleAr: "علوي (أ)", focusAr: "صدر وضهر ودراعات" },
  upperB: { titleAr: "علوي (ب)", focusAr: "صدر وضهر ودراعات" },
  lowerA: { titleAr: "سفلي (أ)", focusAr: "أرجل وأرداف وبطن" },
  lowerB: { titleAr: "سفلي (ب)", focusAr: "أرجل وأرداف وبطن" },
  pushA: { titleAr: "دفع (أ)", focusAr: "صدر وكتف وترايسبس" },
  pushB: { titleAr: "دفع (ب)", focusAr: "صدر وكتف وترايسبس" },
  pullA: { titleAr: "سحب (أ)", focusAr: "ضهر وبايسبس" },
  pullB: { titleAr: "سحب (ب)", focusAr: "ضهر وبايسبس" },
  legsA: { titleAr: "أرجل (أ)", focusAr: "أرجل وأرداف" },
  legsB: { titleAr: "أرجل (ب)", focusAr: "أرجل وأرداف" },
});

function goalGuideline(goal) {
  if (goal === "fatLoss") {
    return "التمرين المقاومة بيحافظ على عضلاتك وأنت بتخس. خلي الراحة بين المجاميع 60-90 ثانية، وممكن تضيف 10-15 دقيقة مشي سريع بعد التمرين أو في يوم الراحة.";
  }
  if (goal === "muscleGain") {
    return "خلي الراحة 90-120 ثانية في التمارين الأساسية، وركّز على زيادة الوزن أو التكرارات كل أسبوع. البروتين موزع على الوجبات هيساعدك.";
  }
  return "حافظ على أداء صحيح ووزن يتحداك، والراحة 60-90 ثانية بين المجاميع.";
}

export function buildWorkoutWeek(profile) {
  const { activity, goal, daysPerWeek, place } = profile;
  const level = levelFromActivity(activity);
  const split = SPLITS[daysPerWeek];
  const weekDays = WEEK_DAYS[daysPerWeek];

  const days = split.map((key, i) => {
    const meta = DAY_META[key];
    const rows = BLUEPRINTS[place][key];
    const exercises = rows.map(([id, sets, reps, restSec], idx) => {
      const ex = EXERCISES[id];
      let finalSets = sets;
      if (level === "beginner") finalSets = Math.max(2, sets - 1);
      if (level === "advanced" && idx < 2) finalSets = sets + 1;
      return {
        id,
        nameAr: ex.nameAr,
        focusAr: ex.focusAr,
        sets: finalSets,
        reps,
        restSec,
        howToAr: ex.howToAr,
        altAr: ex.altAr,
        ...exerciseMedia(id),
      };
    });
    const totalSets = exercises.reduce((sum, e) => sum + e.sets, 0);
    return {
      index: i + 1,
      dayOfWeekAr: weekDays[i],
      titleAr: meta.titleAr,
      focusAr: meta.focusAr,
      estimatedMinutes: Math.round(10 + totalSets * 2.5),
      exercises,
    };
  });

  const guidelinesAr = [
    "سخّن 5-10 دقايق قبل ما تبدأ، وخلّي بين كل جلسة واللي بعدها يوم راحة على الأقل.",
    "لو حسّيت بوجع حاد أو دوخة، وقّف التمرين واستشر دكتور.",
    goalGuideline(goal),
    place === "home"
      ? "في البيت مش لازم أوزان: إزاز ماية، شنطة تقيلة، أو مطاط مقاومة بيعملوا شغل كويس. وكل تمرين ليه بديل من غير أجهزة."
      : "لو جهاز مشغول أو مش متاح، كل تمرين ليه بديل. متستناش.",
  ];
  if (level === "beginner") {
    guidelinesAr.push("بما إنك في مستوى مبتدئ، المجاميع أقل شوية في أول الخطة. ركّز على الأداء الصحيح قبل ما تزوّد.");
  }
  if (level === "advanced") {
    guidelinesAr.push("بما إن مستوى نشاطك عالي، زوّدنا مجموعة في أول تمرينين. لو الأداء اتأثر، ارجع للمجاميع الأساسية.");
  }

  return {
    level,
    levelLabelAr: LEVELS[level],
    place,
    placeLabelAr: place === "gym" ? "الجيم" : "البيت",
    daysPerWeek,
    restDaysAr: "أيام الراحة بتفصل بين الجلسات، والفكرة إنك تتمرن 2-6 أيام حسب اختيارك.",
    warmupAr: WARMUP_AR,
    cooldownAr: COOLDOWN_AR,
    guidelinesAr,
    days,
  };
}

export function buildProgressionProgram(workout) {
  return {
    titleAr: "برنامج 4 أسابيع بتقدم تدريجي",
    levelLabelAr: workout.levelLabelAr,
    noteAr: "الأسبوع الأول بنفس المجاميع اللي في خطتك، وبعدها بنقدم خطوة صغيرة كل أسبوع.",
    weeks: [
      {
        week: 1,
        titleAr: "أسبوع التعلّم",
        summaryAr: "ركّز على الأداء الصحيح، ووقّف قبل الفشل بـ 2-3 تكرارات.",
        stepsAr: ["نفّذ نفس المجاميع والتكرارات اللي في الخطة.", "لو مش متأكد من حركة، شوف شرحها تاني أو صوّر نفسك وأعدّل."],
      },
      {
        week: 2,
        titleAr: "أسبوع الزيادة الأولى",
        summaryAr: "زوّد تكرار واحد في كل مجموعة (في حدود المدى).",
        stepsAr: ["لو وصلت لآخر عدد في المدى في كل المجاميع، زوّد الوزن 2.5 كجم (أو درجة مقاومة أعلى في البيت).", "لو التكرار الأخير صعب جدًا، كمّل بنفس وزن الأسبوع الأول."],
      },
      {
        week: 3,
        titleAr: "أسبوع التحدي",
        summaryAr: "نفس فكرة الأسبوع اللي فات، بس على أول عدد في المدى الجديد.",
        stepsAr: ["ابدأ من أول المدى بالوزن الجديد.", "حاول تزوّد تكرار كل مجموعة عن الأسبوع اللي فات.", "خلي 1-2 تكرار قبل الفشل في آخر مجموعة."],
      },
      {
        week: 4,
        titleAr: "أسبوع التثبيت",
        summaryAr: "ثبّت الأوزان والتكرارات اللي وصلتلها، وقيس الفرق عن الأسبوع الأول.",
        stepsAr: ["كرر نفس أداء الأسبوع الثالث وحاول تزوّد تكرار.", "لو حسّيت بإرهاق كبير، خفف المجاميع للنص في الأسبوع ده.", "بعد الأسبوع الرابع ارجع للأسبوع الأول بوزن أعلى شوية."],
      },
    ],
    progressionRuleAr:
      "التقدم التدريجي: لما تقدر تعمل آخر عدد في المدى في كل المجاميع بأداء كويس، زوّد الوزن 2.5 كجم (أو درجة مقاومة أعلى في البيت) وارجع لأول المدى.",
    deloadAr: "كل 6 لـ 8 أسابيع خد أسبوع خفيف: نفس التمارين بمجاميع أقل ونص الوزن عشان جسمك يرتاح.",
    tipsAr: ["انزل بأداء صح حتى لو التكرار أقل.", "سجّل الأوزان والتكرارات في نوتة أو على الموبايل.", "النوم 7-8 ساعات بيأثر على قوتك وتقدمك."],
  };
}
