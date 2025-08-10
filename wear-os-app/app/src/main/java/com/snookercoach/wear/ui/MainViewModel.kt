package com.snookercoach.wear.ui

import android.app.Application
import android.content.Intent
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import com.snookercoach.wear.service.SensorStreamingService

class MainViewModel(application: Application) : AndroidViewModel(application) {
    
    private val _uiState = MutableStateFlow(MainUiState())
    val uiState: StateFlow<MainUiState> = _uiState.asStateFlow()
    
    private val context = getApplication<Application>()
    
    fun startStreaming() {
        viewModelScope.launch {
            try {
                val intent = Intent(context, SensorStreamingService::class.java).apply {
                    action = SensorStreamingService.ACTION_START_STREAMING
                }
                context.startForegroundService(intent)
                
                _uiState.value = _uiState.value.copy(
                    status = StreamingStatus.ADVERTISING,
                    error = ""
                )
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(
                    error = "שגיאה בהתחלת שידור: ${e.message}"
                )
            }
        }
    }
    
    fun stopStreaming() {
        viewModelScope.launch {
            try {
                val intent = Intent(context, SensorStreamingService::class.java).apply {
                    action = SensorStreamingService.ACTION_STOP_STREAMING
                }
                context.startService(intent)
                
                _uiState.value = _uiState.value.copy(
                    status = StreamingStatus.STOPPED,
                    connectedDevice = "",
                    packetsPerSecond = 0,
                    error = ""
                )
            } catch (e: Exception) {
                _uiState.value = _uiState.value.copy(
                    error = "שגיאה בעצירת שידור: ${e.message}"
                )
            }
        }
    }
    
    fun updateConnectionStatus(connected: Boolean, deviceName: String = "") {
        _uiState.value = _uiState.value.copy(
            status = if (connected) StreamingStatus.CONNECTED else StreamingStatus.ADVERTISING,
            connectedDevice = deviceName
        )
    }
    
    fun updateStreamingStatus(streaming: Boolean) {
        _uiState.value = _uiState.value.copy(
            status = if (streaming) StreamingStatus.STREAMING else StreamingStatus.CONNECTED
        )
    }
    
    fun updatePacketRate(packetsPerSecond: Int) {
        _uiState.value = _uiState.value.copy(packetsPerSecond = packetsPerSecond)
    }
    
    fun showError(error: String) {
        _uiState.value = _uiState.value.copy(error = error)
    }
}