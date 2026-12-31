package com.afia.app.ui.result

import android.content.Context
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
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
import com.afia.app.data.Exercise
import com.afia.app.data.WorkoutWeek
import com.afia.app.domain.Fmt
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.SectionTitle
import com.afia.app.ui.components.TagBadge

/** يحوّل مسار الصورة (workouts/barbell_squat-2.jpg) لاسم مورد أندرويد (exercise_barbell_squat_2). */
private fun exerciseResId(context: Context, src: String?): Int {
    if (src.isNullOrBlank()) return 0
    val file = src.substringAfterLast('/').substringBeforeLast('.').replace('-', '_')
    return context.resources.getIdentifier("exercise_$file", "drawable", context.packageName)
}

/** خطة التمرين الأسبوعية: كل يوم بتمارينه، واضغط على التمرين تشوف صورته وشرحه وبديله. */
@Composable
fun WorkoutCard(
    workout: WorkoutWeek,
    openExercise: String?,
    onToggleExercise: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    var framesExercise by remember { mutableStateOf<Exercise?>(null) }

    AfiaCard(modifier = modifier) {
        SectionTitle(
            title = "خطة التمرين الأسبوعية",
            subtitle = "${workout.placeLabelAr} · ${Fmt.int(workout.daysPerWeek)} أيام في الأسبوع · مستوى ${workout.levelLabelAr}",
            badge = { FreeBadge() }
        )
        Spacer(Modifier.height(10.dp))
        workout.days.forEach { day ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                TagBadge(
                    text = day.dayOfWeekAr,
                    background = MaterialTheme.colorScheme.primary,
                    foreground = Color.White
                )
                Spacer(Modifier.width(8.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = day.titleAr,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 15.sp,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = "${day.focusAr} · حوالي ${Fmt.int(day.estimatedMinutes)} دقيقة",
                        fontSize = 12.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
            Spacer(Modifier.height(4.dp))
            day.exercises.forEach { ex ->
                val key = "${day.index}-${ex.id}"
                val open = key == openExercise
                val thumbRes = remember(ex.image) { exerciseResId(context, ex.image ?: "workouts/${ex.id}-2.jpg") }
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onToggleExercise(key) }
                        .padding(vertical = 7.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (thumbRes != 0) {
                            Image(
                                painter = painterResource(thumbRes),
                                contentDescription = "صورة توضيحية لتمرين ${ex.nameAr}",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(48.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFFF4EDE2))
                            )
                            Spacer(Modifier.width(10.dp))
                        }
                        Text(
                            text = ex.nameAr,
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 14.sp,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            text = "${ex.sets} × ${ex.reps}",
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    if (open) {
                        Spacer(Modifier.height(6.dp))
                        val coverRes = remember(ex.image) { exerciseResId(context, ex.image) }
                        if (coverRes != 0) {
                            Image(
                                painter = painterResource(coverRes),
                                contentDescription = "شكل الجسم في تمرين ${ex.nameAr}",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .width(150.dp)
                                    .aspectRatio(1f)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(Color(0xFFF4EDE2))
                                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(14.dp))
                            )
                            Spacer(Modifier.height(4.dp))
                        }
                        if (ex.frames.isNotEmpty()) {
                            TextButton(onClick = { framesExercise = ex }) {
                                Text(
                                    text = "▶ شوف الحركة خطوة بخطوة (${Fmt.int(ex.frames.size)} صور)",
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp
                                )
                            }
                        }
                        Text(
                            text = "فيديو قصير للتمرين مش متاح دلوقتي. الصور توضّح الحركة: البداية، ومنتصف الحركة، والنهاية.",
                            fontSize = 11.sp,
                            lineHeight = 18.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = "العضلة: ${ex.focusAr} · الراحة: ${Fmt.int(ex.restSec)} ثانية بين المجاميع",
                            fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(top = 4.dp)
                        )
                        Text(
                            text = "إزاي تعمله: ${ex.howToAr}",
                            fontSize = 13.sp,
                            lineHeight = 21.sp,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(top = 3.dp)
                        )
                        Text(
                            text = "لو الجهاز مش متاح: ${ex.altAr}",
                            fontSize = 13.sp,
                            lineHeight = 21.sp,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.padding(top = 3.dp)
                        )
                    }
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.7f))
            }
            Spacer(Modifier.height(12.dp))
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(Color(0xFFFFF8EE))
                .padding(12.dp)
        ) {
            Text(
                text = "قبل وبعد التمرين",
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "التسخين: ${workout.warmupAr}",
                fontSize = 12.sp,
                lineHeight = 20.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp)
            )
            Text(
                text = "التهدية: ${workout.cooldownAr}",
                fontSize = 12.sp,
                lineHeight = 20.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 2.dp)
            )
            workout.guidelinesAr.forEach { line ->
                Text(
                    text = "• $line",
                    fontSize = 12.sp,
                    lineHeight = 20.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(top = 2.dp)
                )
            }
        }
    }

    framesExercise?.let { ex ->
        ExerciseFramesDialog(exercise = ex, onDismiss = { framesExercise = null })
    }
}

/** نافذة صور خطوات الحركة: البداية، النص (لو موجود)، والنهاية. */
@Composable
private fun ExerciseFramesDialog(exercise: Exercise, onDismiss: () -> Unit) {
    val context = LocalContext.current
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(22.dp))
                .background(Color.White)
                .padding(16.dp)
        ) {
            Text(
                text = exercise.nameAr,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 17.sp,
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = "فيديو التمرين مش متاح حاليًا. دي صور توضّح الحركة خطوة بخطوة، وهي تقريبية لتوصيل الفكرة.",
                fontSize = 12.sp,
                lineHeight = 19.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 4.dp)
            )
            Spacer(Modifier.height(10.dp))
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                exercise.frames.forEach { frame ->
                    val resId = exerciseResId(context, frame.src)
                    Column(modifier = Modifier.weight(1f)) {
                        if (resId != 0) {
                            Image(
                                painter = painterResource(resId),
                                contentDescription = "${exercise.nameAr} — ${frame.labelAr}",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(1f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(Color(0xFFF4EDE2))
                            )
                        }
                        Text(
                            text = frame.labelAr,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            textAlign = TextAlign.Center,
                            color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 4.dp)
                        )
                    }
                }
            }
            TextButton(onClick = onDismiss, modifier = Modifier.align(Alignment.End)) {
                Text("إغلاق", fontWeight = FontWeight.Bold)
            }
        }
    }
}
