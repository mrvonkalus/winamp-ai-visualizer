import type { SummonResult } from './schemas';
import { validateSummonResult } from './schemas';
import { offlineSummon } from './offline';
import './summoner.css';

export type SummonHandler = (prompt: string) => Promise<SummonResult>;

export class SummonerUI {
  private element?: HTMLElement;
  private handler?: SummonHandler;

  init(container: HTMLElement): void {
    
    const summoner = document.createElement('div');
    summoner.className = 'summoner';
    summoner.innerHTML = `
      <div class="summoner-content">
        <h2>🔮 Summon a Skin & Preset</h2>
        <input type="text" class="summoner-input" placeholder="e.g., green code rain, Edge cover" />
        <button class="summoner-btn">Summon</button>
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
  }

  private bindEvents(): void {
    const input = this.element!.querySelector('.summoner-input') as HTMLInputElement;
    const btn = this.element!.querySelector('.summoner-btn') as HTMLButtonElement;
    const status = this.element!.querySelector('.summoner-status') as HTMLElement;
    
    const summon = async () => {
      const prompt = input.value.trim();
      if (!prompt) return;
      
      btn.disabled = true;
      status.textContent = '⏳ Summoning...';
      status.className = 'summoner-status loading';
      
      try {
        let result: SummonResult;
        
        if (this.handler) {
          result = await this.handler(prompt);
        } else {
          // Fallback to offline
          result = offlineSummon(prompt);
        }
        
        if (!validateSummonResult(result)) {
          throw new Error('Invalid result format');
        }
        
        status.textContent = '✨ Summoned!';
        status.className = 'summoner-status success';
        
        // Dispatch event with result
        const event = new CustomEvent('summon', { detail: result });
        this.element!.dispatchEvent(event);
        
      } catch (err) {
        console.error('Summon error:', err);
        status.textContent = '❌ Summon failed: ' + (err as Error).message;
        status.className = 'summoner-status error';
      } finally {
        btn.disabled = false;
        setTimeout(() => {
          status.textContent = '';
          status.className = 'summoner-status';
        }, 3000);
      }
    };
    
    btn.addEventListener('click', summon);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        summon();
      }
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

  onSummon(handler: SummonHandler): void {
    this.handler = handler;
  }

  on(event: 'summon' | 'export' | 'import', handler: (detail?: any) => void): void {
    this.element?.addEventListener(event, ((e: CustomEvent) => {
      handler(e.detail);
    }) as EventListener);
  }
}
