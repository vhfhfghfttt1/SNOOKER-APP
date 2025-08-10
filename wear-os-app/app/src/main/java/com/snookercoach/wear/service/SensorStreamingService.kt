package com.snookercoach.wear.service

import android.app.*
import android.content.Intent
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.lifecycle.LifecycleService
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.*
import com.snookercoach.wear.R
import com.snookercoach.wear.sensors.SensorStreamer
import com.snookercoach.wear.ble.BlePeripheral
import com.snookercoach.wear.config.Config

class SensorStreamingService : LifecycleService() {
    
    companion object {
        const val ACTION_START_STREAMING = "START_STREAMING"
        const val ACTION_STOP_STREAMING = "STOP_STREAMING"
        const val ACTION_SET_SAMPLE_RATE = "SET_SAMPLE_RATE"
        
        private const val NOTIFICATION_ID = 1001
        private const val CHANNEL_ID = "sensor_streaming"
    }
    
    private var sensorStreamer: SensorStreamer? = null
    private var blePeripheral: BlePeripheral? = null
    private var wakeLock: PowerManager.WakeLock? = null
    
    private var currentSampleRate = Config.DEFAULT_SAMPLE_RATE
    private var isStreaming = false
    
    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        initializeComponents()
    }
    
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        super.onStartCommand(intent, flags, startId)
        
        when (intent?.action) {
            ACTION_START_STREAMING -> startStreaming()
            ACTION_STOP_STREAMING -> stopStreaming()
            ACTION_SET_SAMPLE_RATE -> {
                val rate = intent.getIntExtra("sample_rate", Config.DEFAULT_SAMPLE_RATE)
                setSampleRate(rate)
            }
        }
        
        return START_STICKY
    }
    
    override fun onBind(intent: Intent): IBinder? = null
    
    private fun initializeComponents() {
        sensorStreamer = SensorStreamer(this, currentSampleRate)
        blePeripheral = BlePeripheral(this)
        
        // Setup data flow: Sensors -> BLE
        sensorStreamer?.onDataPacket = { packet ->
            blePeripheral?.sendSensorPacket(packet)
        }
        
        // Setup BLE callbacks
        blePeripheral?.onClientConnected = { deviceName ->
            updateNotification("מחובר ל-$deviceName")
        }
        
        blePeripheral?.onClientDisconnected = {
            updateNotification("מחכה לחיבור...")
        }
        
        blePeripheral?.onControlCommand = { command ->
            handleControlCommand(command)
        }
    }
    
    private fun startStreaming() {
        lifecycleScope.launch {
            try {
                acquireWakeLock()
                startForeground(NOTIFICATION_ID, createNotification("מתחיל שידור..."))
                blePeripheral?.startAdvertising()
                updateNotification("מחכה לחיבור...")
            } catch (e: Exception) {
                updateNotification("שגיאה: ${e.message}")
            }
        }
    }
    
    private fun stopStreaming() {
        lifecycleScope.launch {
            try {
                sensorStreamer?.stop()
                blePeripheral?.stopAdvertising()
                releaseWakeLock()
                isStreaming = false
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            } catch (e: Exception) {
                updateNotification("שגיאה בעצירה: ${e.message}")
            }
        }
    }
    
    private fun handleControlCommand(command: Map<String, Any>) {
        lifecycleScope.launch {
            when (command["cmd"] as? String) {
                "start" -> {
                    val hz = (command["hz"] as? Number)?.toInt() ?: currentSampleRate
                    val batchSize = (command["batchSize"] as? Number)?.toInt() ?: Config.DEFAULT_BATCH_SIZE
                    
                    setSampleRate(hz)
                    sensorStreamer?.setBatchSize(batchSize)
                    sensorStreamer?.start()
                    
                    isStreaming = true
                    updateNotification("מזרים נתונים - ${hz}Hz")
                }
                
                "stop" -> {
                    sensorStreamer?.stop()
                    isStreaming = false
                    updateNotification("מחובר - מופסק")
                }
                
                "setRate" -> {
                    val hz = (command["hz"] as? Number)?.toInt() ?: currentSampleRate
                    setSampleRate(hz)
                }
                
                "sync" -> {
                    blePeripheral?.sendTimeSync()
                }
            }
        }
    }
    
    private fun setSampleRate(rate: Int) {
        currentSampleRate = rate
        sensorStreamer?.setSampleRate(rate)
        
        if (isStreaming) {
            updateNotification("מזרים נתונים - ${rate}Hz")
        }
    }
    
    private fun acquireWakeLock() {
        val powerManager = getSystemService(POWER_SERVICE) as PowerManager
        wakeLock = powerManager.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "SnookerCoach::SensorStreaming"
        ).apply {
            acquire(10 * 60 * 1000L)
        }
    }
    
    private fun releaseWakeLock() {
        wakeLock?.let {
            if (it.isHeld) {
                it.release()
            }
        }
        wakeLock = null
    }
    
    private fun createNotificationChannel() {
        val channel = NotificationChannel(
            CHANNEL_ID,
            "Sensor Streaming",
            NotificationManager.IMPORTANCE_LOW
        ).apply {
            description = "שידור נתוני חיישנים בזמן אמת"
            setShowBadge(false)
        }
        
        val notificationManager = getSystemService(NotificationManager::class.java)
        notificationManager.createNotificationChannel(channel)
    }
    
    private fun createNotification(content: String): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Snooker Coach")
            .setContentText(content)
            .setSmallIcon(R.drawable.ic_notification)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }
    
    private fun updateNotification(content: String) {
        val notification = createNotification(content)
        val notificationManager = getSystemService(NotificationManager::class.java)
        notificationManager.notify(NOTIFICATION_ID, notification)
    }
    
    override fun onDestroy() {
        super.onDestroy()
        lifecycleScope.launch {
            sensorStreamer?.stop()
            blePeripheral?.stopAdvertising()
            releaseWakeLock()
        }
    }
}