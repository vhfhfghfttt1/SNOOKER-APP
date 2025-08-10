package com.snookercoach.wear.ui.theme

import androidx.compose.runtime.Composable
import androidx.wear.compose.material.MaterialTheme

@Composable
fun SnookerCoachWearTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        content = content
    )
}