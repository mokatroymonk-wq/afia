package com.afia.app.ui.onboarding

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.afia.app.ui.components.HintText
import com.afia.app.ui.components.PrimaryButton
import com.afia.app.ui.theme.AfiaColors

/** أول شاشة بتظهر مرة واحدة: التطبيق بيعمل إيه، وزر «يلا نبدأ». */
@Composable
fun OnboardingScreen(onStart: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 24.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Box(
            modifier = Modifier
                .size(96.dp)
                .clip(RoundedCornerShape(30.dp))
                .background(Brush.linearGradient(listOf(AfiaColors.Green, Color(0xFF37A86F)))),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = "عافية",
                color = Color.White,
                fontSize = 26.sp,
                fontWeight = FontWeight.Black
            )
        }
        Spacer(Modifier.height(26.dp))
        Text(
            text = "أهلاً بيك في عافية",
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.onBackground,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(12.dp))
        Text(
            text = "بنحسب احتياجك اليومي، ونعملك خطة أكل مصري متوفر في بيتك بالجرام، وخطة تمرين مقاومة في البيت أو الجيم على مقاسك.",
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(8.dp))
        Text(
            text = "أول يوم أكل وخطة التمرين الأسبوعية مجانًا. وتقدر تسجّل وزنك وتتابع تغيّره.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(30.dp))
        PrimaryButton(
            text = "يلا نبدأ",
            onClick = onStart,
            modifier = Modifier.fillMaxWidth()
        )
        Spacer(Modifier.height(18.dp))
        HintText(
            text = "الخطة عامة ومش بديل عن استشارة دكتور.",
            modifier = Modifier.fillMaxWidth()
        )
    }
}
