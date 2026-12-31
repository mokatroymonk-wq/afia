package com.afia.app.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.data.LocalStore
import com.afia.app.data.Plan
import com.afia.app.ui.form.PlanFormScreen
import com.afia.app.ui.meal.MealCalcScreen
import com.afia.app.ui.more.MoreScreen
import com.afia.app.ui.onboarding.OnboardingScreen
import com.afia.app.ui.result.ResultScreen
import com.afia.app.ui.update.UpdateDialogs
import com.afia.app.ui.weight.WeightScreen
import com.afia.app.updates.UpdateManager

private const val TAB_PLAN = "plan"
private const val TAB_MEAL = "meal"
private const val TAB_WEIGHT = "weight"
private const val TAB_MORE = "more"

@Composable
private fun BottomBar(current: String, onSelect: (String) -> Unit) {
    Surface(
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 3.dp,
        shadowElevation = 8.dp
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            listOf(
                TAB_PLAN to "خطتي",
                TAB_MEAL to "احسب أكلة",
                TAB_WEIGHT to "وزني",
                TAB_MORE to "المزيد"
            ).forEach { (key, label) ->
                val active = key == current
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (active) MaterialTheme.colorScheme.primaryContainer else Color.Transparent)
                        .clickable { onSelect(key) }
                        .padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = label,
                        fontWeight = if (active) FontWeight.ExtraBold else FontWeight.Medium,
                        color = if (active) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 13.sp
                    )
                }
            }
        }
    }
}

/** التطبيق كله: شاشة البداية، البيانات، النتيجة، وزني، والمزيد. */
@Composable
fun AfiaApp() {
    val context = LocalContext.current
    val store = remember { LocalStore.get(context) }

    var onboarded by remember { mutableStateOf(store.isOnboardingDone()) }
    var plan by remember { mutableStateOf(store.loadPlan()) }
    var tab by rememberSaveable { mutableStateOf(TAB_PLAN) }
    var editing by rememberSaveable { mutableStateOf(false) }

    // من غير أي طلب من المستخدم: التطبيق يتأكد من التحديثات لوحده.
    LaunchedEffect(Unit) {
        UpdateManager.checkQuietly(context)
    }

    val currentPlan = plan
    val applyPlan: (Plan) -> Unit = { newPlan ->
        store.savePlan(newPlan.rawJson)
        plan = newPlan
    }
    val cancelEdit: (() -> Unit)? = if (currentPlan != null) {
        (fun() { editing = false })
    } else {
        null
    }

    BackHandler(enabled = (editing && currentPlan != null) || (currentPlan != null && !editing && tab != TAB_PLAN)) {
        if (editing) editing = false else tab = TAB_PLAN
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .statusBarsPadding()
            .navigationBarsPadding()
    ) {
        when {
            !onboarded -> OnboardingScreen(
                onStart = {
                    store.setOnboardingDone()
                    onboarded = true
                }
            )

            currentPlan == null || editing -> PlanFormScreen(
                initial = store.loadPayload(),
                isEditing = currentPlan != null,
                onCancel = cancelEdit,
                onPlanReady = { payload, newPlan ->
                    store.savePayload(payload)
                    store.savePlan(newPlan.rawJson)
                    plan = newPlan
                    editing = false
                    tab = TAB_PLAN
                }
            )

            else -> Column(modifier = Modifier.fillMaxSize()) {
                Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                    when (tab) {
                        TAB_MEAL -> MealCalcScreen(store = store)
                        TAB_WEIGHT -> WeightScreen(store = store)
                        TAB_MORE -> MoreScreen(
                            store = store,
                            plan = currentPlan,
                            onPlanChanged = applyPlan,
                            onEdit = { editing = true }
                        )
                        else -> ResultScreen(
                            plan = currentPlan,
                            store = store,
                            onEdit = { editing = true },
                            onPlanChanged = applyPlan
                        )
                    }
                }
                BottomBar(current = tab, onSelect = { tab = it })
            }
        }

        UpdateDialogs()
    }
}
