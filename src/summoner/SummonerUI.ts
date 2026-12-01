import type { SummonResult } from './schemas';
import { validateSummonResult } from './schemas';
import { offlineSummon } from './offline';
import { makeDraggable } from '../player/drag';
import './summoner.css';

export type SummonHandler = (prompt: string) => Promise<SummonResult>;

export class SummonerUI {
  private element?: HTMLElement;
  private handler?: SummonHandler;
  private dragCleanup?: () => void;

  init(container: HTMLElement): void {
    
    const summoner = document.createElement('div');
    summoner.className = 'summoner';
    summoner.innerHTML = `
      <div class="summoner-header">
        <span>🔮 Summon</span>
      </div>
      <div class="summoner-content">
        <input type="text" class="summoner-input" placeholder="e.g., green code rain, Edge cover" />
        <button class="summoner-btn">Summon</button>
        <button class="undo-btn" style="display:none">Undo</button>
        <div class="summoner-status"></div>
        <div class="summoner-export">
          <button class="export-btn">Export Current</button>
          <button class="import-btn">Import JSON</button>
          <input type="file" class="import-input" accept="application/json,.json" style="display:none">
        </div>
      </div>
    `;
    
    container.appendChild(summoner);
    this.element = summoner;
    
    this.bindEvents();
    this.setupDragging();
  }

  private setupDragging(): void {
    const header = this.element?.querySelector('.summoner-header') as HTMLElement;
    if (header && this.element) {
      this.dragCleanup = makeDraggable(this.element, header);
    }
  }

  private bindEvents(): void {
    const input = this.element!.querySelector('.summoner-input') as HTMLInputElement;
    const btn = this.element!.querySelector('.summoner-btn') as HTMLButtonElement;
    const undoBtn = this.element!.querySelector('.undo-btn') as HTMLButtonElement;
    const status = this.element!.querySelector('.summoner-status') as HTMLElement;
    
    btn.addEventListener('click', () => {
      void this.requestSummon(input.value);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void this.requestSummon(input.value);
      }
    });

    undoBtn?.addEventListener('click', () => {
      this.element!.dispatchEvent(new CustomEvent('undo'));
      undoBtn.style.display = 'none';
    });
    
    // Export/Import
    const exportBtn = this.element!.querySelector('.export-btn');
    const importBtn = this.element!.querySelector('.import-btn');
    const importInput = this.element!.querySelector('.import-input') as HTMLInputElement;
    
    exportBtn?.addEventListener('click', () => {
      const event = new CustomEvent('export');
      this.element!.dispatchEvent(event);
    });
    
    importBtn?.addEventListener('click', () => {
      importInput.click();
    });
    
    importInput?.addEventListener('change', (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const json = JSON.parse(event.target!.result as string);
          if (!validateSummonResult(json)) {
            throw new Error('Invalid JSON format');
          }
          
          const importEvent = new CustomEvent('import', { detail: json });
          this.element!.dispatchEvent(importEvent);
          
          status.textContent = '✅ Imported!';
          status.className = 'summoner-status success';
          setTimeout(() => {
            status.textContent = '';
            status.className = 'summoner-status';
          }, 2000);
        } catch (err) {
          status.textContent = '❌ Import failed: ' + (err as Error).message;
          status.className = 'summoner-status error';
        }
      };
      reader.readAsText(file);
      
      // Reset input
      importInput.value = '';
    });
  }


  /**
   * Run the summon flow for a prompt and resolve with the result once the
   * 'summon' event has been dispatched (skin/preset applied by the app).
   * Never hangs: failures reject, empty prompts resolve without work.
   */
  async requestSummon(prompt: string): Promise<SummonResult | null> {
    const input = this.element?.querySelector('.summoner-input') as HTMLInputElement | null;
    const btn = this.element?.querySelector('.summoner-btn') as HTMLButtonElement | null;
    const status = this.element?.querySelector('.summoner-status') as HTMLElement | null;
    const text = prompt.trim();
    if (!this.element || !text) return null;

    if (input) input.value = text;
    if (btn) btn.disabled = true;
    if (status) {
      status.textContent = '⏳ Summoning...';
      status.className = 'summoner-status loading';
    }

    try {
      let result: SummonResult;
      if (this.handler) {
        result = await this.handler(text);
      } else {
        result = offlineSummon(text);
      }

      if (!validateSummonResult(result)) {
        throw new Error('Invalid result format');
      }

      if (status) {
        status.textContent = '✨ Summoned: ' + result.preset.name;
        status.className = 'summoner-status success';
      }

      // Show undo button
      const undoBtn = this.element.querySelector('.undo-btn') as HTMLButtonElement;
      if (undoBtn) {
        undoBtn.style.display = 'block';
      }

      this.element.dispatchEvent(new CustomEvent('summon', { detail: result }));
      return result;
    } catch (err) {
      console.error('Summon error:', err);
      if (status) {
        status.textContent = '❌ Summon failed: ' + (err as Error).message;
        status.className = 'summoner-status error';
      }
      throw err;
    } finally {
      if (btn) btn.disabled = false;
      setTimeout(() => {
        if (status) {
          status.textContent = '';
          status.className = 'summoner-status';
        }
      }, 3000);
    }
  }

  onSummon(handler: SummonHandler): void {
    this.handler = handler;
  }

  on(event: 'summon' | 'export' | 'import' | 'undo', handler: (detail?: any) => void): void {
    this.element?.addEventListener(event, ((e: CustomEvent) => {
      handler(e.detail);
    }) as EventListener);
  }

  destroy(): void {
    if (this.dragCleanup) {
      this.dragCleanup();
    }
  }
}
