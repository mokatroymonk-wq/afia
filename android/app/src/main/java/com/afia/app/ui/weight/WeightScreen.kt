package com.afia.app.ui.weight

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.data.LocalStore
import com.afia.app.domain.Fmt
import com.afia.app.domain.PlanFormValidator
import com.afia.app.domain.WeightEntry
import com.afia.app.domain.WeightLog
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.HintText
import com.afia.app.ui.components.SectionTitle
import com.afia.app.ui.components.TagBadge
import com.afia.app.ui.theme.AfiaColors

/** رسم بسيط لتغير الوزن. */
@Composable
private fun WeightChart(entries: List<WeightEntry>) {
    val points = remember(entries) { WeightLog.chartPoints(entries) }
    val lineColor = MaterialTheme.colorScheme.primary
    val gridColor = MaterialTheme.colorScheme.outline.copy(alpha = 0.35f)
    Canvas(modifier = Modifier.fillMaxWidth().height(170.dp).padding(vertical = 8.dp)) {
        for (i in 0..2) {
            val y = size.height * i / 2f
            drawLine(color = gridColor, start = Offset(0f, y), end = Offset(size.width, y), strokeWidth = 2f)
        }
        if (points.isEmpty()) return@Canvas
        if (points.size == 1) {
            drawCircle(
                color = lineColor,
                radius = 10f,
                center = Offset(size.width * points[0].x, size.height * (1f - points[0].y))
            )
            return@Canvas
        }
        val path = Path()
        points.forEachIndexed { index, point ->
            val x = size.width * point.x
            val y = size.height * (1f - point.y)
            if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(
            path = path,
            color = lineColor,
            style = Stroke(width = 6f, cap = StrokeCap.Round, join = StrokeJoin.Round)
        )
        points.forEach { point ->
            drawCircle(
                color = lineColor,
                radius = 8f,
                center = Offset(size.width * point.x, size.height * (1f - point.y))
            )
        }
    }
}

/** شاشة وزنك: تسجيل الوزن، اتجاه التغير، والرسم. كله محفوظ على الجهاز. */
@Composable
fun WeightScreen(store: LocalStore) {
    var entries by remember { mutableStateOf(store.loadWeights()) }
    var input by remember { mutableStateOf(entries.lastOrNull()?.kg?.let { Fmt.one(it) } ?: "") }
    var message by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun save() {
        val kg = PlanFormValidator.parseNumber(input)
        if (kg == null || !WeightLog.isValidWeight(kg)) {
            error = "اكتب وزن بين 35 و250 كجم."
            message = null
            return
        }
        val updated = WeightLog.addEntry(entries, WeightLog.today(), kg)
        entries = updated
        store.saveWeights(updated)
        input = Fmt.one(kg)
        error = null
        message = "تم تسجيل وزنك."
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 8.dp)
    ) {
        Text(
            text = "وزني",
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.onBackground
        )
        HintText("سجّل وزنك مرة أو مرتين في الأسبوع، في نفس الوقت وبنفس الملابس. بص على اتجاه الوزن على شهر، مش على يوم واحد.")
        Spacer(Modifier.height(14.dp))

        AfiaCard {
            SectionTitle("سجّل وزنك النهارده", badge = { TagBadge("مجاني") })
            Spacer(Modifier.height(10.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedTextField(
                    value = input,
                    onValueChange = { raw ->
                        input = raw.filter { it.isDigit() || it == '.' || it == ',' }
                    },
                    label = { Text("الوزن (كجم)") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f)
                )
                Button(
                    onClick = { save() },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.height(56.dp)
                ) {
                    Text("سجّل", fontWeight = FontWeight.ExtraBold)
                }
            }
            if (error != null) {
                Text(
                    text = error ?: "",
                    color = MaterialTheme.colorScheme.error,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(top = 8.dp)
                )
            }
            if (message != null) {
                Text(
                    text = message ?: "",
                    color = AfiaColors.GreenDark,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.padding(top = 8.dp)
                )
            }
        }
        Spacer(Modifier.height(12.dp))

        AfiaCard {
            SectionTitle("تغيّر وزنك")
            Spacer(Modifier.height(8.dp))
            Text(
                text = WeightLog.trendText(entries),
                fontSize = 14.sp,
                lineHeight = 23.sp,
                fontWeight = FontWeight.Bold,
                color = AfiaColors.GreenDark,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 4.dp)
            )
            if (entries.isNotEmpty()) {
                WeightChart(entries)
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    WeightLog.recent(entries).forEach { entry ->
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = WeightLog.prettyDate(entry.date),
                                fontSize = 14.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = "${Fmt.one(entry.kg)} كجم",
                                fontSize = 14.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = AfiaColors.GreenDark
                            )
                        }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
            HintText("التسجيلات دي محفوظة على الجهاز ده بس.")
        }
        Spacer(Modifier.height(16.dp))
    }
}
