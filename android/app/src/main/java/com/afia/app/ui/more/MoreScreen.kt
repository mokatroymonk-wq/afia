package com.afia.app.ui.more

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.BuildConfig
import com.afia.app.data.AfiaApi
import com.afia.app.data.ApiErrors
import com.afia.app.data.ApiException
import com.afia.app.data.LocalStore
import com.afia.app.data.Plan
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.HintText
import com.afia.app.ui.components.PrimaryButton
import com.afia.app.ui.components.SectionTitle
import com.afia.app.ui.components.TagBadge
import com.afia.app.ui.theme.AfiaColors
import com.afia.app.ui.update.UpdateSection
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** شاشة «المزيد»: كود التجربة، التحديثات، وعن عافية. */
@Composable
fun MoreScreen(
    store: LocalStore,
    plan: Plan,
    onPlanChanged: (Plan) -> Unit,
    onEdit: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var busy by remember { mutableStateOf(false) }
    var code by remember { mutableStateOf("") }
    var message by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }

    fun unlock() {
        if (busy) return
        val entered = code.trim()
        if (entered.isEmpty()) {
            error = "اكتب الكود الأول."
            return
        }
        busy = true
        error = null
        message = null
        scope.launch {
            try {
                val msg = withContext(Dispatchers.IO) { AfiaApi.unlock(entered) }
                store.unlockCode = entered
                val newPlan = withContext(Dispatchers.IO) { AfiaApi.requestPlan(store.loadPayload(), entered) }
                onPlanChanged(newPlan)
                code = ""
                message = msg
            } catch (e: ApiException) {
                error = e.message ?: "الكود مش صح. راجع الكود وجرب تاني."
            } catch (e: Exception) {
                error = ApiErrors.UNEXPECTED
            } finally {
                busy = false
            }
        }
    }

    fun cancelTrial() {
        if (busy) return
        busy = true
        error = null
        message = null
        scope.launch {
            try {
                store.unlockCode = ""
                val newPlan = withContext(Dispatchers.IO) { AfiaApi.requestPlan(store.loadPayload(), null) }
                onPlanChanged(newPlan)
                message = "تم إلغاء كود التجربة."
            } catch (e: Exception) {
                error = ApiErrors.NETWORK_ERROR
            } finally {
                busy = false
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 8.dp)
    ) {
        Text(
            text = "المزيد",
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.onBackground
        )
        Spacer(Modifier.height(12.dp))

        AfiaCard {
            SectionTitle(
                title = "عافية بلس",
                badge = {
                    if (plan.isPremium) {
                        TagBadge("مفعّل", background = AfiaColors.OrangeSoft, foreground = AfiaColors.OrangeDark)
                    } else {
                        TagBadge("للمشتركين", background = AfiaColors.OrangeSoft, foreground = AfiaColors.OrangeDark)
                    }
                }
            )
            if (plan.isPremium) {
                Spacer(Modifier.height(8.dp))
                Text(
                    text = "عافية بلس مفعّل — وضع التجربة",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    color = MaterialTheme.colorScheme.onSurface
                )
                HintText("كل حاجة عافية بلس متاحة لك دلوقتي: خطة ٧ أيام، المشتريات، وبرنامج ٤ أسابيع.")
                if (message != null) {
                    Text(
                        text = message ?: "",
                        color = AfiaColors.GreenDark,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(top = 6.dp)
                    )
                }
                if (error != null) {
                    Text(
                        text = error ?: "",
                        color = MaterialTheme.colorScheme.error,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(top = 6.dp)
                    )
                }
                TextButton(onClick = { cancelTrial() }, enabled = !busy) {
                    Text("إلغاء كود التجربة", fontWeight = FontWeight.Bold)
                }
            } else {
                Spacer(Modifier.height(6.dp))
                HintText("عندك كود تجربة؟ اكتبه هنا وهيفتح لك خطة الأسبوع كاملة والمشتريات وبرنامج التمرين.")
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = code,
                    onValueChange = { code = it },
                    label = { Text("كود التجربة") },
                    singleLine = true,
                    enabled = !busy,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                )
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
                Spacer(Modifier.height(10.dp))
                PrimaryButton(
                    text = if (busy) "بنفعّل…" else "فعّل الكود",
                    onClick = { unlock() },
                    enabled = !busy && code.isNotBlank()
                )
            }
        }
        Spacer(Modifier.height(12.dp))

        UpdateSection()

        Spacer(Modifier.height(12.dp))
        AfiaCard {
            SectionTitle("عن عافية")
            Spacer(Modifier.height(6.dp))
            Text(
                text = "عافية v${BuildConfig.VERSION_NAME}",
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold,
                color = MaterialTheme.colorScheme.onSurface
            )
            HintText("خطة أكل وتمرين على مقاسك. الأرقام تقديرية والنتيجة تختلف من شخص للتاني.")
            TextButton(onClick = onEdit) {
                Text("غيّر بياناتي", fontWeight = FontWeight.Bold)
            }
        }
        Spacer(Modifier.height(16.dp))
    }
}
