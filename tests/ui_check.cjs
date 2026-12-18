const fs=require('fs'),assert=require('assert');
const html=fs.readFileSync('dist/Counterline.html','utf8');
const items=new Map(),bind=(id,item)=>{items.set(id,item);return item}
class StubElement{
 constructor(tag){this.tagName=tag;this.children=[];this.value='';this.textContent='';this.style={};this.hidden=false;this.classList={toggle:()=>{},add:()=>{},remove:()=>{}}}
 set id(id){this._id=id;items.set(id,this)}
 get id(){return this._id}
 set innerHTML(v){this._inner=v;this.children=[];loadtags(v)}
 get innerHTML(){return this._inner}
 append(...els){for(let el of els){this.children.push(el);if(this.tagName==='select'&&this.children.length===1)this.value=el.value}}
 replaceChildren(){this.children=[]}
 setAttribute(n,v){this[n]=v}
 remove(){}
 click(){if(this.onclick)this.onclick()}
}
function loadtags(s){for(let [_,tag,id] of s.matchAll(/<(\w+)[^<>]*?\sid="([^"]+)"[^<>]*>/g))bind(id,new StubElement(tag))}
loadtags(html.split('<script>')[0]);
let document={createElement:t=>new StubElement(t),getElementById:t=>{if(!items.has(t))throw Error('Missing id '+t);return items.get(t)},body:new StubElement('body')};
let window={addEventListener:()=>{}},matchMedia=()=>({matches:false,addEventListener:()=>{}}),cancelAnimationFrame=()=>{};
let code=html.split('<script>')[1].split('</script>')[0];
eval(code+`
console.log('notice', $('notice').textContent, 'total', $('pool').textContent);
assert.equal(pool.length,1054);
assert.equal($('recipe0').textContent,'Original pairing');
assert($('roll1').innerHTML.includes('rect'));
let old=pair[1];
$('star1').click();$('voteB').click();assert.equal(pair[0].id,old.id);$('undo').click();assert.equal(choices.length,0);
$('pins0').children[0].click();$('pins0').children.at(-1).click();
assert.deepEqual([...locks.keys()],[0,3]);assert.equal(pool.length,620);
$('clearPins').click();assert.equal(locks.size,0);
$('map').children.find(q=>q.tagName==="button"&&q.disabled===false).click();assert.equal(choices.length,0);
$('pass').click();$('orig').click();assert.equal(pair[1].id,original.id);
let dumps=[];download=(data,type,name)=>dumps.push({data,type,name});
$('session').click();$('line0').click();$('duet1').click();
assert.equal(JSON.parse(dumps[0].data).saved.length,1);assert.equal(readMIDI(dumps[1].data.buffer).tracks.length,1);
assert.equal(readMIDI(dumps[2].data.buffer).tracks.length,2);
(async()=>{await loadFile(1,{name:'example.mid',arrayBuffer:()=>Promise.resolve(dumps[2].data.buffer)});$('ch1').value=1;
$('apply').click();assert.equal(partInfo[1].file,'example.mid');assert.equal(choices.length,0);assert.equal(stash.length,0);
$('start0').value=37;$('apply').click();assert($('notice').textContent.includes('silent'));
$('reset').click();assert.equal(pool.length,1054);assert.equal($('notice').textContent,'');console.log('state and event tests passed')})()
`)
