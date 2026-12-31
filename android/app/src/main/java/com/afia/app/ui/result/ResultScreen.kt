package com.afia.app.ui.result

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.data.AfiaApi
import com.afia.app.data.ApiErrors
import com.afia.app.data.ApiException
import com.afia.app.data.LocalStore
import com.afia.app.data.Macros
import com.afia.app.data.Plan
import com.afia.app.domain.Fmt
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.HintText
import com.afia.app.ui.components.SectionTitle
import com.afia.app.ui.components.TagBadge
import com.afia.app.ui.theme.AfiaColors
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** شاشة النتيجة: الأرقام والماكروز، اليوم الأول، التمرين، وعافية بلس. */
@Composable
fun ResultScreen(
    plan: Plan,
    store: LocalStore,
    onEdit: () -> Unit,
    onPlanChanged: (Plan) -> Unit
) {
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var showSubscribe by remember { mutableStateOf(false) }
    var showCode by remember { mutableStateOf(false) }
    var codeError by remember { mutableStateOf<String?>(null) }
    var openMeal by remember { mutableStateOf<String?>(null) }
    var openExercise by remember { mutableStateOf<String?>(null) }

    fun unlock(code: String) {
        if (busy) return
        busy = true
        codeError = null
        scope.launch {
            try {
                withContext(Dispatchers.IO) { AfiaApi.unlock(code) }
                store.unlockCode = code
                val newPlan = withContext(Dispatchers.IO) { AfiaApi.requestPlan(store.loadPayload(), code) }
                onPlanChanged(newPlan)
                showCode = false
            } catch (e: ApiException) {
                codeError = e.message ?: "الكود مش صح. راجع الكود وجرب تاني."
            } catch (e: Exception) {
                codeError = ApiErrors.UNEXPECTED
            } finally {
                busy = false
            }
        }
    }

    fun cancelTrial() {
        if (busy) return
        busy = true
        scope.launch {
            try {
                store.unlockCode = ""
                val newPlan = withContext(Dispatchers.IO) { AfiaApi.requestPlan(store.loadPayload(), null) }
                onPlanChanged(newPlan)
            } catch (e: Exception) {
                // لو مفيش نت، الكود اتلغى والخطة هتتحدث لما النت يرجع.
            } finally {
                busy = false
            }
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item { SummaryCard(plan = plan, onEdit = onEdit) }

        item { MacrosCard(plan.summary.macros) }

        item {
            DayMealsCard(
                day = plan.day1,
                title = "خطة اليوم الأول",
                subtitle = "${plan.day1.labelAr} · إجمالي ${Fmt.int(plan.day1.totals.kcal)} سعرة من هدف ${Fmt.int(plan.summary.targetCalories)} تقريبًا",
                notes = plan.day1Notes,
                badge = { FreeBadge() },
                openMeal = openMeal,
                onToggleMeal = { name -> openMeal = if (openMeal == name) null else name },
                footerText = "الكميات بالجرام بعد الطهي. الصور والمكاييل تقريبية و100 جرام مش وزن دقيق 100%. لو مش لاقي مكوّن، استخدم بديل الوجبة. جرّب باقي الأيام كاملة مع عافية بلس."
            )
        }

        item {
            WorkoutCard(
                workout = plan.workout,
                openExercise = openExercise,
                onToggleExercise = { key -> openExercise = if (openExercise == key) null else key }
            )
        }

        item { FoodGuideCard() }

        item { ExerciseGuideCard(workout = plan.workout) }

        item {
            PremiumSection(
                plan = plan,
                busy = busy,
                onSubscribe = { showSubscribe = true },
                onEnterCode = {
                    codeError = null
                    showCode = true
                },
                onCancelTrial = { cancelTrial() }
            )
        }

        item { MedicalNoticeCard(plan) }
    }

    if (showSubscribe) {
        SubscribeDialog(plan = plan, onDismiss = { showSubscribe = false })
    }
    if (showCode) {
        CodeDialog(
            busy = busy,
            error = codeError,
            onDismiss = { if (!busy) showCode = false },
            onConfirm = { code -> unlock(code) }
        )
    }
}

@Composable
private fun StatLine(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            fontSize = 13.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.weight(1f)
        )
        Text(
            text = value,
            fontSize = 14.sp,
            fontWeight = FontWeight.ExtraBold,
            color = MaterialTheme.colorScheme.onSurface
        )
    }
}

@Composable
private fun SummaryCard(plan: Plan, onEdit: () -> Unit) {
    val s = plan.summary
    AfiaCard {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "خطتك جاهزة",
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 13.sp
                )
                Text(
                    text = s.goalLabelAr,
                    style = MaterialTheme.typography.titleLarge,
                    color = MaterialTheme.colorScheme.onSurface
                )
            }
            if (plan.isPremium) {
                TagBadge("عافية بلس", background = AfiaColors.OrangeSoft, foreground = AfiaColors.OrangeDark)
            }
        }
        Spacer(Modifier.height(10.dp))
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(Color(0xFFFFF6EA))
                .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(18.dp))
                .padding(14.dp)
        ) {
            Text(
                text = "هدفك اليومي",
                fontSize = 13.sp,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Row(verticalAlignment = Alignment.Bottom) {
                Text(
                    text = Fmt.int(s.targetCalories),
                    fontSize = 42.sp,
                    fontWeight = FontWeight.Black,
                    color = AfiaColors.GreenDark
                )
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "سعرة في اليوم",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(bottom = 8.dp)
                )
            }
            StatLine("احتياجك اليومي", "${Fmt.int(s.tdee)} سعرة")
            StatLine("جسمك بيحرق وهو مرتاح", "${Fmt.int(s.bmr)} سعرة")
            StatLine("كتلة الجسم", "${Fmt.one(s.bmi)} · ${s.bmiLabelAr}")
        }
        Spacer(Modifier.height(10.dp))
        val rate = when {
            s.direction < 0 ->
                "خطة آمنة: نزول حوالي ${Fmt.one(s.weeklyRateKg)} كجم في الأسبوع (حوالي ${Fmt.one(s.weeklyRatePct)}٪ من وزنك)."
            s.direction > 0 ->
                "خطة آمنة: زيادة حوالي ${Fmt.one(s.weeklyRateKg)} كجم في الأسبوع (حوالي ${Fmt.one(s.weeklyRatePct)}٪ من وزنك)."
            else -> "سعراتك اليومية على قد احتياجك، من غير نزول ولا زيادة."
        }
        Text(
            text = rate,
            fontSize = 14.sp,
            lineHeight = 23.sp,
            fontWeight = FontWeight.Bold,
            color = AfiaColors.GreenDark,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(AfiaColors.GreenSoft)
                .padding(horizontal = 12.dp, vertical = 10.dp)
        )
        s.notes.forEach { note ->
            Text(
                text = "• $note",
                fontSize = 12.sp,
                lineHeight = 20.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 6.dp)
            )
        }
        if (plan.disclaimer.isNotBlank()) {
            Text(
                text = plan.disclaimer,
                fontSize = 11.sp,
                lineHeight = 18.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 8.dp)
            )
        }
        TextButton(onClick = onEdit) {
            Text("غيّر بياناتي", fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun MacroBar(label: String, grams: Double, pct: Int, color: Color) {
    Column(modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(9.dp)
                    .clip(RoundedCornerShape(50))
                    .background(color)
            )
            Spacer(Modifier.width(6.dp))
            Text(
                text = label,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp,
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.weight(1f)
            )
            Text(
                text = "${Fmt.one(grams)} جم",
                fontWeight = FontWeight.ExtraBold,
                fontSize = 14.sp,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "${Fmt.int(pct)}٪",
                fontSize = 12.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(start = 8.dp)
            )
        }
        Spacer(Modifier.height(5.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(9.dp)
                .clip(RoundedCornerShape(50))
                .background(Color(0xFFF3ECE2))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth((pct.coerceIn(2, 100)) / 100f)
                    .height(9.dp)
                    .clip(RoundedCornerShape(50))
                    .background(color)
            )
        }
    }
}

@Composable
private fun MacrosCard(macros: Macros) {
    AfiaCard {
        SectionTitle(title = "ماكروز اليوم", badge = { FreeBadge() })
        Spacer(Modifier.height(8.dp))
        MacroBar("بروتين", macros.proteinG, macros.proteinPct, AfiaColors.Green)
        MacroBar("كارب", macros.carbsG, macros.carbsPct, AfiaColors.Orange)
        MacroBar("دهون", macros.fatG, macros.fatPct, Color(0xFFE0A83A))
        Spacer(Modifier.height(6.dp))
        HintText("بروتين ${Fmt.one(macros.proteinPerKg)} جم لكل كجم من وزنك، ودهون ${Fmt.one(macros.fatPerKg)} جم لكل كجم، والباقي كارب.")
    }
}

@Composable
private fun MedicalNoticeCard(plan: Plan) {
    AfiaCard(background = Color(0xFFFDF9F2), borderColor = MaterialTheme.colorScheme.outlineVariant) {
        Text(
            text = "تنبيه مهم",
            fontWeight = FontWeight.ExtraBold,
            fontSize = 14.sp,
            color = MaterialTheme.colorScheme.onSurface
        )
        Text(
            text = plan.medicalNotice.ifBlank {
                "الخطة دي عامة ومبنية على البيانات اللي دخلتها، ومش بديل عن استشارة دكتور أو أخصائي تغذية. لو عندك مرض مزمن أو بتاخد أدوية أو حامل أو مرضع، استشر دكتورك قبل ما تبدأ."
            },
            fontSize = 12.sp,
            lineHeight = 20.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(top = 4.dp)
        )
    }
}

@Composable
private fun SubscribeDialog(plan: Plan, onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("عافية بلس", fontWeight = FontWeight.ExtraBold) },
        text = {
            Column {
                Text(
                    text = "خطتك كاملة، خطوة بخطوة:",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Spacer(Modifier.height(6.dp))
                plan.premium.features.forEach { feature ->
                    Row(modifier = Modifier.padding(vertical = 3.dp)) {
                        Text(
                            text = "✓",
                            color = MaterialTheme.colorScheme.primary,
                            fontWeight = FontWeight.Black,
                            fontSize = 14.sp
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = if (feature.available) feature.titleAr else feature.titleAr + " (قريبًا)",
                            fontSize = 13.sp,
                            lineHeight = 21.sp,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                Text(
                    text = "الاشتراك هيتاح قريبًا. مش هتدفع حاجة دلوقتي.",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = AfiaColors.OrangeDark
                )
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("تمام") }
        }
    )
}

@Composable
private fun CodeDialog(
    busy: Boolean,
    error: String?,
    onDismiss: () -> Unit,
    onConfirm: (String) -> Unit
) {
    var code by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("كود التجربة", fontWeight = FontWeight.ExtraBold) },
        text = {
            Column {
                Text(
                    text = "اكتب الكود اللي معاك لتفعيل عافية بلس.",
                    fontSize = 13.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = code,
                    onValueChange = { code = it },
                    singleLine = true,
                    enabled = !busy,
                    label = { Text("الكود") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
                if (error != null) {
                    Text(
                        text = error,
                        color = MaterialTheme.colorScheme.error,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(top = 8.dp)
                    )
                }
            }
        },
        confirmButton = {
            TextButton(
                onClick = { onConfirm(code) },
                enabled = !busy && code.isNotBlank()
            ) {
                Text(if (busy) "بنفعّل…" else "فعّل")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss, enabled = !busy) { Text("إلغاء") }
        }
    )
}
