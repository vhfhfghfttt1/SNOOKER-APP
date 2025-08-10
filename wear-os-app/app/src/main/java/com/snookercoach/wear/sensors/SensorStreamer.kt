package com.snookercoach.wear.sensors

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import kotlinx.coroutines.*
import com.snookercoach.wear.config.Config
import com.snookercoach.wear.ble.SensorPacket
import java.util.concurrent.ConcurrentLinkedQueue

class SensorStreamer(
    private val context: Context,
    private var sampleRate: Int = Config.DEFAULT_SAMPLE_RATE
) : SensorEventListener {
    
    private val sensorManager = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val scope = CoroutineScope(Dispatchers.Default + SupervisorJob())
    
    // Sensors
    private val accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val gyroscope = sensorManager.getDefaultSensor(Sensor.TYPE_GYROSCOPE)
    private val magnetometer = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETOMETER)
    private val rotationVector = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
    
    // Data buffers
    private val sensorBuffer = ConcurrentLinkedQueue<SensorSample>()
    private var batchSize = Config.DEFAULT_BATCH_SIZE
    private var isStreaming = false
    
    // Timing
    private var lastSampleTime = 0L
    private val targetInterval = 1000L / sampleRate
    
    // Callbacks
    var onDataPacket: ((SensorPacket) -> Unit)? = null
    var onError: ((String) -> Unit)? = null
    
    // Current sensor values
    private var currentAccel = FloatArray(3)
    private var currentGyro = FloatArray(3)
    private var currentMag = FloatArray(3)
    private var currentQuat = FloatArray(4) { if (it == 0) 1f else 0f }
    
    fun start() {
        if (isStreaming) return
        
        scope.launch {
            try {
                if (!checkSensorAvailability()) {
                    throw Exception("חיישנים נדרשים אינם זמינים")
                }
                
                val delay = when (sampleRate) {
                    in 90..Int.MAX_VALUE -> SensorManager.SENSOR_DELAY_FASTEST
                    in 60..89 -> SensorManager.SENSOR_DELAY_GAME
                    in 30..59 -> SensorManager.SENSOR_DELAY_UI
                    else -> SensorManager.SENSOR_DELAY_NORMAL
                }
                
                accelerometer?.let { 
                    sensorManager.registerListener(this@SensorStreamer, it, delay)
                }
                gyroscope?.let { 
                    sensorManager.registerListener(this@SensorStreamer, it, delay)
                }
                magnetometer?.let { 
                    sensorManager.registerListener(this@SensorStreamer, it, delay)
                }
                rotationVector?.let { 
                    sensorManager.registerListener(this@SensorStreamer, it, delay)
                }
                
                isStreaming = true
                startPacketProcessing()
                
            } catch (e: Exception) {
                onError?.invoke("שגיאה בהתחלת חיישנים: ${e.message}")
            }
        }
    }
    
    fun stop() {
        scope.launch {
            try {
                isStreaming = false
                sensorManager.unregisterListener(this@SensorStreamer)
                sensorBuffer.clear()
            } catch (e: Exception) {
                onError?.invoke("שגיאה בעצירת חיישנים: ${e.message}")
            }
        }
    }
    
    fun setSampleRate(rate: Int) {
        if (rate in Config.SUPPORTED_SAMPLE_RATES) {
            sampleRate = rate
            
            if (isStreaming) {
                scope.launch {
                    stop()
                    delay(100)
                    start()
                }
            }
        }
    }
    
    fun setBatchSize(size: Int) {
        if (size in Config.SUPPORTED_BATCH_SIZES) {
            batchSize = size
        }
    }
    
    override fun onSensorChanged(event: SensorEvent) {
        if (!isStreaming) return
        
        val currentTime = System.currentTimeMillis()
        
        if (currentTime - lastSampleTime < targetInterval) {
            return
        }
        
        lastSampleTime = currentTime
        
        when (event.sensor.type) {
            Sensor.TYPE_ACCELEROMETER -> {
                currentAccel = event.values.clone()
            }
            Sensor.TYPE_GYROSCOPE -> {
                currentGyro = event.values.clone()
            }
            Sensor.TYPE_MAGNETOMETER -> {
                currentMag = event.values.clone()
            }
            Sensor.TYPE_ROTATION_VECTOR -> {
                val rotationMatrix = FloatArray(9)
                SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values)
                currentQuat = rotationMatrixToQuaternion(rotationMatrix)
            }
        }
        
        val sample = SensorSample(
            timestamp = currentTime,
            acceleration = Triple(currentAccel[0], currentAccel[1], currentAccel[2]),
            gyroscope = Triple(currentGyro[0], currentGyro[1], currentGyro[2]),
            magnetometer = Triple(currentMag[0], currentMag[1], currentMag[2]),
            quaternion = Quaternion(currentQuat[0], currentQuat[1], currentQuat[2], currentQuat[3])
        )
        
        sensorBuffer.offer(sample)
        
        while (sensorBuffer.size > batchSize * 3) {
            sensorBuffer.poll()
        }
    }
    
    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) {
        if (accuracy == SensorManager.SENSOR_STATUS_UNRELIABLE) {
            onError?.invoke("דיוק חיישן נמוך - בדוק כיול")
        }
    }
    
    private fun startPacketProcessing() {
        scope.launch {
            while (isStreaming) {
                try {
                    if (sensorBuffer.size >= batchSize) {
                        val samples = mutableListOf<SensorSample>()
                        
                        repeat(batchSize) {
                            sensorBuffer.poll()?.let { samples.add(it) }
                        }
                        
                        if (samples.isNotEmpty()) {
                            val packet = SensorPacket.create(samples)
                            onDataPacket?.invoke(packet)
                        }
                    }
                    
                    delay(50)
                    
                } catch (e: Exception) {
                    onError?.invoke("שגיאה בעיבוד חבילות: ${e.message}")
                }
            }
        }
    }
    
    private fun checkSensorAvailability(): Boolean {
        return accelerometer != null && 
               gyroscope != null && 
               magnetometer != null &&
               rotationVector != null
    }
    
    private fun rotationMatrixToQuaternion(rotationMatrix: FloatArray): FloatArray {
        val q = FloatArray(4)
        
        val trace = rotationMatrix[0] + rotationMatrix[4] + rotationMatrix[8]
        
        if (trace > 0) {
            val s = kotlin.math.sqrt(trace + 1.0).toFloat() * 2
            q[0] = 0.25f * s // w
            q[1] = (rotationMatrix[7] - rotationMatrix[5]) / s // x
            q[2] = (rotationMatrix[2] - rotationMatrix[6]) / s // y
            q[3] = (rotationMatrix[3] - rotationMatrix[1]) / s // z
        } else if (rotationMatrix[0] > rotationMatrix[4] && rotationMatrix[0] > rotationMatrix[8]) {
            val s = kotlin.math.sqrt(1.0 + rotationMatrix[0] - rotationMatrix[4] - rotationMatrix[8]).toFloat() * 2
            q[0] = (rotationMatrix[7] - rotationMatrix[5]) / s
            q[1] = 0.25f * s
            q[2] = (rotationMatrix[1] + rotationMatrix[3]) / s
            q[3] = (rotationMatrix[2] + rotationMatrix[6]) / s
        } else if (rotationMatrix[4] > rotationMatrix[8]) {
            val s = kotlin.math.sqrt(1.0 + rotationMatrix[4] - rotationMatrix[0] - rotationMatrix[8]).toFloat() * 2
            q[0] = (rotationMatrix[2] - rotationMatrix[6]) / s
            q[1] = (rotationMatrix[1] + rotationMatrix[3]) / s
            q[2] = 0.25f * s
            q[3] = (rotationMatrix[5] + rotationMatrix[7]) / s
        } else {
            val s = kotlin.math.sqrt(1.0 + rotationMatrix[8] - rotationMatrix[0] - rotationMatrix[4]).toFloat() * 2
            q[0] = (rotationMatrix[3] - rotationMatrix[1]) / s
            q[1] = (rotationMatrix[2] + rotationMatrix[6]) / s
            q[2] = (rotationMatrix[5] + rotationMatrix[7]) / s
            q[3] = 0.25f * s
        }
        
        return q
    }
}

data class SensorSample(
    val timestamp: Long,
    val acceleration: Triple<Float, Float, Float>,
    val gyroscope: Triple<Float, Float, Float>,
    val magnetometer: Triple<Float, Float, Float>,
    val quaternion: Quaternion
)

data class Quaternion(
    val w: Float,
    val x: Float,
    val y: Float,
    val z: Float
)