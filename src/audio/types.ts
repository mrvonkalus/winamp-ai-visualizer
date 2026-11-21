export type AudioSource = 'file' | 'mic' | 'tone';

export interface Track {
  id: string;
  name: string;
  duration: number;
  file?: File;
  source: AudioSource;
}

export interface AudioBands {
  bass: number;
  mid: number;
  treble: number;
}

export type AudioEvent = 'play' | 'pause' | 'stop' | 'timeupdate' | 'ended' | 'trackchange';
export type AudioEventHandler = () => void;
