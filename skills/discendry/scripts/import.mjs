import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { add } from './course.mjs';

function file(root, name) {
  let target = resolve(root);
  for (const part of name.split('/')) {
    target = join(target,part);
    if (lstatSync(target).isSymbolicLink()) throw new Error('Refusing symlink '+name);
  }
  return readFileSync(target,'utf8');
}
function pip(root) {
  const modules = readdirSync(root).filter(n=>n.endsWith('.json')).map(n=>JSON.parse(file(root,n)));
  const lessons = modules.sort((a,b)=>a.order-b.order).map(m=>({
    id:m.id, title:m.title, goal:m.objectives.join(' • '),
    body:m.sections.map(s=>['## '+s.heading,...s.body,...(s.list||[]).map(x=>'• '+x),s.aside?.text].filter(Boolean).join('\n\n')).join('\n\n'),
    practice:'Apply one idea from this lesson to a decision about your computer. Explain your choice and one trade-off.',
    evidence:'State the decision, cite a lesson source and explain what would change your choice.',
    questions:m.check.questions.map(({ask,options,answer,why})=>({ask,options,answer,why})),
    sources:m.sources.map(({title,url})=>({title,url}))
  }));
  return {version:1,id:'pip-academy',title:'Pip Academy',summary:'Learn how local AI works and when to use it.',lessons};
}

const labs = ['1-setup-verification-WEB','1-setup-verification-MOB','1-terminal-scavenger-hunt',
  '2-cli-deep-dive','2-git-basics-WEB','2-git-basics-MOB','3-team-repo','3-merge-conflict',
  'ST1-hello-world-WEB','ST1-hello-world-MOB','ST1-team-gallery'];
function sprint(root) {
  const files = ['04-student-guides/sprint-00-orientation/sprint-00.student-guide.md',
    ...labs.map(l=>'06-labs/LAB-S0.'+l+'/README.md'),'11-projects/PROJ-S0-hello-world/BRIEF.md'];
  const lessons=files.map(name=>{
    const raw=file(root,name).replaceAll('\r\n','\n');
    const match=raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!match) throw new Error('Missing front matter '+name);
    const [,meta,body]=match;
    const audience=meta.split('\n').filter(x=>/^audience\s*:/.test(x));
    if (audience.length!==1 || audience[0]!=='audience: student' || !/^sprint: S0$/m.test(meta))
      throw new Error('Expected Sprint 0 student material in '+name);
    const title=body.match(/^# (.+)$/m)?.[1];
    return {id:meta.match(/^id: (.+)$/m)[1].toLowerCase().replace(/\./g,'-'),title,
      goal:'Sprint 0 · '+meta.match(/^track: (.+)$/m)[1]+' · '+title,
      body:body.replace(/^# .+$/m,'').trim(),practice:'Follow the student instructions for your track. Observe the AI rules in this activity.',
      evidence:'Demonstrate your result and explain each step independently. Check the original brief for submission requirements.',
      sources:[{title:name}],questions:[]};
  });
  return {version:1,id:'codewithmike-s0',title:'CodeWithMike Academy',summary:'Sprint 0 student readings • Choose Web or Mobile labs alongside shared activities. Starter files are separate.',lessons};
}
const [kind,root,out]=process.argv.slice(2);
if (!['pip','sprint0'].includes(kind) || !out) throw new Error('Use pip MODULES_DIR OUTPUT_DIR or sprint0 CURRICULUM_ROOT OUTPUT_DIR');
add(out,kind==='pip'?pip(root):sprint(root));
