package com.afia.app.ui.meal

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import com.afia.app.data.AfiaApi
import com.afia.app.data.ApiErrors
import com.afia.app.data.ApiException
import com.afia.app.data.LocalStore
import com.afia.app.data.MealCalcItem
import com.afia.app.data.MealCalcParser
import com.afia.app.data.MealCalcResult
import com.afia.app.data.MealPhoto
import com.afia.app.domain.Fmt
import com.afia.app.ui.components.AfiaCard
import com.afia.app.ui.components.SectionTitle
import com.afia.app.ui.result.FreeBadge
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

/** شاشة «احسب أكلة»: كلام حر بالعامية أو صورة الأكلة، والنتيجة نفس الشكل مع تعديل الكميات. */
@Composable
fun MealCalcScreen(store: LocalStore) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var text by rememberSaveable { mutableStateOf("") }
    var result by remember { mutableStateOf<MealCalcResult?>(null) }
    var busy by remember { mutableStateOf<String?>(null) }
    var error by remember { mutableStateOf<String?>(null) }
    var showSourceDialog by remember { mutableStateOf(false) }
    var pendingCameraUri by remember { mutableStateOf<Uri?>(null) }

    fun cleanPhotoCache() {
        runCatching { File(context.cacheDir, "meal_photos").listFiles()?.forEach { it.delete() } }
    }

    fun sendPhoto(uri: Uri) {
        if (busy != null) return
        busy = "photo"
        error = null
        scope.launch {
            try {
                val dataUrl = withContext(Dispatchers.IO) { MealPhoto.uriToDataUrl(context, uri) }
                val res = withContext(Dispatchers.IO) {
                    AfiaApi.requestMealPhoto(dataUrl, store.unlockCode.ifBlank { null })
                }
                result = res
            } catch (e: ApiException) {
                error = e.message ?: "حصلت مشكلة وحنا بنحلل الصورة. جرّب صورة تانية."
            } catch (e: Exception) {
                error = "حصلت مشكلة وحنا بنحلل الصورة. جرّب صورة تانية."
            } finally {
                busy = null
                withContext(Dispatchers.IO) { cleanPhotoCache() }
            }
        }
    }

    val galleryLauncher = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) sendPhoto(uri)
    }
    val cameraLauncher = rememberLauncherForActivityResult(ActivityResultContracts.TakePicture()) { ok ->
        val uri = pendingCameraUri
        if (ok && uri != null) sendPhoto(uri) else {
            pendingCameraUri = null
            withContextClean(scope) { cleanPhotoCache() }
        }
    }

    fun openCamera() {
        showSourceDialog = false
        if (busy != null) return
        try {
            val dir = File(context.cacheDir, "meal_photos").apply { mkdirs() }
            val file = File(dir, "meal_${System.currentTimeMillis()}.jpg")
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.updates", file)
            pendingCameraUri = uri
            cameraLauncher.launch(uri)
        } catch (e: Exception) {
            error = "مش قادرين نفتح الكاميرا. جرّب تختار صورة من المعرض."
        }
    }

    fun openGallery() {
        showSourceDialog = false
        if (busy != null) return
        try {
            galleryLauncher.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
        } catch (e: Exception) {
            error = "مش قادرين نفتح معرض الصور. جرّب تاني."
        }
    }

    fun submitText() {
        if (busy != null) return
        val clean = text.trim()
        error = null
        if (clean.isEmpty()) {
            error = "اكتب المكونات الأول (مثال: 2 بيضة وكوب رز) أو صوّر الأكلة."
            return
        }
        busy = "text"
        scope.launch {
            try {
                val res = withContext(Dispatchers.IO) {
                    AfiaApi.requestMealText(clean, store.unlockCode.ifBlank { null })
                }
                result = res
            } catch (e: ApiException) {
                error = e.message ?: ApiErrors.UNEXPECTED
            } catch (e: Exception) {
                error = ApiErrors.UNEXPECTED
            } finally {
                busy = null
            }
        }
    }

    fun updateGrams(index: Int, grams: Int) {
        val current = result ?: return
        val item = current.items.getOrNull(index) ?: return
        if (grams == item.grams) return
        val newItems = current.items.toMutableList()
        newItems[index] = MealCalcParser.scaleItem(item, grams)
        result = current.copy(items = newItems, totals = MealCalcParser.sum(newItems))
    }

    fun removeItem(index: Int) {
        val current = result ?: return
        val newItems = current.items.toMutableList()
        if (index !in newItems.indices) return
        newItems.removeAt(index)
        result = current.copy(items = newItems, totals = MealCalcParser.sum(newItems))
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        AfiaCard {
            SectionTitle(
                title = "احسب أكلة",
                subtitle = "اكتب الأكل بالعامية من غير كميات، أو صوّر الأكلة وإحنا نحللها ونقدّر المكوّنات.",
                badge = { FreeBadge() }
            )
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = text,
                onValueChange = { text = it.take(600) },
                modifier = Modifier.fillMaxWidth(),
                placeholder = { Text("مثال: كلت دلوقتي شوية رز وصدر فرخه وبيضة") },
                label = { Text("مكونات الأكلة") },
                minLines = 2,
                shape = RoundedCornerShape(14.dp),
                enabled = busy == null
            )
            Spacer(Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = { submitText() },
                    enabled = busy == null,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text(if (busy == "text") "بنحسب…" else "احسب الأكلة", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                }
                OutlinedButton(
                    onClick = { showSourceDialog = true },
                    enabled = busy == null,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Text(if (busy == "photo") "بنحلل الصورة…" else "📷 صور الأكلة", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                }
            }
            Spacer(Modifier.height(8.dp))
            Text(
                text = "الكميات اللي من غير أرقام تقديرية (حصة عادية/قطعة/كوباية)، وتقدر تعدّلها بالجرام بعد الحساب. صور الأكل محتاجة نت.",
                fontSize = 12.sp,
                lineHeight = 19.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        error?.let { message ->
            AfiaCard {
                Text(
                    text = message,
                    color = MaterialTheme.colorScheme.error,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    lineHeight = 21.sp
                )
            }
        }

        result?.let { r ->
            AfiaCard {
                SectionTitle(
                    title = "نتيجة الأكلة",
                    subtitle = if (r.fromPhoto) "تقدير من الصورة" else "من الكلام اللي كتبته",
                    badge = { FreeBadge() }
                )
                if (r.fromPhoto) {
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = "📷 النتيجة دي تقدير من الصورة — الكميات تقدير بالعين، عدّلها بالجرام لو عايز أدق.",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFE7F4EC))
                            .padding(10.dp)
                    )
                }
                if (r.unknown.isNotEmpty()) {
                    Spacer(Modifier.height(10.dp))
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xFFFFF1E0))
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = "مش عارفين نحسب دي:",
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = Color(0xFF7A4408)
                        )
                        r.unknown.forEach { u ->
                            Text(text = "• ${u.messageAr}", fontSize = 12.sp, color = Color(0xFF7A4408), lineHeight = 19.sp)
                        }
                    }
                }
                Spacer(Modifier.height(10.dp))
                if (r.items.isEmpty()) {
                    Text(
                        text = "مفيش مكوّنات في الأكلة دلوقتي. جرّب تكتبها تاني.",
                        fontSize = 13.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        r.items.forEachIndexed { index, item ->
                            MealCalcItemCard(
                                item = item,
                                onGramsChange = { grams -> updateGrams(index, grams) },
                                onRemove = { removeItem(index) }
                            )
                        }
                    }
                }
                Spacer(Modifier.height(12.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color(0xFFFFF8EE))
                        .border(1.dp, Color(0xFFFFE0BD), RoundedCornerShape(16.dp))
                        .padding(12.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text("مجموع الأكلة", fontWeight = FontWeight.Bold, fontSize = 12.sp, color = Color(0xFFC4620A))
                    Text(
                        text = "${Fmt.int(r.totals.kcal)} سعرة",
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 24.sp,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = "بروتين ${Fmt.one(r.totals.proteinG)} جم · كارب ${Fmt.one(r.totals.carbsG)} جم · دهون ${Fmt.one(r.totals.fatG)} جم" +
                            if (r.totals.fiberG > 0) " · ألياف ${Fmt.one(r.totals.fiberG)} جم" else "",
                        fontSize = 12.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (r.noteAr.isNotBlank()) {
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = r.noteAr,
                        fontSize = 12.sp,
                        lineHeight = 19.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (r.disclaimerAr.isNotBlank()) {
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = r.disclaimerAr,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFFC4620A),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color(0xFFFFF1E0))
                            .padding(8.dp)
                    )
                }
            }
        }
    }

    if (showSourceDialog) {
        AlertDialog(
            onDismissRequest = { showSourceDialog = false },
            title = { Text("صورة الأكلة", fontWeight = FontWeight.ExtraBold) },
            text = { Text("اختار منين تجيب الصورة؟") },
            confirmButton = {
                TextButton(onClick = { openCamera() }) { Text("📷 الكاميرا", fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { openGallery() }) { Text("🖼️ معرض الصور", fontWeight = FontWeight.Bold) }
            }
        )
    }
}

private fun withContextClean(scope: kotlinx.coroutines.CoroutineScope, block: () -> Unit) {
    scope.launch(Dispatchers.IO) { block() }
}

@Composable
private fun MealCalcItemCard(item: MealCalcItem, onGramsChange: (Int) -> Unit, onRemove: () -> Unit) {
    val context = LocalContext.current
    var gramsText by remember(item.foodId, item.grams) { mutableStateOf(item.grams.toString()) }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xFFFFFDF9))
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, RoundedCornerShape(14.dp))
            .padding(10.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            val imageRes = remember(item.foodId) {
                context.resources.getIdentifier("portion_${item.foodId}", "drawable", context.packageName)
            }
            if (imageRes != 0) {
                androidx.compose.foundation.Image(
                    painter = androidx.compose.ui.res.painterResource(imageRes),
                    contentDescription = "صورة تقريبية لـ100 جرام ${item.nameAr}",
                    contentScale = androidx.compose.ui.layout.ContentScale.Crop,
                    modifier = Modifier
                        .size(46.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xFFF4EDE2))
                )
                Spacer(Modifier.size(8.dp))
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = item.nameAr,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 14.sp,
                    color = MaterialTheme.colorScheme.onSurface
                )
                item.quantityAr?.let {
                    Text(text = it, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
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
            TextButton(onClick = onRemove) {
                Text("شيل", color = MaterialTheme.colorScheme.error, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            }
        }
        item.cookingNoteAr?.let {
            Text(text = it, fontSize = 11.sp, color = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(top = 4.dp))
        }
        item.assumptionAr?.let {
            Text(text = it, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color(0xFFC4620A), modifier = Modifier.padding(top = 4.dp))
        }
        Spacer(Modifier.height(8.dp))
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(
                value = gramsText,
                onValueChange = { value ->
                    val digits = value.filter { it.isDigit() }.take(5)
                    gramsText = digits
                    val grams = digits.toIntOrNull()
                    if (grams != null && grams in 1..10000) onGramsChange(grams)
                },
                label = { Text("الكمية (جم)", fontSize = 11.sp) },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.weight(1f)
            )
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = "${Fmt.int(item.kcal)} سعرة",
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 13.sp,
                    color = MaterialTheme.colorScheme.primary
                )
                Text(
                    text = "ب ${Fmt.one(item.proteinG)} · ك ${Fmt.one(item.carbsG)} · د ${Fmt.one(item.fatG)}",
                    fontSize = 10.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
    }
}
