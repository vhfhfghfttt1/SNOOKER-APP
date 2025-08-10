package com.snookercoach.wear.ui

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.wear.compose.material.*
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Text
import com.snookercoach.wear.service.SensorStreamingService
import com.snookercoach.wear.ui.theme.SnookerCoachWearTheme

class MainActivity : ComponentActivity() {
    
    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        val allGranted = permissions.values.all { it }
        if (!allGranted) {
            finish()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        
        checkAndRequestPermissions()
        
        setContent {
            SnookerCoachWearTheme {
                MainScreen()
            }
        }
    }
    
    private fun checkAndRequestPermissions() {
        val requiredPermissions = arrayOf(
            Manifest.permission.BODY_SENSORS,
            Manifest.permission.BLUETOOTH_ADVERTISE,
            Manifest.permission.BLUETOOTH_CONNECT,
            Manifest.permission.FOREGROUND_SERVICE,
            Manifest.permission.WAKE_LOCK
        )
        
        val missingPermissions = requiredPermissions.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        
        if (missingPermissions.isNotEmpty()) {
            permissionLauncher.launch(missingPermissions.toTypedArray())
        }
    }
}

@Composable
fun MainScreen(viewModel: MainViewModel = viewModel()) {
    val uiState by viewModel.uiState.collectAsState()
    
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colors.background)
            .padding(16.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        
        // App Title
        Text(
            text = "Snooker Coach",
            style = MaterialTheme.typography.title3,
            color = MaterialTheme.colors.primary,
            textAlign = TextAlign.Center,
            fontWeight = FontWeight.Bold
        )
        
        Spacer(modifier = Modifier.height(8.dp))
        
        Text(
            text = "BLE Sensor Stream",
            style = MaterialTheme.typography.body2,
            color = MaterialTheme.colors.onBackground,
            textAlign = TextAlign.Center
        )
        
        Spacer(modifier = Modifier.height(24.dp))
        
        // Status Indicator
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center
        ) {
            Box(
                modifier = Modifier
                    .size(12.dp)
                    .background(
                        color = when (uiState.status) {
                            StreamingStatus.STREAMING -> Color.Green
                            StreamingStatus.CONNECTED -> Color.Yellow
                            StreamingStatus.ADVERTISING -> Color.Blue
                            StreamingStatus.STOPPED -> Color.Gray
                        },
                        shape = CircleShape
                    )
            )
            
            Spacer(modifier = Modifier.width(8.dp))
            
            Text(
                text = when (uiState.status) {
                    StreamingStatus.STREAMING -> "מזרים נתונים"
                    StreamingStatus.CONNECTED -> "מחובר"
                    StreamingStatus.ADVERTISING -> "מחכה לחיבור"
                    StreamingStatus.STOPPED -> "מופסק"
                },
                style = MaterialTheme.typography.body2,
                color = MaterialTheme.colors.onBackground
            )
        }
        
        Spacer(modifier = Modifier.height(16.dp))
        
        // Statistics
        if (uiState.status == StreamingStatus.STREAMING) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = "${uiState.sampleRate}Hz",
                    style = MaterialTheme.typography.title2,
                    color = MaterialTheme.colors.primary,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "קצב דגימה",
                    style = MaterialTheme.typography.caption1,
                    color = MaterialTheme.colors.onBackground
                )
                
                Spacer(modifier = Modifier.height(8.dp))
                
                Text(
                    text = "${uiState.packetsPerSecond}",
                    style = MaterialTheme.typography.title3,
                    color = MaterialTheme.colors.secondary
                )
                Text(
                    text = "חבילות/שנייה",
                    style = MaterialTheme.typography.caption1,
                    color = MaterialTheme.colors.onBackground
                )
            }
        }
        
        Spacer(modifier = Modifier.height(24.dp))
        
        // Control Button
        Button(
            onClick = {
                if (uiState.status == StreamingStatus.STOPPED || 
                    uiState.status == StreamingStatus.ADVERTISING) {
                    viewModel.startStreaming()
                } else {
                    viewModel.stopStreaming()
                }
            },
            modifier = Modifier.size(80.dp),
            colors = ButtonDefaults.buttonColors(
                backgroundColor = if (uiState.status == StreamingStatus.STREAMING) 
                    MaterialTheme.colors.error else MaterialTheme.colors.primary
            )
        ) {
            Text(
                text = if (uiState.status == StreamingStatus.STREAMING) "עצור" else "התחל",
                color = Color.White,
                fontSize = 14.sp,
                fontWeight = FontWeight.Bold
            )
        }
        
        Spacer(modifier = Modifier.height(16.dp))
        
        // Connection Info
        if (uiState.connectedDevice.isNotEmpty()) {
            Text(
                text = "מחובר ל:",
                style = MaterialTheme.typography.caption1,
                color = MaterialTheme.colors.onBackground
            )
            Text(
                text = uiState.connectedDevice,
                style = MaterialTheme.typography.body2,
                color = MaterialTheme.colors.primary,
                fontWeight = FontWeight.Medium
            )
        }
        
        // Error Display
        if (uiState.error.isNotEmpty()) {
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = uiState.error,
                style = MaterialTheme.typography.caption1,
                color = MaterialTheme.colors.error,
                textAlign = TextAlign.Center
            )
        }
    }
}

enum class StreamingStatus {
    STOPPED,
    ADVERTISING,
    CONNECTED,
    STREAMING
}

data class MainUiState(
    val status: StreamingStatus = StreamingStatus.STOPPED,
    val sampleRate: Int = 75,
    val packetsPerSecond: Int = 0,
    val connectedDevice: String = "",
    val error: String = ""
)