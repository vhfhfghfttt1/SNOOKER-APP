package com.snookercoach.wear.ble

import android.bluetooth.*
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.BluetoothLeAdvertiser
import android.content.Context
import android.os.ParcelUuid
import android.util.Log
import kotlinx.coroutines.*
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import com.snookercoach.wear.config.Config
import java.util.*

class BlePeripheral(private val context: Context) {
    
    private val bluetoothManager = context.getSystemService(Context.BLUETOOTH_SERVICE) as BluetoothManager
    private val bluetoothAdapter = bluetoothManager.adapter
    private var bluetoothGattServer: BluetoothGattServer? = null
    private var advertiser: BluetoothLeAdvertiser? = null
    
    private var connectedDevice: BluetoothDevice? = null
    private var sensorStreamCharacteristic: BluetoothGattCharacteristic? = null
    private var heartbeatCharacteristic: BluetoothGattCharacteristic? = null
    
    private val scope = CoroutineScope(Dispatchers.Default + SupervisorJob())
    private var heartbeatJob: Job? = null
    private var packetSequence = 0
    
    var onClientConnected: ((String) -> Unit)? = null
    var onClientDisconnected: (() -> Unit)? = null
    var onControlCommand: ((Map<String, Any>) -> Unit)? = null
    
    private val gattServerCallback = object : BluetoothGattServerCallback() {
        override fun onConnectionStateChange(device: BluetoothDevice, status: Int, newState: Int) {
            when (newState) {
                BluetoothProfile.STATE_CONNECTED -> {
                    Log.i(TAG, "Device connected: ${device.name ?: device.address}")
                    connectedDevice = device
                    onClientConnected?.invoke(device.name ?: device.address)
                    startHeartbeat()
                }
                BluetoothProfile.STATE_DISCONNECTED -> {
                    Log.i(TAG, "Device disconnected")
                    connectedDevice = null
                    onClientDisconnected?.invoke()
                    stopHeartbeat()
                }
            }
        }
        
        override fun onCharacteristicWriteRequest(
            device: BluetoothDevice,
            requestId: Int,
            characteristic: BluetoothGattCharacteristic,
            preparedWrite: Boolean,
            responseNeeded: Boolean,
            offset: Int,
            value: ByteArray
        ) {
            when (characteristic.uuid) {
                UUID.fromString(Config.CHARACTERISTIC_CONTROL) -> {
                    handleControlCommand(value)
                    if (responseNeeded) {
                        bluetoothGattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, 0, null)
                    }
                }
            }
        }
    }
    
    fun startAdvertising() {
        scope.launch {
            try {
                if (!bluetoothAdapter.isEnabled) {
                    throw Exception("Bluetooth לא מופעל")
                }
                
                setupGattServer()
                startBleAdvertising()
                
            } catch (e: Exception) {
                Log.e(TAG, "Error starting BLE peripheral", e)
            }
        }
    }
    
    fun stopAdvertising() {
        scope.launch {
            try {
                advertiser?.stopAdvertising(advertiseCallback)
                bluetoothGattServer?.close()
                stopHeartbeat()
            } catch (e: Exception) {
                Log.e(TAG, "Error stopping BLE peripheral", e)
            }
        }
    }
    
    private fun setupGattServer() {
        bluetoothGattServer = bluetoothManager.openGattServer(context, gattServerCallback)
        
        val service = BluetoothGattService(
            UUID.fromString(Config.SERVICE_UUID),
            BluetoothGattService.SERVICE_TYPE_PRIMARY
        )
        
        // Sensor Stream Characteristic (AB11)
        sensorStreamCharacteristic = BluetoothGattCharacteristic(
            UUID.fromString(Config.CHARACTERISTIC_SENSOR_STREAM),
            BluetoothGattCharacteristic.PROPERTY_NOTIFY,
            BluetoothGattCharacteristic.PERMISSION_READ
        ).apply {
            addDescriptor(
                BluetoothGattDescriptor(
                    UUID.fromString("00002902-0000-1000-8000-00805f9b34fb"),
                    BluetoothGattDescriptor.PERMISSION_READ or BluetoothGattDescriptor.PERMISSION_WRITE
                )
            )
        }
        
        // Control Characteristic (AB12)
        val controlCharacteristic = BluetoothGattCharacteristic(
            UUID.fromString(Config.CHARACTERISTIC_CONTROL),
            BluetoothGattCharacteristic.PROPERTY_WRITE,
            BluetoothGattCharacteristic.PERMISSION_WRITE
        )
        
        // Heartbeat Characteristic (AB14)
        heartbeatCharacteristic = BluetoothGattCharacteristic(
            UUID.fromString(Config.CHARACTERISTIC_HEARTBEAT),
            BluetoothGattCharacteristic.PROPERTY_NOTIFY,
            BluetoothGattCharacteristic.PERMISSION_READ
        ).apply {
            addDescriptor(
                BluetoothGattDescriptor(
                    UUID.fromString("00002902-0000-1000-8000-00805f9b34fb"),
                    BluetoothGattDescriptor.PERMISSION_READ or BluetoothGattDescriptor.PERMISSION_WRITE
                )
            )
        }
        
        service.addCharacteristic(sensorStreamCharacteristic)
        service.addCharacteristic(controlCharacteristic)
        service.addCharacteristic(heartbeatCharacteristic)
        
        bluetoothGattServer?.addService(service)
    }
    
    private fun startBleAdvertising() {
        advertiser = bluetoothAdapter.bluetoothLeAdvertiser
        
        val settings = AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH)
            .setConnectable(true)
            .build()
        
        val data = AdvertiseData.Builder()
            .setIncludeDeviceName(true)
            .setIncludeTxPowerLevel(true)
            .addServiceUuid(ParcelUuid.fromString(Config.SERVICE_UUID))
            .build()
        
        advertiser?.startAdvertising(settings, data, advertiseCallback)
    }
    
    private val advertiseCallback = object : AdvertiseCallback() {
        override fun onStartSuccess(settingsInEffect: AdvertiseSettings) {
            Log.i(TAG, "BLE advertising started successfully")
        }
        
        override fun onStartFailure(errorCode: Int) {
            Log.e(TAG, "BLE advertising failed: $errorCode")
        }
    }
    
    fun sendSensorPacket(packet: SensorPacket) {
        scope.launch {
            try {
                if (connectedDevice == null || sensorStreamCharacteristic == null) return@launch
                
                val binaryData = packet.toBinary()
                sensorStreamCharacteristic?.value = binaryData
                
                bluetoothGattServer?.notifyCharacteristicChanged(
                    connectedDevice,
                    sensorStreamCharacteristic,
                    false
                )
                
            } catch (e: Exception) {
                Log.e(TAG, "Error sending sensor packet", e)
            }
        }
    }
    
    fun sendTimeSync() {
        scope.launch {
            try {
                val syncData = """{"ts": ${System.currentTimeMillis()}}"""
                heartbeatCharacteristic?.value = syncData.toByteArray()
                connectedDevice?.let { device ->
                    bluetoothGattServer?.notifyCharacteristicChanged(
                        device,
                        heartbeatCharacteristic,
                        false
                    )
                }
            } catch (e: Exception) {
                Log.e(TAG, "Error sending time sync", e)
            }
        }
    }
    
    private fun handleControlCommand(data: ByteArray) {
        try {
            val jsonString = String(data)
            val json = Json.parseToJsonElement(jsonString).jsonObject
            
            val command = mutableMapOf<String, Any>()
            json.forEach { (key, value) ->
                command[key] = when {
                    value.jsonPrimitive.isString -> value.jsonPrimitive.content
                    else -> value.jsonPrimitive.content.toIntOrNull() ?: value.jsonPrimitive.content
                }
            }
            
            onControlCommand?.invoke(command)
            
        } catch (e: Exception) {
            Log.e(TAG, "Error parsing control command", e)
        }
    }
    
    private fun startHeartbeat() {
        heartbeatJob = scope.launch {
            while (connectedDevice != null) {
                try {
                    val heartbeat = """{"hb": $packetSequence, "ts": ${System.currentTimeMillis()}, "battery": 85, "status": "streaming"}"""
                    heartbeatCharacteristic?.value = heartbeat.toByteArray()
                    
                    connectedDevice?.let { device ->
                        bluetoothGattServer?.notifyCharacteristicChanged(
                            device,
                            heartbeatCharacteristic,
                            false
                        )
                    }
                    
                    delay(Config.HEARTBEAT_INTERVAL)
                    
                } catch (e: Exception) {
                    Log.e(TAG, "Heartbeat error", e)
                    break
                }
            }
        }
    }
    
    private fun stopHeartbeat() {
        heartbeatJob?.cancel()
        heartbeatJob = null
    }
    
    companion object {
        private const val TAG = "BlePeripheral"
    }
}