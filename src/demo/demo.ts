import { builtInPresets } from '../viz/presets';

export interface DemoStep {
  at: number; // milliseconds from demo start
  action: 'tone' | 'preset' | 'summon' | 'end';
  prompt?: string;
  presetIndex?: number;
  caption: string;
}

export function demoTimeline(): DemoStep[] {
  const steps: DemoStep[] = [];
  let t = 0;

  // Start with test tone
  steps.push({ at: t, action: 'tone', caption: 'Test Tone' });
  t += 1000;

  // Cycle through all built-in presets (~6s each)
  builtInPresets.forEach((preset, presetIndex) => {
    steps.push({ at: t, action: 'preset', presetIndex, caption: `Preset: ${preset.name}` });
    t += 6000;
  });

  // Summon "ice cathedral"
  steps.push({ at: t, action: 'summon', prompt: 'ice cathedral', caption: 'AI: ice cathedral' });
  t += 8000;

  // Summon "blood red hades vault"
  steps.push({ at: t, action: 'summon', prompt: 'blood red hades vault', caption: 'AI: blood red hades vault' });
  t += 8000;

  // End
  steps.push({ at: t, action: 'end', caption: 'Demo complete' });

  return steps;
}

interface AppHooks {
  startTone: () => void;
  setPreset: (index: number) => void;
  summon: (prompt: string) => Promise<void>;
}

export function runDemo(hooks: AppHooks): void {
  const timeline = demoTimeline();
  const startTime = Date.now();

  // Hide cursor during demo
  document.body.style.cursor = 'none';

  // Create caption bar
  const captionBar = document.createElement('div');
  captionBar.style.cssText = `
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: var(--skin-background, #000);
    color: var(--skin-text, #00ff00);
    padding: 10px 30px;
    font-family: monospace;
    font-size: 18px;
    border: 2px solid var(--skin-primary, #00ff00);
    text-shadow: 0 0 6px var(--skin-primary, #00ff00);
    z-index: 10000;
  `;
  document.body.appendChild(captionBar);

  let currentStepIndex = 0;

  function executeStep(step: DemoStep): void {
    captionBar.textContent = step.caption;

    if (step.action === 'tone') {
      hooks.startTone();
    } else if (step.action === 'preset' && step.presetIndex !== undefined) {
      hooks.setPreset(step.presetIndex);
    } else if (step.action === 'summon' && step.prompt) {
      void hooks.summon(step.prompt);
    } else if (step.action === 'end') {
      document.body.style.cursor = '';
      setTimeout(() => {
        document.body.removeChild(captionBar);
      }, 2000);
    }
  }

  function scheduleNext(): void {
    if (currentStepIndex >= timeline.length) return;

    const step = timeline[currentStepIndex];
    const elapsed = Date.now() - startTime;
    const delay = Math.max(0, step.at - elapsed);

    setTimeout(() => {
      executeStep(step);
      currentStepIndex++;
      scheduleNext();
    }, delay);
  }

  scheduleNext();
}
