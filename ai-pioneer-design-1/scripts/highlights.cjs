'use strict';

// Mark exact passages in the source before HTML escaping. Never append a second copy of a quote.
function markdownHighlights(data) {
  const highlights=[];
  function parse(text,section,paragraph) {
    const add=(type,quote,extra={})=>highlights.push({section,paragraph,type,quote,...extra});
    if(/^>/.test(text)){
      const rows=text.split('\n');
      if(rows.length>2||rows.some(l=>!/^> [^>]/.test(l)||!l.slice(2).trim()||l.includes('**')))
        throw Error('独立金句用一至两行，每行以 > 和空格开头，不要嵌套加粗。');
      const quote=rows.map(l=>l.slice(2)).join('\n');
      add('display',quote);
      return quote;
    }
    const chunks=text.split('**');
    if(chunks.length%2===0)throw Error('段内加粗的 ** 必须成对。');
    let plain='';
    chunks.forEach((s,i)=>{
      if(i%2){
        if(!s.trim()||s.includes('\n'))throw Error('加粗内容应在同一行内且不能为空。');
        add('inline',s,{offset:plain.length});
      }
      plain+=s;
    });
    return plain;
  }
  const apply=(group,id)=>group.map((p,i)=>parse(p,id,i+1));
  data.intro=apply(data.intro,'intro');
  data.sections.forEach((s,i)=>{s.paragraphs=apply(s.paragraphs,i+1);});
  data.conclusion=apply(data.conclusion,'conclusion');
  if(highlights.length)data.highlights=highlights;
  return data;
}

function compileHighlights(data) {
  const groups=new Map([['intro',data.intro],...data.sections.map((s,i)=>[i+1,s.paragraphs]),['conclusion',data.conclusion]]);
  const ranges=new Map([...groups].map(([id,ps])=>[id,ps.map(()=>[])]));
  const names=new Set([data.person?.name,...(data.speakers||[])].filter(Boolean));
  for(const s of data.sections)for(const t of s.turns||[])names.add(t[1]);
  const prefixOf=text=>text.includes('　')&&names.has(text.split('　',1)[0])?text.split('　',1)[0]+'　':'';
  const marks=data.highlights===undefined?[]:data.highlights;
  if(!Array.isArray(marks))throw Error('highlights 应为数组。');
  for(const h of marks){
    const ps=groups.get(h?.section);
    const error=msg=>{throw Error('金句 '+String(h?.section||'')+'「'+String(h?.quote||'').slice(0,28)+'」'+msg);};
    if(!ps||!(['inline','display'].includes(h.type)||(h.type==='accent'&&h.section==='intro'))||typeof h.quote!=='string'||!h.quote.trim())
      error('需要有效的 section、type 和原文 quote。');
    const {quote:q,breakAfter:br,paragraph,offset}=h;
    const block=h.type==='display';
    if(br!==undefined && (typeof br!=='string'||!block||!q.startsWith(br)||br===q||q.includes('\n')))error('breakAfter 应为独立金句要换行的原文前缀。');
    if(!block&&/[\r\n]/.test(q))error('行内加粗不能跨行。');
    if(paragraph!==undefined&&(!Number.isInteger(paragraph)||paragraph<1||paragraph>ps.length))error('paragraph 从 1 开始。');
    if(offset!==undefined&&(!Number.isInteger(offset)||offset<0||!paragraph))error('offset 需要段号与非负位置。');
    const hits=[];
    ps.forEach((p,i)=>{
      if(paragraph&&i!==paragraph-1)return;
      for(let j=p.indexOf(q);j!==-1;j=p.indexOf(q,j+1)){
        if(offset===undefined||offset===j)hits.push({i,start:j,end:j+q.length});
      }
      // A deliberate break may join two adjacent short paragraphs, never skip intervening text.
      if(br&&p===br&&ps[i+1]===q.slice(br.length)&&!offset)hits.push({i,start:0,end:p.length,pair:true});
    });
    if(hits.length!==1)error(hits.length?'有多处匹配，请指定 paragraph 和 offset。':'没有匹配到原文，请核对标点和段号。');
    const r=hits[0],rows=ranges.get(h.section);
    if(r.pair && prefixOf(ps[r.i+1]))error('不能跨说话人合并金句。');
    const turns=data.sections[h.section-1]?.turns;
    if(turns && (h.speaker||h.start) && !turns.some(([time,name,...text])=>
      (!h.start||time===h.start)&&(!h.speaker||name===h.speaker)&&text.join('').includes(q)))
      error('请核对说话人、时间码和该次发言的原文。');
    rows[r.i].push({...r,block,type:h.type,quote:q,br});
    if(r.pair)rows[r.i+1].push({start:0,end:ps[r.i+1].length,skip:true});
  }
  const checks=[];
  for(const rows of ranges.values())for(const row of rows){
    row.sort((a,b)=>a.start-b.start);
    for(const [i,r] of row.entries()){
      if(i && row[i-1].end>r.start)throw Error('金句范围重叠，请删去重复标记。');
      if(!r.skip)checks.push({type:r.type,quote:r.quote});
    }
  }
  function render(section,escape){
    const rows=ranges.get(section),out=[];
    const normal=html=>'<p style="margin:12px 0">'+html+'</p>';
    groups.get(section).forEach((text,i)=>{
      const row=rows[i];
      if(row[0]?.skip)return;
      const prefix=prefixOf(text),who=prefix.slice(0,-1);
      let pos=prefix.length,html='';
      if(prefix){
        const color=who===data.person?.name?' style="color:#D93D28"':'';
        html='<strong'+color+'>'+escape(prefix)+'</strong>';
      }
      for(const r of row){
        if(r.start<pos)throw Error('金句与发言者姓名重叠，请只标记发言内容。');
        html+=escape(text.slice(pos,r.start));
        if(r.block){
          const speaker=prefix&&r.start===prefix.length?
            '<strong style="font:bold 15px Arial,sans-serif;color:'+(who===data.person?.name?'#D93D28':'#151515')+'">'+escape(prefix)+'</strong>':'';
          if(html&&!speaker)out.push(normal(html));
          const value=r.br?r.br+'\n'+r.quote.slice(r.br.length):r.quote;
          out.push('<p style="margin:19px 0;color:#D93D28;font:bold 20px SimSun,&quot;Songti SC&quot;,serif;line-height:1.55;letter-spacing:0">'+speaker+escape(value)+'</p>');
          html='';
        }else{
          const styles=[];
          if(r.type==='accent')styles.push('color:#D93D28');
          if(section==='intro'&&[...r.quote].length<=10)styles.push('display:inline-block');
          html+='<strong'+(styles.length?' style="'+styles.join(';')+'"':'')+'>'+escape(r.quote)+'</strong>';
        }
        pos=r.end;
      }
      html+=escape(text.slice(pos));
      if(html){
        const isLead=section==='intro'&&i===0&&text==='HIGHLIGHTS'&&!row.length;
        if(isLead)return; // The heading is placed above the card by opening().
        else if(prefix&&i&&who!==data.person?.name&&html.startsWith('<strong>'))out.push('<p style="margin:20px 0">'+html+'</p>');
        else out.push(normal(html));
      }
    });
    return out.join('');
  }
  return {checks,render};
}
module.exports={compileHighlights,markdownHighlights};
