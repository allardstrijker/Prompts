if(new URLSearchParams(location.search).get('controle')==='1'){
  const dialog=document.querySelector('#rapport');
  const status=dialog.querySelector('[role=status]');
  const container=dialog.querySelector('#rapportTekst');
  const input=dialog.querySelector('input'),filter=dialog.querySelector('select');
  dialog.addEventListener('close',()=>history.replaceState(null,'',location.pathname));
  dialog.showModal();
  function add(parent,tag,text){
    const node=document.createElement(tag);
    node.textContent=text;
    parent.append(node);
    return node;
  }
  async function loadReport(){
    const res=await fetch('ControleVoorbeelden.md');
    if(!res.ok)throw Error(res.status);
    const blocks=(await res.text()).split(/^~~~~~~~~~~~~(?:text)?\s*$/m);
    let parent=dialog.querySelector('#rapportIntro'),detail;
    blocks.forEach((block,i)=>{
      if(i%2){add(detail,'pre',block.trim());return}
      for(const row of block.split('\n').map(s=>s.trim()).filter(Boolean)){
        if(row.startsWith('# '))add(parent,'h1',row.slice(2));
        else if(row.startsWith('## ')){
          parent=add(container,'article','');
          add(parent,'h2',row.slice(3));
        }else if(row.startsWith('### ')){
          detail=add(parent,'details','');
          add(detail,'summary',row.slice(4));
        }else if(row.startsWith('**'))add(parent,'strong',row.slice(2,-2));
        else add(parent,'p',row);
      }
    });
    const data=[...container.children].map(node=>[node,[...node.children].filter(c=>c.tagName!=='DETAILS').map(c=>c.textContent).join(' ').toLowerCase()]);
    function update(){
      let n=0;
      for(const [node,text] of data){
        node.hidden=!text.includes(input.value.toLowerCase())||!text.includes(filter.value.toLowerCase());
        if(!node.hidden)n++;
      }
      status.textContent=n+' van '+data.length+' prompts';
    }
    input.oninput=filter.onchange=update;
    update();
  }
  loadReport().catch(()=>status.textContent='Het rapport kon niet worden geladen.');
}
