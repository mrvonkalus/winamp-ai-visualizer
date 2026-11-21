import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

describe('Test Meta-Properties', () => {
  it('should ensure all test cases have assertions', () => {
    const testsDir = join(__dirname);
    const testFiles = readdirSync(testsDir).filter(f => f.endsWith('.test.ts'));
    
    const violations: string[] = [];
    
    for (const file of testFiles) {
      if (file === 'meta.test.ts') continue; // Skip self
      
      const content = readFileSync(join(testsDir, file), 'utf-8');
      
      // Find all test blocks
      // Match: it('...', () => { ... })  OR  it('...', async () => { ... })
      const testBlockRegex = /(?:it|test)\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*(?:async\s*)?\(\s*\)\s*=>\s*\{/g;
      
      let match;
      const testRanges: Array<{ name: string; start: number; end: number }> = [];
      
      while ((match = testBlockRegex.exec(content)) !== null) {
        const testName = match[1];
        const testStart = match.index + match[0].length;
        
        // Find matching closing brace
        let depth = 1;
        let pos = testStart;
        while (pos < content.length && depth > 0) {
          if (content[pos] === '{') depth++;
          if (content[pos] === '}') depth--;
          pos++;
        }
        
        testRanges.push({ name: testName, start: testStart, end: pos - 1 });
      }
      
      // Check each test body for assertions
      for (const range of testRanges) {
        const testBody = content.substring(range.start, range.end);
        
        // Check if test body contains expect( or fc.assert(
        const hasExpect = /expect\s*\(/.test(testBody);
        const hasFcAssert = /fc\.assert\s*\(/.test(testBody);
        
        if (!hasExpect && !hasFcAssert) {
          violations.push(`${file}: "${range.name}"`);
        }
      }
    }
    
    if (violations.length > 0) {
      throw new Error(
        `Found ${violations.length} test(s) without assertions:\n` +
        violations.map(v => `  - ${v}`).join('\n')
      );
    }
    
    expect(violations).toHaveLength(0);
  });
});
