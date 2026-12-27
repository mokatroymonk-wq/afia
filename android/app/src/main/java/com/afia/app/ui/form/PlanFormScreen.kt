package com.afia.app.ui.form

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.data.AfiaApi
import com.afia.app.data.ApiErrors
import com.afia.app.data.ApiException
import com.afia.app.data.Plan
import com.afia.app.data.PlanPayload
import com.afia.app.domain.Fmt
import com.afia.app.domain.PlanFormValidator
import com.afia.app.ui.components.ChoiceCard
import com.afia.app.ui.components.HintText
import com.afia.app.ui.components.NumberField
import com.afia.app.ui.components.PrimaryButton
import com.afia.app.ui.components.Segmented
import com.afia.app.ui.components.SelectChip
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
private fun FieldLabel(text: String) {
    Text(
        text = text,
        fontWeight = FontWeight.Bold,
        fontSize = 14.sp,
        color = MaterialTheme.colorScheme.onSurface
    )
}

/** شاشة البيانات: النوع، السن، الطول، الوزن، النشاط، الهدف، التمرين، الوجبات، والصيام. */
@Composable
fun PlanFormScreen(
    initial: PlanPayload,
    isEditing: Boolean,
    onCancel: (() -> Unit)?,
    onPlanReady: (PlanPayload, Plan) -> Unit
) {
    var sex by remember { mutableStateOf(initial.sex) }
    var age by remember { mutableStateOf(initial.age.toString()) }
    var height by remember { mutableStateOf(Fmt.one(initial.heightCm)) }
    var weight by remember { mutableStateOf(Fmt.one(initial.weightKg)) }
    var activity by remember { mutableStateOf(initial.activity) }
    var goal by remember { mutableStateOf(initial.goal) }
    var days by remember { mutableStateOf(initial.daysPerWeek.toString()) }
    var place by remember { mutableStateOf(initial.place) }
    var meals by remember { mutableStateOf(initial.mealsPerDay.toString()) }
    var fasting by remember { mutableStateOf(initial.fasting) }
    val dislikes = remember {
        mutableStateListOf<String>().apply {
            addAll(initial.dislikes.filter { it in PlanPayload.DISLIKE_CHIPS })
        }
    }
    var otherDislikes by remember {
        mutableStateOf(initial.dislikes.filter { it !in PlanPayload.DISLIKE_CHIPS }.joinToString("، "))
    }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    fun submit() {
        if (loading) return
        val problem = PlanFormValidator.validate(age, height, weight)
        if (problem != null) {
            error = problem
            return
        }
        val ageValue = PlanFormValidator.parseNumber(age)?.toInt() ?: initial.age
        val heightValue = PlanFormValidator.parseNumber(height) ?: initial.heightCm
        val weightValue = PlanFormValidator.parseNumber(weight) ?: initial.weightKg
        val payload = PlanPayload(
            sex = sex,
            age = ageValue,
            heightCm = heightValue,
            weightKg = weightValue,
            activity = activity,
            goal = goal,
            daysPerWeek = days.toIntOrNull() ?: 3,
            place = place,
            dislikes = (dislikes + PlanPayload.splitDislikes(otherDislikes)).distinct(),
            mealsPerDay = meals.toIntOrNull() ?: 3,
            fasting = fasting
        )
        error = null
        loading = true
        scope.launch {
            try {
                val plan = withContext(Dispatchers.IO) { AfiaApi.requestPlan(payload, null) }
                loading = false
                onPlanReady(payload, plan)
            } catch (e: ApiException) {
                loading = false
                error = e.message ?: ApiErrors.UNEXPECTED
            } catch (e: Exception) {
                loading = false
                error = ApiErrors.UNEXPECTED
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 8.dp)
    ) {
        if (onCancel != null) {
            TextButton(onClick = onCancel, enabled = !loading) {
                Text("رجوع من غير تغيير")
            }
        }
        Text(
            text = if (isEditing) "عدّل بياناتك" else "بياناتك",
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.onBackground
        )
        HintText("دقيقة واحدة وهتكون جاهز.")
        Spacer(Modifier.height(16.dp))

        FieldLabel("النوع")
        Spacer(Modifier.height(6.dp))
        Segmented(
            options = listOf("male" to "ذكر", "female" to "أنثى"),
            selected = sex,
            onSelect = { sex = it }
        )
        Spacer(Modifier.height(14.dp))

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            NumberField(
                label = "السن",
                value = age,
                onChange = { age = it },
                modifier = Modifier.weight(1f)
            )
            NumberField(
                label = "الطول (سم)",
                value = height,
                onChange = { height = it },
                modifier = Modifier.weight(1.15f),
                decimal = true
            )
            NumberField(
                label = "الوزن (كجم)",
                value = weight,
                onChange = { weight = it },
                modifier = Modifier.weight(1.15f),
                decimal = true
            )
        }
        Spacer(Modifier.height(14.dp))

        FieldLabel("نشاطك اليومي")
        Spacer(Modifier.height(6.dp))
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ChoiceCard(
                    title = "قاعد",
                    subtitle = "شغل مكتبي أو حركة قليلة",
                    selected = activity == "sedentary",
                    onClick = { activity = "sedentary" },
                    modifier = Modifier.weight(1f)
                )
                ChoiceCard(
                    title = "نشاط خفيف",
                    subtitle = "مشي أو شغل فيه حركة ١-٣ أيام",
                    selected = activity == "light",
                    onClick = { activity = "light" },
                    modifier = Modifier.weight(1f)
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ChoiceCard(
                    title = "نشاط متوسط",
                    subtitle = "حركة أو رياضة ٣-٥ أيام",
                    selected = activity == "moderate",
                    onClick = { activity = "moderate" },
                    modifier = Modifier.weight(1f)
                )
                ChoiceCard(
                    title = "نشاط عالي",
                    subtitle = "شغل بدني أو رياضة ٦-٧ أيام",
                    selected = activity == "high",
                    onClick = { activity = "high" },
                    modifier = Modifier.weight(1f)
                )
            }
        }
        Spacer(Modifier.height(14.dp))

        FieldLabel("هدفك")
        Spacer(Modifier.height(6.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ChoiceCard(
                title = "تخسيس دهون",
                subtitle = "نزول تدريجي وآمن",
                selected = goal == "fatLoss",
                onClick = { goal = "fatLoss" },
                modifier = Modifier.weight(1f)
            )
            ChoiceCard(
                title = "تثبيت",
                subtitle = "تحافظ على وزنك",
                selected = goal == "maintain",
                onClick = { goal = "maintain" },
                modifier = Modifier.weight(1f)
            )
            ChoiceCard(
                title = "بناء عضل",
                subtitle = "زيادة بسيطة مع تمرين",
                selected = goal == "muscleGain",
                onClick = { goal = "muscleGain" },
                modifier = Modifier.weight(1f)
            )
        }
        Spacer(Modifier.height(14.dp))

        FieldLabel("أيام التمرين في الأسبوع")
        Spacer(Modifier.height(6.dp))
        Segmented(
            options = listOf("2" to "٢", "3" to "٣", "4" to "٤", "5" to "٥", "6" to "٦"),
            selected = days,
            onSelect = { days = it }
        )
        Spacer(Modifier.height(14.dp))

        FieldLabel("مكان التمرين")
        Spacer(Modifier.height(6.dp))
        Segmented(
            options = listOf("home" to "البيت", "gym" to "الجيم"),
            selected = place,
            onSelect = { place = it }
        )
        Spacer(Modifier.height(14.dp))

        FieldLabel("عدد الوجبات في اليوم")
        Spacer(Modifier.height(6.dp))
        Segmented(
            options = listOf("3" to "٣ وجبات", "4" to "٤ وجبات", "5" to "٥ وجبات"),
            selected = meals,
            onSelect = { meals = it }
        )
        Spacer(Modifier.height(14.dp))

        FieldLabel("طريقة الأكل")
        Spacer(Modifier.height(6.dp))
        Segmented(
            options = listOf("none" to "عادي", "intermittent" to "صيام متقطع", "ramadan" to "رمضان"),
            selected = fasting,
            onSelect = { fasting = it }
        )
        Spacer(Modifier.height(14.dp))

        FieldLabel("أكلات مش بتحبها؟ (اختياري)")
        Spacer(Modifier.height(6.dp))
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            PlanPayload.DISLIKE_CHIPS.chunked(3).forEach { rowItems ->
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    rowItems.forEach { item ->
                        SelectChip(
                            label = item,
                            selected = item in dislikes,
                            onClick = {
                                if (item in dislikes) dislikes.remove(item) else dislikes.add(item)
                            }
                        )
                    }
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = otherDislikes,
            onValueChange = { otherDislikes = it },
            label = { Text("أكلات تانية (مثلًا: تونة، عدس)") },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(18.dp))

        if (error != null) {
            Text(
                text = error ?: "",
                color = MaterialTheme.colorScheme.error,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp,
                modifier = Modifier.padding(bottom = 10.dp)
            )
        }

        PrimaryButton(
            text = when {
                loading -> "بنحسب خطتك…"
                isEditing -> "حدّث خطتي"
                else -> "اعمل خطتي"
            },
            onClick = { submit() },
            enabled = !loading
        )
        Spacer(Modifier.height(10.dp))
        HintText("بياناتك بتستخدم بس عشان نحسب خطتك.")
        Spacer(Modifier.height(20.dp))
    }
}
