import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { validate, add, catalog, render } from '../skills/discendry/scripts/course.mjs';

const sample=()=>JSON.parse(readFileSync('examples/reading-data.json','utf8'));
function workspace(t){
  const dir=mkdtempSync(join(tmpdir(),'discendry-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const cli=(script,...args)=>spawnSync(process.execPath,['skills/discendry/scripts/'+script+'.mjs',...args],{encoding:'utf8'});

test('adding a course preserves the original and refuses a duplicate',t=>{
  const dir=workspace(t);
  add(dir,sample());add(dir,{...sample(),id:'two'});
  assert.throws(()=>add(dir,sample()),/EEXIST/);
  assert.deepEqual(catalog(dir),[sample(),{...sample(),id:'two'}]);
});
test('single-course export excludes other courses and refuses overwrite',t=>{
  const dir=workspace(t),out=join(dir,'share.html');
  add(dir,sample());add(dir,{...sample(),id:'two',title:'Private draft'});
  assert.equal(cli('course','build',dir,out,'reading-data').status,0);
  const page=readFileSync(out,'utf8');
  assert.match(page,/reading-data/);assert.doesNotMatch(page,/Private draft/);
  assert.notEqual(cli('course','build',dir,out).status,0);
  assert.notEqual(cli('course','build',dir,join(dir,'new.html'),'missing').status,0);
});
test('course content cannot break out of the data block',()=>{
  const c=sample();c.title='</script><img src=x onerror=alert(1)>$&';
  const html=render([c]);
  assert.doesNotMatch(html,/<img/);
  assert.ok(html.includes('\\u003c/script>\\u003cimg src=x onerror=alert(1)>$&'));
});
for(const [name,mutate] of [
 ['duplicate lesson',c=>c.lessons.push(c.lessons[0])],
 ['invalid ID',c=>c.id='../private'],
 ['answer out of range',c=>c.lessons[0].questions[0].answer=7],
 ['unsafe URL',c=>c.lessons[0].sources[0].url='javascript:alert(1)'],
 ['private field',c=>c.lessons[0].teacherNotes='private'],
 ['missing evidence',c=>c.lessons[0].evidence='']
])test('rejects '+name,()=>{const c=sample();mutate(c);assert.throws(()=>validate(c))});
test('Sprint 0 importer rejects staff material at a student path',t=>{
  const dir=workspace(t),guide=join(dir,'04-student-guides/sprint-00-orientation');
  mkdirSync(guide,{recursive:true});
  writeFileSync(join(guide,'sprint-00.student-guide.md'),'---\naudience: staff\nsprint: S0\n---\n# Staff');
  const result=cli('import','sprint0',dir,join(dir,'courses'));
  assert.match(result.stderr,/Expected Sprint 0 student material/);
});
test('refresh preserves the preview path and refuses single exports',t=>{
  const dir=workspace(t),preview=join(dir,'index.html'),single=join(dir,'share.html');
  add(dir,sample());
  assert.equal(cli('course','build',dir,preview).status,0);
  assert.equal(cli('course','build',dir,single,'reading-data').status,0);
  add(dir,{...sample(),id:'private-two'});
  assert.equal(cli('course','refresh',dir,preview).status,0);
  assert.match(readFileSync(preview,'utf8'),/private-two/);
  assert.notEqual(cli('course','refresh',dir,single).status,0);
  assert.doesNotMatch(readFileSync(single,'utf8'),/private-two/);
});

test('guided delivery is opt-in and preserves the portable lesson format', () => {
  const c = sample();
  assert.throws(() => validate({ ...c, format: 'invalid' }), /Invalid course format/);
  assert.throws(() => validate({ ...c, id: 'pip-academy', format: 'guided' }), /Invalid course format/);
  const guided = { ...c, format: 'guided' };
  assert.deepEqual(validate(guided).lessons, c.lessons);
  assert.match(render([guided]), /"format":"guided"/);
});
