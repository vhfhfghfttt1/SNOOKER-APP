package com.snookercoach.wear.ble

import com.snookercoach.wear.sensors.SensorSample
import com.snookercoach.wear.utils.Crc16
import java.nio.ByteBuffer
import java.nio.ByteOrder

data class SensorPacket(
    val version: Byte = 1,
    val flags: Byte = 0x03, // hasMag=1, hasQuat=1
    val sequence: Int,
    val baseTimestamp: Long,
    val samples: List<SensorSample>
) {
    
    fun toBinary(): ByteArray {
        val buffer = ByteBuffer.allocate(calculatePacketSize()).order(ByteOrder.LITTLE_ENDIAN)
        
        // Header
        buffer.put(version)
        buffer.put(flags)
        buffer.putShort(sequence.toShort())
        buffer.putLong(baseTimestamp)
        buffer.put(samples.size.toByte())
        
        // Samples
        var previousTimestamp = baseTimestamp
        for (sample in samples) {
            val deltaTime = (sample.timestamp - previousTimestamp).toInt()
            
            // Acceleration (g * 1000)
            buffer.putShort((sample.acceleration.first * 1000).toInt().toShort())
            buffer.putShort((sample.acceleration.second * 1000).toInt().toShort())
            buffer.putShort((sample.acceleration.third * 1000).toInt().toShort())
            
            // Gyroscope (rad/s * 1000)
            buffer.putShort((sample.gyroscope.first * 1000).toInt().toShort())
            buffer.putShort((sample.gyroscope.second * 1000).toInt().toShort())
            buffer.putShort((sample.gyroscope.third * 1000).toInt().toShort())
            
            // Magnetometer (µT * 10)
            buffer.putShort((sample.magnetometer.first * 10).toInt().toShort())
            buffer.putShort((sample.magnetometer.second * 10).toInt().toShort())
            buffer.putShort((sample.magnetometer.third * 10).toInt().toShort())
            
            // Quaternion (* 10000)
            buffer.putShort((sample.quaternion.x * 10000).toInt().toShort())
            buffer.putShort((sample.quaternion.y * 10000).toInt().toShort())
            buffer.putShort((sample.quaternion.z * 10000).toInt().toShort())
            buffer.putShort((sample.quaternion.w * 10000).toInt().toShort())
            
            // Delta time
            buffer.putShort(deltaTime.toShort())
            
            previousTimestamp = sample.timestamp
        }
        
        // Calculate and append CRC16
        val dataForCrc = buffer.array().copyOf(buffer.position())
        val crc16 = Crc16.calculate(dataForCrc)
        buffer.putShort(crc16.toShort())
        
        return buffer.array().copyOf(buffer.position())
    }
    
    private fun calculatePacketSize(): Int {
        val headerSize = 1 + 1 + 2 + 8 + 1 // ver + flags + seq + ts + n
        val sampleSize = 6 + 6 + 6 + 8 + 2 // acc + gyro + mag + quat + dt (all int16)
        val crcSize = 2
        
        return headerSize + (samples.size * sampleSize) + crcSize
    }
    
    companion object {
        private var globalSequence = 0
        
        fun create(samples: List<SensorSample>): SensorPacket {
            return SensorPacket(
                sequence = ++globalSequence,
                baseTimestamp = samples.firstOrNull()?.timestamp ?: System.currentTimeMillis(),
                samples = samples
            )
        }
    }
}