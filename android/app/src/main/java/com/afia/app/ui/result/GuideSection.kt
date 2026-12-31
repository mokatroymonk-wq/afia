package com.afia.app.ui.result

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.afia.app.data.AfiaApi
import com.afia.app.data.ApiException
import com.afia.app.data.Exercise
import com.afia.app.data.FoodGuideItem
import com.afia.app.data.WorkoutWeek
import com.afia.app.domain.Fmt
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.SectionTitle
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private fun foodResId(context: android.content.Context, foodId: String): Int =
    context.resources.getIdentifier("portion_$foodId", "drawable", context.packageName)

/** سيكشن مقفول لصور «100 جرام قد إيه؟»: الزر بيفتح نافذة فيها الصور كلها. */
@Composable
fun FoodGuideCard(modifier: Modifier = Modifier) {
    var open by remember { mutableStateOf(false) }
    AfiaCard(modifier = modifier) {
        SectionTitle(
            title = "100 جرام قد إيه؟",
            subtitle = "صور تقريبية لكل صنف بكمية 100 جرام والمكيال البيتي اللي يقرب منها.",
            badge = { FreeBadge() }
        )
        Spacer(Modifier.height(10.dp))
        OutlinedButton(
            onClick = { open = true },
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp)
        ) {
            Text("شوف صور 100 جرام قد إيه؟", fontWeight = FontWeight.Bold)
        }
    }
    if (open) FoodGuideDialog(onDismiss = { open = false })
}

@Composable
private fun FoodGuideDialog(onDismiss: () -> Unit) {
    val context = LocalContext.current
    var foods by remember { mutableStateOf<List<FoodGuideItem>?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) {
        try {
            foods = withContext(Dispatchers.IO) { AfiaApi.requestFoods() }
        } catch (e: ApiException) {
            error = e.message ?: "مش قادرين نوصل للسيرفر. جرّب تاني."
        } catch (e: Exception) {
            error = "حصلت مشكلة وحنا بنجيب الصور. جرّب تاني."
        }
    }
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(Color.White)
                .padding(16.dp)
        ) {
            Text(
                text = "100 جرام قد إيه؟",
                fontWeight = FontWeight.ExtraBold,
                fontSize = 17.sp,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "الصور والمكاييل تقريبية للتسهيل، و100 جرام مش وزن دقيق 100%. لو مش عندك ميزان، استخدم المكيال البيتي اللي جنب الصورة كدليل تقريبي.",
                fontSize = 12.sp,
                lineHeight = 19.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp)
            )
            Spacer(Modifier.height(10.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 460.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                when {
                    error != null -> Text(
                        text = error ?: "",
                        fontSize = 13.sp,
                        color = MaterialTheme.colorScheme.error,
                        fontWeight = FontWeight.Bold
                    )
                    foods == null -> Text(
                        text = "بنجيب الصور…",
                        fontSize = 13.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    foods!!.isEmpty() -> Text(
                        text = "مفيش صور متاحة دلوقتي.",
                        fontSize = 13.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    else -> foods!!.forEach { food ->
                        val resId = remember(food.foodId) { foodResId(context, food.foodId) }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (resId != 0) {
                                Image(
                                    painter = painterResource(resId),
                                    contentDescription = "صورة تقريبية لـ100 جرام ${food.nameAr}",
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier
                                        .size(72.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(Color(0xFFF4EDE2))
                                        .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(12.dp))
                                )
                                Spacer(Modifier.size(10.dp))
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = food.nameAr + if (food.portionApprox) " · تقريبي" else "",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 14.sp,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                if (!food.portionAr.isNullOrBlank()) {
                                    Text(
                                        text = food.portionAr ?: "",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = MaterialTheme.colorScheme.primary
                                    )
                                }
                                Text(
                                    text = "${Fmt.int(food.kcal)} سعرة · بروتين ${Fmt.one(food.proteinG)} جم لكل 100 جم",
                                    fontSize = 11.sp,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
            TextButton(onClick = onDismiss, modifier = Modifier.align(Alignment.End)) {
                Text("إغلاق", fontWeight = FontWeight.Bold)
            }
        }
    }
}

/** سيكشن مقفول لصور التمارين وخطوات الحركة: الزر بيفتح نافذة فيها كل التمارين. */
@Composable
fun ExerciseGuideCard(workout: WorkoutWeek, modifier: Modifier = Modifier) {
    var open by remember { mutableStateOf(false) }
    val exercises = remember(workout) {
        val seen = LinkedHashMap<String, Exercise>()
        workout.days.forEach { day -> day.exercises.forEach { ex -> if (!seen.containsKey(ex.id)) seen[ex.id] = ex } }
        seen.values.toList()
    }
    AfiaCard(modifier = modifier) {
        SectionTitle(
            title = "صور التمارين خطوة بخطوة",
            subtitle = "صور توضّح كل تمرين: البداية، منتصف الحركة، والنهاية. الفيديو مش متاح حاليًا.",
            badge = { FreeBadge() }
        )
        Spacer(Modifier.height(10.dp))
        OutlinedButton(
            onClick = { open = true },
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(14.dp)
        ) {
            Text("شوف صور التمارين (${Fmt.int(exercises.size)} تمرين)", fontWeight = FontWeight.Bold)
        }
    }
    if (open) ExerciseGuideDialog(exercises = exercises, onDismiss = { open = false })
}

@Composable
private fun ExerciseGuideDialog(exercises: List<Exercise>, onDismiss: () -> Unit) {
    val context = LocalContext.current
    var detail by remember { mutableStateOf<Exercise?>(null) }
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(Color.White)
                .padding(16.dp)
        ) {
            Text(
                text = "صور التمارين وخطوات الحركة",
                fontWeight = FontWeight.ExtraBold,
                fontSize = 17.sp,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "صور توضّح الحركة، وهي تقريبية لتوصيل الفكرة. فيديو التمرين مش متاح حاليًا.",
                fontSize = 12.sp,
                lineHeight = 19.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp)
            )
            Spacer(Modifier.height(10.dp))
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 460.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                exercises.forEach { ex ->
                    val coverRes = remember(ex.image) { exerciseResId(context, ex.image ?: "workouts/${ex.id}-2.jpg") }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (coverRes != 0) {
                            Image(
                                painter = painterResource(coverRes),
                                contentDescription = "صورة توضيحية لتمرين ${ex.nameAr}",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .width(64.dp)
                                    .aspectRatio(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFFF4EDE2))
                            )
                            Spacer(Modifier.size(10.dp))
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = ex.nameAr,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Text(
                                text = ex.focusAr,
                                fontSize = 12.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            if (ex.frames.isNotEmpty()) {
                                TextButton(
                                    onClick = { detail = ex },
                                    contentPadding = androidx.compose.foundation.layout.PaddingValues(0.dp)
                                ) {
                                    Text(
                                        text = "▶ شوف الخطوات (${Fmt.int(ex.frames.size)} صور)",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp
                                    )
                                }
                            }
                        }
                    }
                }
            }
            TextButton(onClick = onDismiss, modifier = Modifier.align(Alignment.End)) {
                Text("إغلاق", fontWeight = FontWeight.Bold)
            }
        }
    }
    detail?.let { ex ->
        ExerciseFramesDialog(exercise = ex, onDismiss = { detail = null })
    }
}
