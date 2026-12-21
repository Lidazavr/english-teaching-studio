'use strict';
/* Local path matching only. No network access; callers remain within the selected directory. */
(() => {
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[–—−]/g,'-').replace(/[’‘]/g,"'");
const compact=s=>norm(s).replace(/[\p{P}\p{Z}\s_]+/gu,'');
const stripPrefix=s=>norm(s).replace(/^\s*\d+[. _-]+\s*/,'').trim();
const nameOf=p=>p.split('/').at(-1), ext=p=>norm(nameOf(p).split('.').at(-1));
const under=(p,prefix)=>!prefix||p.startsWith(prefix+'/');
const relative=(p,prefix)=>prefix?p.slice(prefix.length+1):p;
const normalizedPath=p=>p.split('/').map(compact).join('/');
const exactName=(a,b)=>ext(a)===ext(b)&&compact(nameOf(a))===compact(nameOf(b));
// Windows may hide known extensions: renaming "file" to "file.pdf" can produce
// "file.pdf.pdf". Collapse only repetitions of the same final extension for
// comparison; keep the original path untouched for reading and downloading.
function singleExtension(p){const parts=nameOf(p).split('.');if(parts.length<3||!parts.at(-1))return nameOf(p);const suffix=parts.at(-1);while(parts.length>2&&norm(parts.at(-2))===norm(suffix))parts.splice(-2,1);return parts.join('.');}
const extensionAlias=(a,b)=>ext(a)===ext(b)&&compact(singleExtension(a))===compact(singleExtension(b));
const softName=p=>{const n=singleExtension(p);return compact(stripPrefix(n.slice(0,n.lastIndexOf('.'))).replace(/\b(?:answer[ _-]*key|answers?|solutions?|l[öo]sungen|loesungen)\b/g,'key'))+'.'+ext(p)};
function gradeHint(s){const n=norm(s);let m=n.match(/\borange[\s_-]*line[\s_-]*0?([1-5])(?:\b|$)/);if(m)return +m[1]+4;m=n.match(/\b(?:klasse|grade|class|jahrgang)[\s_.-]*0?([5-9])\b/)||n.match(/\b0?([5-9])[\s_.-]*(?:klasse|grade|class|jahrgang)\b/);if(m)return +m[1];m=n.match(/^\s*0?([5-9])\s*[.]?\s*$/);return m?+m[1]:null;}
function unitInfo(s,book){const n=stripPrefix(s);const m=n.match(/^unit\s*0*(\d+)(?:\b|(?=[^0-9]))\s*[-:. ]*\s*(.*)$/i);if(m)return {number:+m[1],title:compact(m[2]),explicit:true};const title=compact(n);const u=book?.units?.find(u=>compact(u.title)===title);return u?{number:u.number,title,explicit:false}:null;}
const sectionKey=s=>compact(stripPrefix(s));
const categoryKey=s=>{const k=sectionKey(s);return ({arbeitsblatter:'worksheets',arbeitsblaetter:'worksheets',arbeitsblätter:'worksheets',bilder:'images',audioandvideo:'audiovideo',audioandvideos:'audiovideo',audioundvideo:'audiovideo',audio:'audiovideo',audios:'audiovideo',video:'audiovideo',videos:'audiovideo',vorbereitung:'preps',vorbereitungen:'preps'})[k]||k;};
function folderContext(p,book){const dirs=p.split('/').slice(0,-1);const ui=dirs.findIndex(s=>unitInfo(s,book));if(ui<0)return {unit:null,section:null,category:null,prefix:null};const unit=unitInfo(dirs[ui],book);const sects=new Set((book.units.find(u=>u.number===unit.number)?.sections||book.units[0]?.sections||[]).map(s=>sectionKey(s.name)));const si=dirs.findIndex((v,i)=>i>ui&&sects.has(sectionKey(v)));const cats=new Set(['preps','images','worksheets','audiovideo']);const ci=dirs.findIndex((v,i)=>i>ui&&cats.has(categoryKey(v)));
return {unit:unit.number,title:unit.title,section:si<0?null:sectionKey(dirs[si]),category:ci<0?null:categoryKey(dirs[ci]),prefix:dirs.slice(0,ui).join('/')};}
function scopesFor(paths,book,rootName,savedPrefix){const rootGrade=gradeHint(rootName), grade=book.grade;const groups=new Map();for(const p of paths){const c=folderContext(p,book);if(c.prefix===null)continue;const hints=[rootGrade,...c.prefix.split('/').map(gradeHint)].filter(Boolean);if(hints.some(h=>h!==grade))continue;const explicit=hints.includes(grade);let g=groups.get(c.prefix);if(!g){g={prefix:c.prefix,explicit,titleMatches:new Set(),count:0};groups.set(c.prefix,g);}g.count++;const u=book.units.find(u=>u.number===c.unit);if(c.title&&u&&c.title===compact(u.title))g.titleMatches.add(c.unit);}
// Prefer folders explicitly named for this class. With no label, use actual unit titles.
let choices=[...groups.values()];if(choices.some(g=>g.explicit))choices=choices.filter(g=>g.explicit);else if(choices.some(g=>g.titleMatches.size))choices=choices.filter(g=>g.titleMatches.size);
// A labelled class folder may contain flattened files rather than Unit directories.
if(!choices.length&&rootGrade===grade)choices=[{prefix:'',explicit:true,titleMatches:new Set(),count:paths.length}];
choices.sort((a,b)=>b.titleMatches.size-a.titleMatches.size||b.count-a.count||a.prefix.localeCompare(b.prefix));
// Never guess among multiple mirrors; allow one remembered class subfolder.
const preferred=choices.find(g=>g.prefix===savedPrefix);return {choices:choices.map(g=>({prefix:g.prefix,count:g.count})),prefix:preferred?preferred.prefix:choices.length===1?choices[0].prefix:null};}
function contextCompatible(actual,expected){return (actual.unit===null||actual.unit===expected.unit)&&(actual.section===null||actual.section===expected.section)&&(actual.category===null||actual.category===expected.category);}
function completeContext(a,b){return a.unit===b.unit&&a.section===b.section&&a.category===b.category&&b.unit!==null&&b.section!==null&&b.category!==null;}
function originalSpecific(n){const k=compact(stripPrefix(singleExtension(n).replace(/\.[^.]+$/,'')));return k.length>=12&&!/^((worksheet|solution|answers?|key|comic|screenshot|image|img|download|aufgabe|arbeitsblatt|v|final|edited|editable|a4|a5|2up|2xa5|copy|test|task)\d*)+$/.test(k);}
function mappedCandidates(saved,prefix,rows,book){if(!saved)return [];const s=String(saved).replaceAll('\\','/'), expected=normalizedPath(s);const c=folderContext(s,book);const tail=c.prefix===null?s:relative(s,c.prefix);const rel=normalizedPath(tail);return rows.filter(r=>r.path===s||r.path===(prefix?prefix+'/':'')+s||normalizedPath(r.rel)===expected||normalizedPath(r.rel)===rel).map(r=>r.path);}
function buildPlan(entries,paths,book,prefix,current={},portable=[]){const rows=paths.filter(p=>under(p,prefix)).map(path=>({path,rel:relative(path,prefix),ctx:folderContext(relative(path,prefix),book),name:nameOf(path),ext:ext(path),soft:softName(path)})).filter(r=>!String(r.ctx.prefix||'').split('/').map(gradeHint).filter(Boolean).some(g=>g!==book.grade));
const proposals=new Map(), statuses=new Map(), result=new Map();
const ectx=new Map(entries.map(e=>[e.path,folderContext(e.path,book)]));
for(const e of entries){const expected=ectx.get(e.path),matches=new Map(),add=(p,score)=>matches.set(p,Math.max(score,matches.get(p)||0));const explicit=mappedCandidates(current[e.path],prefix,rows,book);if(explicit.length===1&&ext(explicit[0])===ext(e.path))add(explicit[0],110);
const saved=[...new Set(portable.flatMap(m=>mappedCandidates(m[e.path],prefix,rows,book)))].filter(p=>ext(p)===ext(e.path));if(saved.length===1)add(saved[0],95);
const orig=e.originalName||'';const origUsed=orig&&entries.some(o=>o.path!==e.path&&completeContext(ectx.get(o.path),expected)&&o.originalName&&extensionAlias(o.originalName,orig));
for(const r of rows){if(r.ext!==ext(e.path))continue;const full=completeContext(r.ctx,expected),compatible=contextCompatible(r.ctx,expected);if(r.rel===e.path)add(r.path,105);else if(full&&exactName(r.name,e.path))add(r.path,100);else if(full&&extensionAlias(r.name,e.path))add(r.path,98);else if(full&&orig&&!origUsed&&exactName(r.name,orig))add(r.path,90);else if(full&&orig&&!origUsed&&extensionAlias(r.name,orig))add(r.path,88);else if(full&&r.soft===softName(e.path))add(r.path,80);else if(full&&orig&&!origUsed&&r.soft===softName(orig))add(r.path,75);else if(compatible&&exactName(r.name,e.path)&&originalSpecific(e.path))add(r.path,65);else if(compatible&&extensionAlias(r.name,e.path)&&originalSpecific(e.path))add(r.path,64);else if(compatible&&orig&&!origUsed&&originalSpecific(orig)&&exactName(r.name,orig))add(r.path,60);else if(compatible&&orig&&!origUsed&&originalSpecific(orig)&&extensionAlias(r.name,orig))add(r.path,59);else if(compatible&&originalSpecific(e.path)&&r.soft===softName(e.path))add(r.path,55);}
const ranked=[...matches].sort((a,b)=>b[1]-a[1]);proposals.set(e.path,ranked);if(!ranked.length)statuses.set(e.path,'missing');}
// Mutual unique best choices only. Never assign one local file automatically to multiple catalogue entries.
const contenders=new Map();for(const [p,a] of proposals){if(!a.length)continue;const score=a[0][1],best=a.filter(x=>x[1]===score);if(best.length!==1){statuses.set(p,'review');continue;}const [local]=best[0];if(!contenders.has(local))contenders.set(local,[]);contenders.get(local).push({p,score});}
for(const [local,items] of contenders){items.sort((a,b)=>b.score-a.score);if(items.length===1||items[0].score>items[1].score){result.set(items[0].p,local);statuses.set(items[0].p,'matched');for(const i of items.slice(1))statuses.set(i.p,'review');}else for(const i of items)statuses.set(i.p,'review');}
return {matches:result,statuses,proposals,paths:rows.map(r=>r.path)};}
window.ETS_CATALOG_MATCHER={scopesFor,buildPlan,folderContext,completeContext,contextCompatible,gradeHint,exactName,extensionAlias,softName,under,relative,ext};
})();
