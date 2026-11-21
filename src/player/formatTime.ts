/**
 * Formats seconds as MM:SS or HH:MM:SS for durations >= 1 hour.
 * Returns '--:--' for NaN or Infinity.
 * 
 * This is a pure function suitable for unit testing.
 * 
 * @param seconds - Time in seconds
 * @returns Formatted time string
 */
export function formatTime(seconds: number): string {
  if (!isFinite(seconds) || isNaN(seconds)) {
    return '--:--';
  }
  
  const totalSeconds = Math.floor(Math.max(0, seconds));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  
  if (h > 0) {
    // HH:MM:SS format
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  } else {
    // MM:SS format
    return `${m}:${s.toString().padStart(2, '0')}`;
  }
}
