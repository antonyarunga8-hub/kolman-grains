package com.kolmangrains.app

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/* The website's tokens. OrangeInk is the shade that is readable as text on white. */
val Green = Color(0xFF1A5C2B); val GreenDeep = Color(0xFF134520); val Tint = Color(0xFFE6EEE7); val Orange = Color(0xFFE87722); val OrangeInk = Color(0xFFA84B08)
val Ink = Color(0xFF0D1B0F); val InkSoft = Color(0xFF3C483E); val Line = Color(0xFFDCE1DC); val Paper = Color(0xFFF5F5F5); val Bad = Color(0xFFB3261E)

private val Inter = FontFamily(Font(R.font.inter_regular, FontWeight.Normal), Font(R.font.inter_semibold, FontWeight.SemiBold), Font(R.font.inter_extrabold, FontWeight.ExtraBold))
private fun style(size: Int, line: Int, weight: FontWeight = FontWeight.Normal, spacing: Double = 0.0) = TextStyle(fontFamily = Inter, fontSize = size.sp, lineHeight = line.sp, fontWeight = weight, letterSpacing = spacing.sp)
private val type = Typography(
    headlineLarge = style(30, 34, FontWeight.ExtraBold, -0.6), headlineMedium = style(24, 29, FontWeight.ExtraBold, -0.4), headlineSmall = style(20, 25, FontWeight.ExtraBold, -0.2),
    titleLarge = style(18, 24, FontWeight.SemiBold), titleMedium = style(16, 22, FontWeight.SemiBold), titleSmall = style(14, 20, FontWeight.SemiBold),
    bodyLarge = style(16, 25), bodyMedium = style(15, 22), bodySmall = style(13, 18), labelLarge = style(15, 20, FontWeight.SemiBold), labelMedium = style(12, 16, FontWeight.SemiBold), labelSmall = style(12, 16),
)
@Composable fun KolmanTheme(content: @Composable () -> Unit) = MaterialTheme(
    colorScheme = lightColorScheme(primary = Green, onPrimary = Color.White, primaryContainer = Tint, onPrimaryContainer = GreenDeep, secondary = Orange, onSecondary = Ink, secondaryContainer = Tint, onSecondaryContainer = GreenDeep, background = Color.White, onBackground = Ink, surface = Color.White, onSurface = Ink, surfaceVariant = Paper, onSurfaceVariant = InkSoft, surfaceContainer = Color.White, surfaceContainerHigh = Color.White, surfaceContainerHighest = Paper, outline = Color(0xFF6C776E), outlineVariant = Line, error = Bad),
    typography = type, shapes = Shapes(extraSmall = RoundedCornerShape(4.dp), small = RoundedCornerShape(6.dp), medium = RoundedCornerShape(6.dp), large = RoundedCornerShape(6.dp), extraLarge = RoundedCornerShape(10.dp)), content = content,
)
