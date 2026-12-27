package com.afia.app.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/** ألوان عافية: أخضر وبرتقالي على خلفية كريمي، زي الموقع. */
object AfiaColors {
    val Green = Color(0xFF1F8A5B)
    val GreenDark = Color(0xFF136745)
    val GreenSoft = Color(0xFFE7F4EC)
    val Orange = Color(0xFFF28C28)
    val OrangeDark = Color(0xFFC4620A)
    val OrangeSoft = Color(0xFFFFF1E0)
    val Cream = Color(0xFFFBF6EE)
    val WarmCard = Color(0xFFFFF7EC)
    val WarmBorder = Color(0xFFFFE0BD)
    val Surface = Color(0xFFFFFFFF)
    val Ink = Color(0xFF1C2A24)
    val Muted = Color(0xFF6B7A72)
    val Line = Color(0xFFECE3D6)
    val Danger = Color(0xFFC0392B)
    val DangerSoft = Color(0xFFFDEAEA)
}

private val AfiaColorScheme = lightColorScheme(
    primary = AfiaColors.Green,
    onPrimary = Color.White,
    primaryContainer = AfiaColors.GreenSoft,
    onPrimaryContainer = AfiaColors.GreenDark,
    secondary = AfiaColors.Orange,
    onSecondary = Color.White,
    secondaryContainer = AfiaColors.OrangeSoft,
    onSecondaryContainer = AfiaColors.OrangeDark,
    tertiary = Color(0xFFE0A83A),
    onTertiary = Color.White,
    background = AfiaColors.Cream,
    onBackground = AfiaColors.Ink,
    surface = AfiaColors.Surface,
    onSurface = AfiaColors.Ink,
    surfaceVariant = Color(0xFFF4EDE2),
    onSurfaceVariant = AfiaColors.Muted,
    outline = Color(0xFFD9CDBD),
    outlineVariant = AfiaColors.Line,
    error = AfiaColors.Danger,
    onError = Color.White,
    errorContainer = AfiaColors.DangerSoft,
    onErrorContainer = Color(0xFF8F2418)
)

private val AfiaTypography = Typography(
    headlineMedium = TextStyle(fontWeight = FontWeight.ExtraBold, fontSize = 26.sp, lineHeight = 38.sp),
    titleLarge = TextStyle(fontWeight = FontWeight.ExtraBold, fontSize = 21.sp, lineHeight = 32.sp),
    titleMedium = TextStyle(fontWeight = FontWeight.Bold, fontSize = 17.sp, lineHeight = 27.sp),
    bodyLarge = TextStyle(fontSize = 17.sp, lineHeight = 29.sp),
    bodyMedium = TextStyle(fontSize = 15.sp, lineHeight = 25.sp),
    bodySmall = TextStyle(fontSize = 13.sp, lineHeight = 21.sp),
    labelLarge = TextStyle(fontWeight = FontWeight.Bold, fontSize = 16.sp, lineHeight = 24.sp),
    labelMedium = TextStyle(fontWeight = FontWeight.Bold, fontSize = 13.sp, lineHeight = 20.sp)
)

private val AfiaShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(24.dp)
)

@Composable
fun AfiaTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = AfiaColorScheme,
        typography = AfiaTypography,
        shapes = AfiaShapes
    ) {
        // التطبيق كله من اليمين للشمال.
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
            content()
        }
    }
}
