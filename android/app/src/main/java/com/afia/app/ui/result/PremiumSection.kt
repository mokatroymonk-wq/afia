package com.afia.app.ui.result

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.data.Plan
import com.afia.app.data.PremiumInfo
import com.afia.app.domain.Fmt
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.PrimaryButton
import com.afia.app.ui.components.TagBadge
import com.afia.app.ui.theme.AfiaColors

/** عافية بلس: معاينة مقفولة للمجاني، ومحتوى كامل لو الكود مفعّل. */
@Composable
fun PremiumSection(
    plan: Plan,
    busy: Boolean,
    onSubscribe: () -> Unit,
    onEnterCode: () -> Unit,
    onCancelTrial: () -> Unit,
    modifier: Modifier = Modifier
) {
    if (plan.premium.locked) {
        LockedPremiumCard(plan.premium, onSubscribe, onEnterCode, modifier)
    } else {
        UnlockedPremiumCard(plan, busy, onCancelTrial, modifier)
    }
}

@Composable
private fun SkeletonLines() {
    val fractions = listOf(0.94f, 0.72f, 0.86f, 0.58f)
    Column(modifier = Modifier.fillMaxWidth().padding(top = 8.dp)) {
        fractions.forEach { fraction ->
            Box(
                modifier = Modifier
                    .padding(top = 4.dp)
                    .fillMaxWidth(fraction)
                    .height(8.dp)
                    .clip(RoundedCornerShape(50))
                    .background(Color(0xFFF4E3CE))
            )
        }
    }
}

@Composable
private fun LockedPremiumCard(
    premium: PremiumInfo,
    onSubscribe: () -> Unit,
    onEnterCode: () -> Unit,
    modifier: Modifier = Modifier
) {
    val items = listOf(
        "خطة أكل ٧ أيام كاملة" to "كل يوم بوجباته، وبديل لكل وجبة، وكميات بالجرام.",
        "قائمة مشتريات الأسبوع" to "كل اللي هتحتاجه مجمّع ومقسّم: بروتين، ألبان، نشويات، خضار وفاكهة.",
        "برنامج تمرين 4 أسابيع" to "تقدم تدريجي واضح، وإزاي تزوّد الوزن أو التكرارات كل أسبوع.",
        "تعديل سعرات أسبوعي" to "تسجّل وزنك، وإحنا نظبط السعرات على وزنك الجديد. مع وضع رمضان والصيام."
    )
    AfiaCard(background = AfiaColors.WarmCard, borderColor = AfiaColors.WarmBorder, modifier = modifier) {
        TagBadge("عافية بلس", background = Color.White, foreground = AfiaColors.OrangeDark)
        Spacer(Modifier.height(8.dp))
        Text(
            text = "كمّل خطتك لكل الأسبوع",
            style = MaterialTheme.typography.titleLarge,
            color = MaterialTheme.colorScheme.onSurface
        )
        val teaser = premium.preview?.teaserAr.orEmpty()
        if (teaser.isNotBlank()) {
            Text(
                text = teaser,
                fontSize = 13.sp,
                lineHeight = 21.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 2.dp)
            )
        }
        val preview = premium.preview
        if (preview != null && (preview.mealPlanDays.isNotEmpty() || preview.shoppingListItems > 0)) {
            Text(
                text = "المعاينة: ${Fmt.int(preview.mealPlanDays.size)} أيام أكل · ${Fmt.int(preview.shoppingListItems)} صنف مشتريات · ${Fmt.int(preview.workoutDays)} أيام تمرين",
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = AfiaColors.OrangeDark,
                modifier = Modifier.padding(top = 6.dp)
            )
        }
        Spacer(Modifier.height(4.dp))
        items.forEach { (title, description) ->
            Column(
                modifier = Modifier
                    .padding(top = 10.dp)
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color.White)
                    .border(1.dp, Color(0xFFF1E2CF), RoundedCornerShape(16.dp))
                    .padding(12.dp)
            ) {
                TagBadge("للمشتركين", background = AfiaColors.OrangeSoft, foreground = AfiaColors.OrangeDark)
                Text(
                    text = title,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 15.sp,
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.padding(top = 6.dp)
                )
                Text(
                    text = description,
                    fontSize = 12.sp,
                    lineHeight = 19.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                SkeletonLines()
            }
        }
        Spacer(Modifier.height(14.dp))
        PrimaryButton(text = "اشترك في عافية بلس", onClick = onSubscribe, accent = true)
        Spacer(Modifier.height(4.dp))
        TextButton(onClick = onEnterCode, modifier = Modifier.fillMaxWidth()) {
            Text("عندك كود تجربة؟", fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun InnerBlock(
    title: String? = null,
    subtitle: String? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    Column(
        modifier = Modifier
            .padding(top = 12.dp)
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(Color.White)
            .border(1.dp, Color(0xFFF1E2CF), RoundedCornerShape(18.dp))
            .padding(14.dp)
    ) {
        if (!title.isNullOrBlank()) {
            Text(
                text = title,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 16.sp,
                color = MaterialTheme.colorScheme.onSurface
            )
        }
        if (!subtitle.isNullOrBlank()) {
            Text(
                text = subtitle,
                fontSize = 12.sp,
                lineHeight = 19.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(top = 2.dp, bottom = 4.dp)
            )
        }
        content()
    }
}

@Composable
private fun RuleBox(label: String, text: String) {
    Column(
        modifier = Modifier
            .padding(top = 8.dp)
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(Color(0xFFFFF8EE))
            .padding(10.dp)
    ) {
        Text(
            text = label,
            fontWeight = FontWeight.Bold,
            fontSize = 13.sp,
            color = MaterialTheme.colorScheme.onSurface
        )
        Text(
            text = text,
            fontSize = 12.sp,
            lineHeight = 20.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.padding(top = 2.dp)
        )
    }
}

@Composable
private fun Bullet(text: String) {
    Text(
        text = "• $text",
        fontSize = 12.sp,
        lineHeight = 20.sp,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(top = 3.dp)
    )
}

@Composable
private fun UnlockedPremiumCard(
    plan: Plan,
    busy: Boolean,
    onCancelTrial: () -> Unit,
    modifier: Modifier = Modifier
) {
    val premium = plan.premium
    var premiumDay by remember { mutableStateOf(0) }
    var openMeal by remember { mutableStateOf<String?>(null) }
    val checked = remember { mutableStateMapOf<String, Boolean>() }

    AfiaCard(background = AfiaColors.WarmCard, borderColor = AfiaColors.WarmBorder, modifier = modifier) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            TagBadge("عافية بلس", background = Color.White, foreground = AfiaColors.OrangeDark)
            Spacer(Modifier.weight(1f))
            TextButton(onClick = onCancelTrial, enabled = !busy) {
                Text("إلغاء كود التجربة", fontSize = 13.sp)
            }
        }
        Text(
            text = "عافية بلس مفعّل — وضع التجربة",
            style = MaterialTheme.typography.titleLarge,
            color = MaterialTheme.colorScheme.onSurface
        )
        Text(
            text = "كل حاجة تحت دي متاحة لك دلوقتي: خطة الأسبوع كاملة، المشتريات، وبرنامج التمرين المتقدم.",
            fontSize = 13.sp,
            lineHeight = 21.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        // خطة الأكل 7 أيام
        if (premium.mealPlanDays.isNotEmpty()) {
            InnerBlock(
                title = premium.mealPlanTitleAr.ifBlank { "خطة الأكل لـ 7 أيام" },
                subtitle = "الكميات بالجرام بعد الطهي. كل وجبة ليها بديل بنفس السعرات تقدر تبدل بيه."
            ) {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    contentPadding = PaddingValues(vertical = 4.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    itemsIndexed(premium.mealPlanDays) { index, day ->
                        val active = index == premiumDay
                        val shape = RoundedCornerShape(50)
                        Box(
                            modifier = Modifier
                                .clip(shape)
                                .background(if (active) MaterialTheme.colorScheme.primary else Color.White)
                                .border(1.dp, if (active) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant, shape)
                                .clickable {
                                    premiumDay = index
                                    openMeal = null
                                }
                                .padding(horizontal = 14.dp, vertical = 7.dp)
                        ) {
                            Text(
                                text = day.labelAr,
                                color = if (active) Color.White else MaterialTheme.colorScheme.onSurfaceVariant,
                                fontWeight = if (active) FontWeight.ExtraBold else FontWeight.Medium,
                                fontSize = 13.sp
                            )
                        }
                    }
                }
                val day = premium.mealPlanDays.getOrNull(premiumDay.coerceIn(0, premium.mealPlanDays.lastIndex))
                if (day != null) {
                    Text(
                        text = "إجمالي ${Fmt.int(day.totals.kcal)} سعرة · بروتين ${Fmt.one(day.totals.proteinG)} جم · كارب ${Fmt.one(day.totals.carbsG)} جم · دهون ${Fmt.one(day.totals.fatG)} جم",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = AfiaColors.GreenDark,
                        modifier = Modifier.padding(top = 6.dp, bottom = 8.dp)
                    )
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        day.meals.forEach { meal ->
                            val key = "d${day.day}-${meal.nameAr}"
                            MealItem(
                                meal = meal,
                                expanded = openMeal == key,
                                onToggle = { openMeal = if (openMeal == key) null else key }
                            )
                        }
                    }
                }
            }
        }

        // قائمة المشتريات
        premium.shoppingList?.let { list ->
            InnerBlock(title = "قائمة مشتريات الأسبوع", subtitle = list.noteAr) {
                list.estimatedTotalDisplayAr?.let { total ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(bottom = 4.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(AfiaColors.GreenSoft)
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "تكلفة الأسبوع التقديرية",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = AfiaColors.GreenDark,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            text = total,
                            fontSize = 14.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = AfiaColors.GreenDark
                        )
                    }
                }
                list.pricesUpdatedDisplayAr?.let { updated ->
                    Text(
                        text = updated,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = AfiaColors.GreenDark,
                        modifier = Modifier.padding(bottom = 4.dp)
                    )
                }
                list.groups.forEach { group ->
                    Text(
                        text = group.nameAr,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 14.sp,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.padding(top = 8.dp, bottom = 2.dp)
                    )
                    group.items.forEach { item ->
                        val key = "${group.nameAr}|${item.nameAr}"
                        val isChecked = checked[key] == true
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .clickable { checked[key] = !isChecked }
                                .padding(vertical = 1.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Checkbox(checked = isChecked, onCheckedChange = { checked[key] = it })
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = item.nameAr,
                                    fontSize = 14.sp,
                                    color = if (isChecked) MaterialTheme.colorScheme.onSurfaceVariant else MaterialTheme.colorScheme.onSurface
                                )
                                item.approxAr?.let {
                                    Text(
                                        text = it,
                                        fontSize = 11.sp,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                item.priceSourceAr?.let {
                                    Text(
                                        text = "مصدر السعر: $it",
                                        fontSize = 10.sp,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                            Text(
                                text = item.displayAr,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 13.sp,
                                color = MaterialTheme.colorScheme.primary
                            )
                            item.priceDisplayAr?.let { price ->
                                Text(
                                    text = price,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 11.sp,
                                    color = AfiaColors.OrangeDark,
                                    modifier = Modifier.padding(start = 8.dp)
                                )
                            }
                        }
                    }
                }
                list.priceNoteAr?.let { note ->
                    Text(
                        text = note,
                        fontSize = 11.sp,
                        lineHeight = 18.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.padding(top = 10.dp)
                    )
                }
                if (list.pricesStale) {
                    list.pricesStaleNoteAr?.let { stale ->
                        Text(
                            text = stale,
                            fontSize = 11.sp,
                            lineHeight = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = AfiaColors.OrangeDark,
                            modifier = Modifier.padding(top = 4.dp)
                        )
                    }
                }
            }
        }

        // برنامج 4 أسابيع
        premium.workoutProgram?.let { program ->
            InnerBlock(title = program.titleAr, subtitle = program.noteAr) {
                program.weeks.forEach { week ->
                    Column(
                        modifier = Modifier
                            .padding(top = 8.dp)
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xFFFFFDF9))
                            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(14.dp))
                            .padding(10.dp)
                    ) {
                        Text(
                            text = "الأسبوع ${Fmt.int(week.week)} · ${week.titleAr}",
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 14.sp,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = week.summaryAr,
                            fontSize = 13.sp,
                            lineHeight = 21.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(top = 2.dp)
                        )
                        week.stepsAr.forEach { Bullet(it) }
                    }
                }
                RuleBox("قاعدة التقدم", program.progressionRuleAr)
                RuleBox("أسبوع الراحة", program.deloadAr)
                if (program.tipsAr.isNotEmpty()) {
                    RuleBox("نصايح", program.tipsAr.joinToString(" · "))
                }
            }
        }

        // تعديل السعرات الأسبوعي
        premium.weeklyAdjustment?.let { adj ->
            InnerBlock(title = adj.titleAr, subtitle = adj.ruleAr) {
                adj.stepsAr.forEach { Bullet(it) }
                RuleBox(
                    "على وزنك الحالي (${Fmt.one(adj.newWeightKg)} كجم)",
                    "هدفك ${Fmt.int(adj.newTargetCalories)} سعرة · بروتين ${Fmt.one(adj.newProteinG)} جم · كارب ${Fmt.one(adj.newCarbsG)} جم · دهون ${Fmt.one(adj.newFatG)} جم"
                )
            }
        }

        // وضع رمضان والصيام
        premium.ramadanMode?.let { mode ->
            InnerBlock(title = if (mode.active) "${mode.titleAr} (مفعّل)" else mode.titleAr) {
                mode.tipsAr.forEach { Bullet(it) }
            }
        }

        // اللي لسه جاي
        if (premium.unreleasedFeatures.isNotEmpty()) {
            InnerBlock(title = "هييجي قريبًا في عافية بلس") {
                premium.unreleasedFeatures.forEach { title ->
                    Row(modifier = Modifier.padding(top = 6.dp)) {
                        Text(
                            text = title,
                            fontSize = 13.sp,
                            lineHeight = 21.sp,
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.weight(1f)
                        )
                        Spacer(Modifier.width(8.dp))
                        TagBadge("قريبًا", background = AfiaColors.OrangeSoft, foreground = AfiaColors.OrangeDark)
                    }
                }
            }
        }
    }
}
