// Generates .claude/skills/<name>/SKILL.md for the studio's own skills from studio-skills.spec.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { skills } from './studio-skills.spec.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const yamlStr = (s) => JSON.stringify(s); // JSON strings are valid YAML scalars
for (const s of skills) {
  const title = s.name.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  const md = `---
name: ${s.name}
description: ${yamlStr(s.description)}
---

<!-- Generated from scripts/dev/studio-skills.spec.mjs — edit the spec, then run node scripts/dev/gen-studio-skills.mjs -->

# ${title} (studio skill)

**When to use:** ${s.when}

**Inputs needed:** ${s.inputs}

**Related skills:** ${s.related}

## Workflow
${s.workflow.map((w, i) => `${i + 1}. ${w}`).join('\n')}
${s.extra ? `\n${s.extra}\n` : ''}
## Outputs
${s.outputs}

## Testing & review
${s.tests}

## Needs Creative Director approval
${s.approvals}

## Failure handling
${s.failure}
`;
  const dir = path.join(root, '.claude', 'skills', s.name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'SKILL.md'), md);
  fs.writeFileSync(path.join(dir, '.studio-skill'), 'origin: studio (generated)\n');
}
console.log(`generated ${skills.length} studio skills`);
