package com.snookercoach.wear.utils

object Crc16 {
    private const val POLYNOMIAL = 0x1021
    private const val INITIAL_VALUE = 0xFFFF
    
    fun calculate(data: ByteArray): Int {
        var crc = INITIAL_VALUE
        
        for (byte in data) {
            crc = crc xor ((byte.toInt() and 0xFF) shl 8)
            
            for (i in 0 until 8) {
                if (crc and 0x8000 != 0) {
                    crc = (crc shl 1) xor POLYNOMIAL
                } else {
                    crc = crc shl 1
                }
                crc = crc and 0xFFFF
            }
        }
        
        return crc
    }
}