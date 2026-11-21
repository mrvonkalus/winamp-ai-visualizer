/**
 * Maps linear FFT bins to log-spaced frequency bins with adaptive dB scaling.
 * This is a PURE function with no side effects, suitable for unit testing.
 * 
 * @param fftDb - Float32Array of dB values from AnalyserNode.getFloatFrequencyData()
 * @param sampleRate - Audio context sample rate (e.g., 44100 or 48000)
 * @param outLen - Desired output length (e.g., 256 or 512)
 * @param minHz - Minimum frequency to map (default 30 Hz)
 * @param maxHz - Maximum frequency to map (default 16000 Hz)
 * @returns Uint8Array of 0..255 values representing log-spaced frequency energy
 */
export function mapFFTLogScale(
  fftDb: Float32Array,
  sampleRate: number,
  outLen: number,
  minHz = 30,
  maxHz = 16000
): Uint8Array {
  const output = new Uint8Array(outLen);
  
  // Handle edge cases
  if (fftDb.length === 0 || outLen === 0 || sampleRate <= 0) {
    return output; // All zeros
  }
  
  // Nyquist frequency (max representable frequency)
  const nyquist = sampleRate / 2;
  const hzPerBin = nyquist / fftDb.length;
  
  // Clamp frequency range
  const actualMinHz = Math.max(1, Math.min(minHz, nyquist));
  const actualMaxHz = Math.max(actualMinHz + 1, Math.min(maxHz, nyquist));
  
  // Log frequency scale
  const logMin = Math.log(actualMinHz);
  const logMax = Math.log(actualMaxHz);
  const logRange = logMax - logMin;
  
  // Find adaptive floor and ceiling from input data
  let minDb = 0;
  let maxDb = -100;
  for (let i = 0; i < fftDb.length; i++) {
    const val = fftDb[i];
    if (isFinite(val)) {
      minDb = Math.min(minDb, val);
      maxDb = Math.max(maxDb, val);
    }
  }
  
  // Use reasonable defaults if data is all invalid
  if (!isFinite(minDb)) minDb = -100;
  if (!isFinite(maxDb)) maxDb = -20;
  
  // Adaptive range with some headroom
  const floorDb = Math.max(-100, minDb - 10);
  const ceilingDb = Math.min(0, maxDb + 10);
  const dbRange = ceilingDb - floorDb;
  
  if (dbRange <= 0) {
    // No dynamic range, return zeros
    return output;
  }
  
  // Map each output bin to a log-spaced frequency
  for (let i = 0; i < outLen; i++) {
    // Log-spaced frequency for this output bin
    const t = i / (outLen - 1 || 1); // 0..1
    const logHz = logMin + t * logRange;
    const hz = Math.exp(logHz);
    
    // Find corresponding input bin
    const binFloat = hz / hzPerBin;
    const binLow = Math.floor(binFloat);
    const binHigh = Math.ceil(binFloat);
    
    // Interpolate between bins
    let dbValue = -100;
    if (binLow >= 0 && binLow < fftDb.length) {
      const valLow = fftDb[binLow];
      if (binHigh >= 0 && binHigh < fftDb.length && binHigh !== binLow) {
        const valHigh = fftDb[binHigh];
        const frac = binFloat - binLow;
        // Handle NaN/Infinity gracefully
        const safeLow = isFinite(valLow) ? valLow : -100;
        const safeHigh = isFinite(valHigh) ? valHigh : -100;
        dbValue = safeLow + (safeHigh - safeLow) * frac;
      } else {
        dbValue = isFinite(valLow) ? valLow : -100;
      }
    }
    
    // Map dB to 0..255
    const normalized = (dbValue - floorDb) / dbRange;
    const clamped = Math.max(0, Math.min(1, normalized));
    output[i] = Math.floor(clamped * 255);
  }
  
  return output;
}

/**
 * Temporal smoothing helper: blends new FFT data with previous frame.
 * Call this on the output of mapFFTLogScale to reduce flicker.
 * 
 * @param current - Current frame's mapped FFT
 * @param previous - Previous frame's mapped FFT (same length)
 * @param alpha - Smoothing factor 0..1 (0 = all previous, 1 = all current)
 * @returns New Uint8Array with smoothed values
 */
export function smoothFFT(
  current: Uint8Array,
  previous: Uint8Array | null,
  alpha: number
): Uint8Array {
  if (!previous || previous.length !== current.length) {
    // First frame or length mismatch, return current
    return new Uint8Array(current);
  }
  
  const smoothed = new Uint8Array(current.length);
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  
  for (let i = 0; i < current.length; i++) {
    smoothed[i] = Math.floor(
      previous[i] * (1 - clampedAlpha) + current[i] * clampedAlpha
    );
  }
  
  return smoothed;
}
