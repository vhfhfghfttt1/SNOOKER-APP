import { SensorData } from '../domain/types';

export class SimulationPlayer {
  private currentIndex = 0;
  private playing = false;
  private interval?: NodeJS.Timeout;
  private startTime = 0;
  
  constructor(
    private data: any[],
    private onDataPoint: (data: SensorData) => void,
    private playbackSpeed = 1.0
  ) {}

  start(): void {
    if (this.playing || this.data.length === 0) return;
    
    this.playing = true;
    this.currentIndex = 0;
    this.startTime = Date.now();
    
    const baseInterval = 20; // 50Hz base rate
    const intervalMs = baseInterval / this.playbackSpeed;
    
    this.interval = setInterval(() => {
      if (this.currentIndex >= this.data.length) {
        this.stop();
        return;
      }
      
      const rawDataPoint = this.data[this.currentIndex];
      const currentTime = Date.now();
      
      // Convert simulation data to SensorData format
      const sensorData: SensorData = {
        timestamp: currentTime,
        acceleration: rawDataPoint.acceleration,
        gyroscope: rawDataPoint.gyroscope,
        magnetometer: rawDataPoint.magnetometer,
        quaternion: rawDataPoint.quaternion,
      };
      
      this.onDataPoint(sensorData);
      this.currentIndex++;
    }, intervalMs);
  }

  stop(): void {
    this.playing = false;
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = undefined;
    }
  }

  reset(): void {
    this.stop();
    this.currentIndex = 0;
  }

  setPlaybackSpeed(speed: number): void {
    this.playbackSpeed = Math.max(0.1, Math.min(5.0, speed));
    
    if (this.playing) {
      this.stop();
      this.start();
    }
  }

  isPlaying(): boolean {
    return this.playing;
  }

  getProgress(): number {
    return this.data.length > 0 ? this.currentIndex / this.data.length : 0;
  }

  getCurrentIndex(): number {
    return this.currentIndex;
  }

  getTotalSamples(): number {
    return this.data.length;
  }

  jumpToIndex(index: number): void {
    this.currentIndex = Math.max(0, Math.min(this.data.length - 1, index));
  }

  jumpToTime(timeMs: number): void {
    // Find the closest sample to the target time
    let closestIndex = 0;
    let minDiff = Infinity;
    
    for (let i = 0; i < this.data.length; i++) {
      const diff = Math.abs(this.data[i].timestamp - timeMs);
      if (diff < minDiff) {
        minDiff = diff;
        closestIndex = i;
      }
    }
    
    this.jumpToIndex(closestIndex);
  }

  static createFromJSON(jsonData: any[], onDataPoint: (data: SensorData) => void): SimulationPlayer {
    return new SimulationPlayer(jsonData, onDataPoint);
  }

  static async loadFromFile(filePath: string, onDataPoint: (data: SensorData) => void): Promise<SimulationPlayer> {
    try {
      // In a real implementation, this would load from the file system
      // For now, we'll use the embedded sample data
      const sampleData = require('../../data/samples-sim.json');
      return new SimulationPlayer(sampleData.perfectStroke, onDataPoint);
    } catch (error) {
      console.error('Error loading simulation file:', error);
      throw new Error('Failed to load simulation data');
    }
  }
}