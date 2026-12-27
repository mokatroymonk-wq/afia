package com.afia.app.ui.result

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.data.WorkoutWeek
import com.afia.app.domain.Fmt
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.SectionTitle
import com.afia.app.ui.components.TagBadge

/** خطة التمرين الأسبوعية: كل يوم بتمارينه، واضغط على التمرين تشوف شرحه وبديله. */
@Composable
fun WorkoutCard(
    workout: WorkoutWeek,
    openExercise: String?,
    onToggleExercise: (String) -> Unit,
    modifier: Modifier = Modifier
) {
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
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onToggleExercise(key) }
                        .padding(vertical = 7.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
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
                        Spacer(Modifier.height(4.dp))
                        Text(
                            text = "العضلة: ${ex.focusAr} · الراحة: ${Fmt.int(ex.restSec)} ثانية بين المجاميع",
                            fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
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
}
