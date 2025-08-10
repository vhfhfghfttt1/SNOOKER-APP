import { BleManager, Device, Service, Characteristic } from 'react-native-ble-plx';
import { BLE_CONFIG, SENSOR_CONFIG } from '../domain/constants';
import { BLEPacket, BLEControlCommand, BLEHeartbeat, SensorData, Vector3D, Quaternion } from '../domain/types';

export class BleClient {
  private manager: BleManager;
  private device: Device | null = null;
  private isConnected = false;
  private timeOffset = 0;
  private lastSyncTime = 0;
  private packetSequence = 0;
  private heartbeatTimer?: NodeJS.Timeout;
  private packetLossCount = 0;
  private totalPacketsReceived = 0;
  private lastHeartbeatTime = 0;
  private batteryLevel = 0;
  private deviceStatus = 'disconnected';

  public onSensorData?: (data: SensorData) => void;
  public onConnectionChange?: (connected: boolean) => void;
  public onError?: (error: string) => void;
  public onPacketLoss?: (lossRate: number) => void;
  public onBatteryUpdate?: (level: number) => void;
  public onStatusUpdate?: (status: string) => void;

  constructor() {
    this.manager = new BleManager();
  }

  async initialize(): Promise<void> {
    const state = await this.manager.state();
    if (state !== 'PoweredOn') {
      throw new Error('Bluetooth אינו פעיל - אנא הפעל Bluetooth');
    }
  }

  async scanAndConnect(): Promise<void> {
    try {
      await this.initialize();
      
      console.log('מתחיל סריקה לשעון Snooker Coach...');
      
      this.manager.startDeviceScan(
        [BLE_CONFIG.SERVICE_UUID],
        { allowDuplicates: false },
        (error, device) => {
          if (error) {
            this.onError?.(`שגיאה בסריקה: ${error.message}`);
            return;
          }

          if (device && (device.name?.includes('SnookerCoach') || device.name?.includes('Snooker'))) {
            console.log(`נמצא מכשיר: ${device.name} (${device.id})`);
            this.manager.stopDeviceScan();
            this.connectToDevice(device);
          }
        }
      );

      // Stop scan after 30 seconds
      setTimeout(() => {
        this.manager.stopDeviceScan();
        if (!this.isConnected) {
          this.onError?.('לא נמצא שעון Snooker Coach\n\nוודא ש:\n1. האפליקציה פועלת על השעון\n2. Bluetooth מופעל\n3. השעון קרוב לטלפון');
        }
      }, 30000);
    } catch (error) {
      this.onError?.(`שגיאה בהתחברות: ${error}`);
    }
  }

  private async connectToDevice(device: Device): Promise<void> {
    try {
      console.log(`מתחבר למכשיר: ${device.name}`);
      this.device = await device.connect();
      await this.device.discoverAllServicesAndCharacteristics();
      
      // Request higher MTU
      await this.device.requestMTU(BLE_CONFIG.MTU_TARGET);
      
      // Setup notifications
      await this.setupNotifications();
      
      // Sync time
      await this.syncTime();
      
      this.isConnected = true;
      console.log('חיבור BLE הושלם בהצלחה');
      this.onConnectionChange?.(true);
      
      // Start heartbeat monitoring
      this.startHeartbeatMonitoring();
      
    } catch (error) {
      console.error('שגיאה בחיבור:', error);
      this.onError?.(`שגיאה בחיבור למכשיר: ${error}`);
    }
  }

  private async setupNotifications(): Promise<void> {
    if (!this.device) return;

    // Sensor stream notifications
    await this.device.monitorCharacteristicForService(
      BLE_CONFIG.SERVICE_UUID,
      BLE_CONFIG.CHARACTERISTICS.SENSOR_STREAM,
      (error, characteristic) => {
        if (error) {
          this.onError?.(`שגיאה בקריאת נתונים: ${error.message}`);
          return;
        }
        
        if (characteristic?.value) {
          this.parseSensorPacket(characteristic.value);
        }
      }
    );

    // Heartbeat notifications
    await this.device.monitorCharacteristicForService(
      BLE_CONFIG.SERVICE_UUID,
      BLE_CONFIG.CHARACTERISTICS.HEARTBEAT,
      (error, characteristic) => {
        if (error) return;
        
        if (characteristic?.value) {
          this.parseHeartbeat(characteristic.value);
        }
      }
    );
  }

  private parseSensorPacket(base64Data: string): void {
    try {
      const buffer = Buffer.from(base64Data, 'base64');
      
      // Verify CRC
      if (!this.verifyCRC(buffer)) {
        console.warn('CRC verification failed - packet corrupted');
        this.onError?.('חבילת נתונים פגומה - בדוק חיבור BLE');
        return;
      }
      
      const packet = this.parsePacketBuffer(buffer);
      this.totalPacketsReceived++;
      
      // Check for lost packets
      if (this.packetSequence > 0) {
        const expectedSeq = this.packetSequence + 1;
        if (packet.sequence !== expectedSeq) {
          const lostPackets = packet.sequence > expectedSeq ? 
            packet.sequence - expectedSeq : 
            (65536 - expectedSeq) + packet.sequence; // Handle sequence rollover
          
          this.packetLossCount += lostPackets;
          const lossRate = (this.packetLossCount / this.totalPacketsReceived) * 100;
          
          console.warn(`איבוד חבילות: צפוי ${expectedSeq}, התקבל ${packet.sequence}, אובדן: ${lossRate.toFixed(2)}%`);
          this.onPacketLoss?.(lossRate);
          
          if (lossRate > 5) {
            this.onError?.(`איבוד חבילות גבוה: ${lossRate.toFixed(1)}% - בדוק מרחק מהשעון`);
          }
        }
      }
      this.packetSequence = packet.sequence;
      
      // Convert samples to SensorData and emit
      packet.samples.forEach((sample, index) => {
        const sampleTimestamp = packet.baseTimestamp + (index * sample.deltaTime) + this.timeOffset;
        
        const sensorData: SensorData = {
          timestamp: sampleTimestamp,
          acceleration: this.convertAcceleration(sample.acceleration),
          gyroscope: this.convertGyroscope(sample.gyroscope),
          magnetometer: this.convertMagnetometer(sample.magnetometer),
          quaternion: this.normalizeQuaternion(sample.quaternion),
        };
        
        this.onSensorData?.(sensorData);
      });
      
    } catch (error) {
      console.error('Packet parsing error:', error);
    }
  }

  private convertAcceleration(accel: Vector3D): Vector3D {
    // Convert from g*1000 back to g
    return {
      x: accel.x / 1000,
      y: accel.y / 1000,
      z: accel.z / 1000,
    };
  }

  private convertGyroscope(gyro: Vector3D): Vector3D {
    // Convert from dps*100 back to rad/s
    const degToRad = Math.PI / 180;
    return {
      x: (gyro.x / 100) * degToRad,
      y: (gyro.y / 100) * degToRad,
      z: (gyro.z / 100) * degToRad,
    };
  }

  private convertMagnetometer(mag: Vector3D): Vector3D {
    // Convert from µT*10 back to µT
    return {
      x: mag.x / 10,
      y: mag.y / 10,
      z: mag.z / 10,
    };
  }

  private normalizeQuaternion(quat: Quaternion): Quaternion {
    // Convert from *10000 back to normalized values
    const q = {
      w: quat.w / 10000,
      x: quat.x / 10000,
      y: quat.y / 10000,
      z: quat.z / 10000,
    };
    
    // Normalize quaternion
    const magnitude = Math.sqrt(q.w * q.w + q.x * q.x + q.y * q.y + q.z * q.z);
    if (magnitude > 0) {
      return {
        w: q.w / magnitude,
        x: q.x / magnitude,
        y: q.y / magnitude,
        z: q.z / magnitude,
      };
    }
    
    return { w: 1, x: 0, y: 0, z: 0 }; // Default identity quaternion
  }

  private parsePacketBuffer(buffer: Buffer): BLEPacket {
    let offset = 0;
    
    const version = buffer.readUInt8(offset); offset += 1;
    const flags = buffer.readUInt8(offset); offset += 1;
    const sequence = buffer.readUInt16LE(offset); offset += 2;
    const baseTimestamp = buffer.readBigInt64LE(offset); offset += 8;
    const sampleCount = buffer.readUInt8(offset); offset += 1;
    
    const samples = [];
    const hasMag = (flags & 0x01) !== 0;
    const hasQuat = (flags & 0x02) !== 0;
    
    for (let i = 0; i < sampleCount; i++) {
      // Acceleration (g * 1000)
      const ax = buffer.readInt16LE(offset); offset += 2;
      const ay = buffer.readInt16LE(offset); offset += 2;
      const az = buffer.readInt16LE(offset); offset += 2;
      
      // Gyroscope (dps * 100)
      const gx = buffer.readInt16LE(offset); offset += 2;
      const gy = buffer.readInt16LE(offset); offset += 2;
      const gz = buffer.readInt16LE(offset); offset += 2;
      
      // Magnetometer (µT * 10) - optional
      let mx = 0, my = 0, mz = 0;
      if (hasMag) {
        mx = buffer.readInt16LE(offset); offset += 2;
        my = buffer.readInt16LE(offset); offset += 2;
        mz = buffer.readInt16LE(offset); offset += 2;
      }
      
      // Quaternion (* 10000) - optional
      let qw = 1, qx = 0, qy = 0, qz = 0;
      if (hasQuat) {
        qx = buffer.readInt16LE(offset); offset += 2;
        qy = buffer.readInt16LE(offset); offset += 2;
        qz = buffer.readInt16LE(offset); offset += 2;
        qw = buffer.readInt16LE(offset); offset += 2;
      }
      
      // Delta time
      const deltaTime = buffer.readInt16LE(offset); offset += 2;
      
      samples.push({
        acceleration: { x: ax, y: ay, z: az },
        gyroscope: { x: gx, y: gy, z: gz },
        magnetometer: { x: mx, y: my, z: mz },
        quaternion: { w: qw, x: qx, y: qy, z: qz },
        deltaTime,
      });
    }
    
    const crc16 = buffer.readUInt16LE(offset);
    
    return {
      version,
      flags,
      sequence,
      baseTimestamp: Number(baseTimestamp),
      samples,
      crc16,
    };
  }

  private verifyCRC(buffer: Buffer): boolean {
    // CRC16 verification with polynomial 0x1021
    const dataLength = buffer.length - 2;
    const receivedCRC = buffer.readUInt16LE(dataLength);
    const calculatedCRC = this.calculateCRC16(buffer.subarray(0, dataLength));
    return receivedCRC === calculatedCRC;
  }

  private calculateCRC16(data: Buffer): number {
    let crc = 0xFFFF;
    const polynomial = 0x1021;
    
    for (let i = 0; i < data.length; i++) {
      crc ^= (data[i] << 8);
      for (let j = 0; j < 8; j++) {
        if (crc & 0x8000) {
          crc = (crc << 1) ^ polynomial;
        } else {
          crc <<= 1;
        }
        crc &= 0xFFFF;
      }
    }
    
    return crc;
  }

  private parseHeartbeat(base64Data: string): void {
    try {
      const jsonStr = Buffer.from(base64Data, 'base64').toString('utf-8');
      const heartbeat: BLEHeartbeat = JSON.parse(jsonStr);
      
      this.lastHeartbeatTime = Date.now();
      
      // Update battery and status
      if (heartbeat.batteryLevel !== undefined) {
        this.batteryLevel = heartbeat.batteryLevel;
        this.onBatteryUpdate?.(this.batteryLevel);
      }
      
      if (heartbeat.sensorStatus) {
        this.deviceStatus = heartbeat.sensorStatus;
        this.onStatusUpdate?.(this.deviceStatus);
      }
      
      // Check for heartbeat timeout
      const timeSinceHeartbeat = Date.now() - heartbeat.ts;
      if (timeSinceHeartbeat > BLE_CONFIG.HEARTBEAT_INTERVAL * 3) {
        console.warn('Heartbeat timeout - חיבור לא יציב');
        this.onError?.('חיבור לשעון לא יציב - בדוק מרחק');
      }
    } catch (error) {
      console.error('Heartbeat parsing error:', error);
    }
  }

  async sendControlCommand(command: BLEControlCommand): Promise<void> {
    if (!this.device || !this.isConnected) {
      throw new Error('לא מחובר לשעון');
    }

    try {
      const commandJson = JSON.stringify(command);
      const base64Command = Buffer.from(commandJson, 'utf-8').toString('base64');
      
      await this.device.writeCharacteristicWithResponseForService(
        BLE_CONFIG.SERVICE_UUID,
        BLE_CONFIG.CHARACTERISTICS.CONTROL,
        base64Command
      );
    } catch (error) {
      this.onError?.(`שגיאה בשליחת פקודה: ${error}`);
    }
  }

  private async syncTime(): Promise<void> {
    const now = Date.now();
    if (now - this.lastSyncTime < BLE_CONFIG.SYNC_INTERVAL) return;
    
    try {
      const startTime = Date.now();
      await this.sendControlCommand({ cmd: 'sync' });
      const rtt = Date.now() - startTime;
      
      // Estimate one-way delay and calculate offset
      this.timeOffset = rtt / 2;
      this.lastSyncTime = now;
      
    } catch (error) {
      console.warn('Time sync failed:', error);
    }
  }

  private startHeartbeatMonitoring(): void {
    this.heartbeatTimer = setInterval(() => {
      if (this.isConnected) {
        this.syncTime();
      }
    }, BLE_CONFIG.SYNC_INTERVAL);
  }

  async disconnect(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }
    
    if (this.device) {
      await this.device.cancelConnection();
      this.device = null;
    }
    
    this.isConnected = false;
    this.onConnectionChange?.(false);
  }

  getConnectionStatus(): { connected: boolean; deviceName?: string } {
    return {
      connected: this.isConnected,
      deviceName: this.device?.name,
    };
  }

  getConnectionStats(): {
    packetLossRate: number;
    totalPackets: number;
    batteryLevel: number;
    deviceStatus: string;
    lastHeartbeat: number;
  } {
    return {
      packetLossRate: this.totalPacketsReceived > 0 ? 
        (this.packetLossCount / this.totalPacketsReceived) * 100 : 0,
      totalPackets: this.totalPacketsReceived,
      batteryLevel: this.batteryLevel,
      deviceStatus: this.deviceStatus,
      lastHeartbeat: this.lastHeartbeatTime,
    };
  }

  resetStats(): void {
    this.packetLossCount = 0;
    this.totalPacketsReceived = 0;
    this.packetSequence = 0;
  }
}