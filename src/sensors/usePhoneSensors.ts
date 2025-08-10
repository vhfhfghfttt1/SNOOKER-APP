import { useEffect, useRef, useState } from 'react';
import { Accelerometer, Gyroscope, Magnetometer } from 'expo-sensors';
import { SensorData } from '../domain/types';
import { SENSOR_CONFIG } from '../domain/constants';

interface PhoneSensorsHook {
  isActive: boolean;
  sensorData: SensorData | null;
  start: (sampleRate?: number) => Promise<void>;
  stop: () => Promise<void>;
  error: string | null;
}

export function usePhoneSensors(): PhoneSensorsHook {
  const [isActive, setIsActive] = useState(false);
  const [sensorData, setSensorData] = useState<SensorData | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const subscriptions = useRef<{
    accelerometer?: any;
    gyroscope?: any;
    magnetometer?: any;
  }>({});
  
  const currentData = useRef<Partial<SensorData>>({});

  const start = async (sampleRate: number = SENSOR_CONFIG.DEFAULT_RATE): Promise<void> => {
    try {
      setError(null);
      
      // Check sensor availability
      const accelAvailable = await Accelerometer.isAvailableAsync();
      const gyroAvailable = await Gyroscope.isAvailableAsync();
      const magAvailable = await Magnetometer.isAvailableAsync();
      
      if (!accelAvailable || !gyroAvailable || !magAvailable) {
        throw new Error('חיישנים נדרשים אינם זמינים במכשיר זה');
      }

      const updateInterval = 1000 / sampleRate;
      
      // Set update intervals
      Accelerometer.setUpdateInterval(updateInterval);
      Gyroscope.setUpdateInterval(updateInterval);
      Magnetometer.setUpdateInterval(updateInterval);

      // Subscribe to accelerometer
      subscriptions.current.accelerometer = Accelerometer.addListener((data) => {
        updateSensorData('acceleration', data);
      });

      // Subscribe to gyroscope
      subscriptions.current.gyroscope = Gyroscope.addListener((data) => {
        updateSensorData('gyroscope', data);
      });

      // Subscribe to magnetometer
      subscriptions.current.magnetometer = Magnetometer.addListener((data) => {
        updateSensorData('magnetometer', data);
      });

      setIsActive(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'שגיאה בהפעלת חיישנים');
    }
  };

  const stop = async (): Promise<void> => {
    Object.values(subscriptions.current).forEach(sub => sub?.remove());
    subscriptions.current = {};
    setIsActive(false);
    setSensorData(null);
  };

  const updateSensorData = (type: 'acceleration' | 'gyroscope' | 'magnetometer', data: any) => {
    const timestamp = Date.now();
    
    currentData.current = {
      ...currentData.current,
      [type]: { x: data.x, y: data.y, z: data.z },
      timestamp,
    };

    // Only emit complete sensor data
    if (currentData.current.acceleration && 
        currentData.current.gyroscope && 
        currentData.current.magnetometer) {
      
      const quaternion = calculateQuaternion(
        currentData.current.acceleration!,
        currentData.current.magnetometer!
      );

      const completeSensorData: SensorData = {
        timestamp,
        acceleration: currentData.current.acceleration!,
        gyroscope: currentData.current.gyroscope!,
        magnetometer: currentData.current.magnetometer!,
        quaternion,
      };

      setSensorData(completeSensorData);
    }
  };

  const calculateQuaternion = (accel: Vector3D, mag: Vector3D): Quaternion => {
    // Simplified quaternion calculation from accelerometer and magnetometer
    // In production, this would use a proper AHRS algorithm
    
    // Normalize accelerometer
    const accelNorm = Math.sqrt(accel.x ** 2 + accel.y ** 2 + accel.z ** 2);
    const ax = accel.x / accelNorm;
    const ay = accel.y / accelNorm;
    const az = accel.z / accelNorm;
    
    // Calculate roll and pitch
    const roll = Math.atan2(ay, az);
    const pitch = Math.atan2(-ax, Math.sqrt(ay ** 2 + az ** 2));
    
    // Calculate yaw from magnetometer (simplified)
    const magX = mag.x * Math.cos(pitch) + mag.z * Math.sin(pitch);
    const magY = mag.x * Math.sin(roll) * Math.sin(pitch) + mag.y * Math.cos(roll) - mag.z * Math.sin(roll) * Math.cos(pitch);
    const yaw = Math.atan2(-magY, magX);
    
    // Convert Euler to quaternion
    const cr = Math.cos(roll * 0.5);
    const sr = Math.sin(roll * 0.5);
    const cp = Math.cos(pitch * 0.5);
    const sp = Math.sin(pitch * 0.5);
    const cy = Math.cos(yaw * 0.5);
    const sy = Math.sin(yaw * 0.5);
    
    return {
      w: cr * cp * cy + sr * sp * sy,
      x: sr * cp * cy - cr * sp * sy,
      y: cr * sp * cy + sr * cp * sy,
      z: cr * cp * sy - sr * sp * cy,
    };
  };

  useEffect(() => {
    return () => {
      stop();
    };
  }, []);

  return {
    isActive,
    sensorData,
    start,
    stop,
    error,
  };
}