package com.snookercoach.wear.config

object Config {
    // BLE Configuration
    const val SERVICE_UUID = "0000AB10-0000-1000-8000-00805F9B34FB"
    const val CHARACTERISTIC_SENSOR_STREAM = "0000AB11-0000-1000-8000-00805F9B34FB"
    const val CHARACTERISTIC_CONTROL = "0000AB12-0000-1000-8000-00805F9B34FB"
    const val CHARACTERISTIC_CONFIG = "0000AB13-0000-1000-8000-00805F9B34FB"
    const val CHARACTERISTIC_HEARTBEAT = "0000AB14-0000-1000-8000-00805F9B34FB"
    
    // Sensor Configuration
    const val DEFAULT_SAMPLE_RATE = 75 // Hz
    const val DEFAULT_BATCH_SIZE = 10 // samples per packet
    val SUPPORTED_SAMPLE_RATES = listOf(50, 75, 100)
    val SUPPORTED_BATCH_SIZES = listOf(8, 10, 12)
    
    // Timing Configuration
    const val HEARTBEAT_INTERVAL = 2000L // milliseconds
    const val PACKET_TIMEOUT = 5000L // milliseconds
    const val MAX_PACKET_SIZE = 247 // bytes (MTU target)
    
    // Device Identification
    const val DEVICE_NAME = "SnookerCoach-Watch"
    const val MANUFACTURER_NAME = "SnookerCoach"
    const val MODEL_NUMBER = "SC-W1"
    const val FIRMWARE_VERSION = "1.0.0"
}