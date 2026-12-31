package com.afia.app.ui.result

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.data.FoodItem
import com.afia.app.data.Meal
import com.afia.app.data.MealDay
import com.afia.app.domain.Fmt
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.SectionTitle
import com.afia.app.ui.components.TagBadge
import com.afia.app.ui.theme.AfiaColors

/** سطر مكوّن واحد: الاسم، الكمية بالجرام، والسعرات. */
@Composable
fun FoodItemRow(item: FoodItem) {
    val context = LocalContext.current
    val imageRes = remember(item.foodId) {
        context.resources.getIdentifier("portion_${item.foodId}", "drawable", context.packageName)
    }
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 3.dp),
        verticalAlignment = Alignment.Top
    ) {
        if (imageRes != 0) {
            Image(
                painter = painterResource(imageRes),
                contentDescription = "صورة تقريبية لـ100 جرام ${item.nameAr}",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color(0xFFF4EDE2))
            )
            Spacer(Modifier.width(8.dp))
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = item.nameAr,
                fontSize = 14.sp,
                color = MaterialTheme.colorScheme.onSurface
            )
            item.approxAr?.let {
                Text(
                    text = it,
                    fontSize = 11.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            item.portionAr?.let { portion ->
                Text(
                    text = portion + if (item.portionApprox) " · تقريبي" else "",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.primary
                )
            }
        }
        Text(
            text = "${Fmt.int(item.grams)} جم",
            fontWeight = FontWeight.ExtraBold,
            fontSize = 13.sp,
            color = MaterialTheme.colorScheme.primary,
            modifier = Modifier.padding(horizontal = 6.dp)
        )
        Text(
            text = "${Fmt.int(item.kcal)} سعرة",
            fontSize = 11.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

/** وجبة واحدة: اضغط عليها تتفتح المكونات والبديل. */
@Composable
fun MealItem(
    meal: Meal,
    expanded: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val shape = RoundedCornerShape(16.dp)
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(Color(0xFFFFFDF9))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, shape)
            .clickable(onClick = onToggle)
            .padding(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = meal.nameAr,
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 13.sp
                )
                if (meal.hintAr.isNotBlank()) {
                    Text(
                        text = meal.hintAr,
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Text(
                    text = meal.titleAr,
                    fontWeight = FontWeight.Bold,
                    fontSize = 15.sp,
                    color = MaterialTheme.colorScheme.onSurface
                )
                Text(
                    text = "${Fmt.int(meal.kcal)} سعرة · بروتين ${Fmt.one(meal.proteinG)} جم",
                    fontSize = 12.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Text(
                text = if (expanded) "▴" else "▾",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                fontSize = 16.sp
            )
        }
        if (expanded) {
            Spacer(Modifier.height(8.dp))
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Spacer(Modifier.height(8.dp))
            meal.items.forEach { FoodItemRow(it) }
            Spacer(Modifier.height(4.dp))
            Text(
                text = "سعرات الوجبة: ${Fmt.int(meal.kcal)} من حوالي ${Fmt.int(meal.targetKcal)} · بروتين ${Fmt.one(meal.proteinG)} · كارب ${Fmt.one(meal.carbsG)} · دهون ${Fmt.one(meal.fatG)}",
                fontSize = 11.sp,
                lineHeight = 18.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            meal.alternative?.let { alt ->
                Spacer(Modifier.height(8.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.primaryContainer)
                        .padding(10.dp)
                ) {
                    Text(
                        text = "بديل الوجبة: ${alt.titleAr}",
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                    Spacer(Modifier.height(4.dp))
                    alt.items.forEach { FoodItemRow(it) }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "البديل محسوب على نفس سعرات الوجبة تقريبًا (${Fmt.int(alt.kcal)} سعرة)، فتقدر تبدل براحتك.",
                        fontSize = 11.sp,
                        lineHeight = 18.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }
    }
}

/** كارت يوم كامل: الوجبات اللي فيه. */
@Composable
fun DayMealsCard(
    day: MealDay,
    title: String,
    subtitle: String,
    notes: List<String>,
    badge: (@Composable () -> Unit)? = null,
    openMeal: String?,
    onToggleMeal: (String) -> Unit,
    footerText: String? = null,
    modifier: Modifier = Modifier
) {
    AfiaCard(modifier = modifier) {
        SectionTitle(title = title, subtitle = subtitle, badge = badge)
        if (notes.isNotEmpty()) {
            Spacer(Modifier.height(6.dp))
            notes.forEach { note ->
                Text(
                    text = "• $note",
                    fontSize = 12.sp,
                    lineHeight = 19.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(vertical = 1.dp)
                )
            }
        }
        Spacer(Modifier.height(10.dp))
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            day.meals.forEach { meal ->
                MealItem(
                    meal = meal,
                    expanded = openMeal == meal.nameAr,
                    onToggle = { onToggleMeal(meal.nameAr) }
                )
            }
        }
        if (!footerText.isNullOrBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(
                text = footerText,
                fontSize = 12.sp,
                lineHeight = 19.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

/** علامة «مجاني» الصغيرة. */
@Composable
fun FreeBadge() {
    TagBadge(text = "مجاني", background = AfiaColors.GreenSoft, foreground = AfiaColors.GreenDark)
}
