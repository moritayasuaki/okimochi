import {esc,linkText} from './duality.js'
import {reflection,finalize} from './engine.js'
import {saveFile} from './download.js'
import {snapshot,packet,assessment,checkTrial} from './task.js'
import {targetTypes} from './targets.js'

const $=id=>document.getElementById(id)
const box=value=>esc(value??'').replaceAll('"','&quot;')
const input=(id,label,value='',hint='',limit=100)=>`<label class="loop-field">${label}
  <input id="${id}" autocomplete="off" maxlength="${limit}" value="${box(value)}" placeholder="${box(hint)}"></label>`
const memo=(id,label,value='',hint='')=>`<label class="loop-field">${label}
  <textarea id="${id}" maxlength="1000" rows="2" dir="auto" autocomplete="off" placeholder="${box(hint)}">${esc(value)}</textarea></label>`
const check=(id,label)=>`<label class="loop-check"><input type="checkbox" id="${id}" autocomplete="off">${label}</label>`
const read=id=>$(id).value.trim()
const back='<button class="outline" id="loop-back">Back</button>'
const warning='<small class="loop-error" role="alert" id="loop-error"></small>'
const showError=message=>{$('loop-error').textContent=message;$('loop-error').scrollIntoView({block:'nearest'})}
const shortTime=t=>new Date(t).toLocaleDateString()
const workspace=r=>r.workspace??={}
const taskRows=history=>history.flatMap(r=>(r.workspace?.tasks||[]).map(task=>({r,task})))
const summaryOf=w=>[w.where,w.context?.scene,w.context?.object,w.choice?.unsure?'Unsure':w.action].filter(Boolean).join(' · ')

export function feedbackLoop({modal,close,copy,toast,save,persist,renderHistory,history,showReport,choose}){
  let pending
  const trials=task=>history().filter(r=>r.workspace?.trial?.taskId===task.id).reverse()
  const board=()=>{close();location.hash='sessions';renderHistory()}
  const open=(title,html)=>modal(title,`<div class="loop">${html}</div>`)
  const store=()=>{const saved=persist();renderHistory();return saved}

  function annotate(r,w,done){
    const index=r.windows.indexOf(w)
    const item=r.workspace.annotations?.[index]||{}
    open('Developer hypothesis',`<div class="loop-evidence">
      <small>Participant submission · Read only</small>
      <b>${esc(summaryOf(w))}</b><p>${esc(linkText(w).join(' ↔ '))}</p>
      ${w.note?`<p dir="auto">${esc(w.note)}</p>`:''}
      ${w.transcript?`<p dir="auto">${esc(w.transcript)}</p>`:''}</div>
      <p>Keep your interpretation separate. These fields appear in the selected AI task preview and stay out of participant reports.</p>
      ${input('author','Developer or team',item.author||'Developer')}
      ${memo('hypothesis','Hypothesis',item.hypothesis,'What might explain this moment?')}
      ${memo('proposal','Proposed change',item.proposal,'What would you try or protect?')}
      <div class="actions">${back}<button class="primary" id="save-annotation">Save hypothesis</button></div>`)
    $('loop-back').onclick=done
    $('save-annotation').onclick=()=>{
      const all=r.workspace.annotations??={}
      const author=read('author')||'Developer',hypothesis=read('hypothesis'),proposal=read('proposal')
      if(!hypothesis&&!proposal)delete all[index]
      else all[index]={author,hypothesis,proposal}
      store()
      done()
    }
  }

  function create(r,rows,done,prior){
    const set=new Set(rows)
    const moments=prior?.moments||r.windows.flatMap((w,i)=>set.has(w)?[snapshot(w,i,r.workspace?.annotations?.[i])]:[])
    if(!moments.length)return
    const ids=new Set(moments.map(m=>m.index))
    const source=r.windows.filter((_,i)=>ids.has(i))
    const scope=[...new Set(moments.map(m=>[m.scene,m.object].filter(Boolean).join(' / ')||m.where))]
    const protect=moments.some(m=>m.decision==='preserve')
    const improve=moments.some(m=>m.decision==='improve')
    const sample=!!r.workspace?.sample
    const task=prior||{id:crypto.randomUUID(),moments,
      target:r.timeline?.target||r.name,revision:r.timeline?.revision||r.workspace?.sample||'',
      goal:sample?'Find a trail under 4 km':'',scope:sample?'Trail list':scope.join(' · ').slice(0,300),acceptance:sample&&improve?
        'Select a trail under 4 km. Verify the search filter works and ask whether comparing distances was easier.':improve?
        'Repeat the original task. Verify the reported difficulty is gone and check existing behavior.':
        protect?'Verify the chosen detail stays intact when repeating the task.':'Confirm what the person wanted before considering a change.'}
    const runs=trials(task).map(v=>v.workspace.trial).filter(run=>!run.mismatch)
    open(prior?'Development task':'Create AI task',`<small class="loop-kicker">${moments.length} selected moment${moments.length>1?'s':''} · ${esc(targetTypes[r.kind])}</small>
      ${input('task-goal','What is the person trying to do?',task.goal,'e.g. Find a trail under 4 km',240)}
      <div class="loop-pair">${input('task-target','Target',task.target,'Product or title',256)}
      ${input('task-revision','Baseline revision',task.revision,'e.g. v1 or cut 3')}</div>
      ${input('task-scope','Scene, object or moment',task.scope,'What is in scope?',300)}
      ${memo('task-acceptance','Acceptance check',task.acceptance)}
      <div class="loop-evidence">
        <b>Evidence for this task</b>
        <div class="loop-rows">${source.map(w=>`<small>${esc(summaryOf(w))}</small>`).join('')}</div>
        ${source.some(w=>w.note)?check('task-notes','Include selected written notes'):''}
        ${source.some(w=>w.transcript)?check('task-speech','Include selected transcripts'):''}
        <small>Quotes are opt-in for each handoff. They are never saved in the task.</small>
      </div>
      <h3>AI prompt preview</h3><pre id="task-preview" tabindex="0"></pre>
      ${warning}
      <div class="actions">
        <button class="primary" id="save-task">${prior?'Record change & retest':'Save task'}</button>
        <button class="outline" id="task-copy">Copy for AI</button>
        <button class="outline" id="task-feature">BDD .feature</button>
        <button class="outline" id="task-json">Task JSON</button>${back}
      </div>
      <small>Copy and download also keep a local task in Review. Nothing is sent automatically.</small>`)
    if(prior){
      for(const el of $('modal-body').querySelectorAll('input:not([type=checkbox]),textarea'))el.readOnly=true
    }else{
      if(r.timeline?.target||sample)$('task-target').readOnly=true
      if(r.timeline?.revision||sample)$('task-revision').readOnly=true
    }
    let preview
    function refresh(){
      if(!prior)Object.assign(task,{goal:read('task-goal'),target:read('task-target'),revision:read('task-revision'),
        scope:read('task-scope'),acceptance:read('task-acceptance')})
      preview=packet(r,task,{notes:$('task-notes')?.checked,speech:$('task-speech')?.checked},runs)
      $('task-preview').textContent=preview.prompt
      $('task-copy').textContent='Copy for AI'
      $('loop-error').textContent=''
    }
    $('modal-body').querySelector('.loop').oninput=refresh
    refresh()
    let stored=!!prior
    function saveTask(){
      refresh()
      for(const key of ['goal','target','revision','scope','acceptance']){
        if(!task[key]){
          $('task-'+key).focus()
          showError('Enter the goal, target, baseline revision, scope and acceptance check.')
          return false
        }
      }
      if(!stored){
        const tasks=workspace(r).tasks??=[]
        task.created=Date.now()
        tasks.unshift(task)
        stored=true
        store()
        for(const el of $('modal-body').querySelectorAll('input:not([type=checkbox]),textarea'))el.readOnly=true
        $('save-task').textContent='Open saved task'
      }
      return true
    }
    $('loop-back').onclick=done
    $('save-task').onclick=()=>{
      if(!saveTask())return
      if(prior)plan(r,task)
      else view(r,task)
    }
    $('task-copy').onclick=async()=>{
      if(!saveTask())return
      await copy(preview.prompt)
      if($('task-copy'))$('task-copy').textContent='Copied'
    }
    $('task-feature').onclick=()=>{
      if(saveTask())saveFile('okimochi-'+task.id+'.feature',preview.feature,'text/plain;charset=utf-8')
    }
    $('task-json').onclick=()=>{
      if(saveTask())saveFile('okimochi-task-'+task.id+'.json',JSON.stringify(preview,null,2),'application/json')
    }
  }


  function renderBoard(){
    const list=taskRows(history())
    const root=$('task-board')
    root.hidden=!list.length
    root.innerHTML=!list.length?'':`<h2>Development tasks</h2><div class="panel">
      ${list.map(({task},i)=>{
        const runs=trials(task), latest=runs.at(-1)?.workspace.trial
        const status=latest?.mismatch?'Target mismatch':latest?.finished?assessment(latest):latest?'Awaiting answers':task.plan?'Ready to retest':'Ready for AI'
        return `<button data-task="${i}" class="task-row"><span><b>${esc(task.goal)}</b>
          <small>${esc(task.target)} · ${esc(task.revision)}${latest?' → '+esc(latest.revision):''}</small></span>
          <span class="task-state">${esc(status)}</span></button>`
      }).join('')}</div><h2>Sessions</h2>`
    root.querySelectorAll('[data-task]').forEach((b,i)=>b.onclick=()=>view(list[i].r,list[i].task))
  }

  function view(r,task){
    const runs=trials(task)
    open('Development task',`<small class="loop-kicker">${esc(task.target)} · ${esc(task.revision)} · ${task.moments.length} moment${task.moments.length>1?'s':''}</small>
      <h3 class="loop-title">${esc(task.goal)}</h3>
      <p>${esc(task.scope)}</p>
      <div class="loop-evidence"><b>Acceptance check</b><p>${esc(task.acceptance)}</p>
      <small>Record what was actually changed once you have tried the task with your AI development tool.</small></div>
      <div class="actions"><button class="primary" id="open-brief">Preview AI task</button>
        <button class="outline" id="record-change">Record change &amp; retest</button></div>
      ${r.workspace?.sample==='v1'?'<button class="primary" id="sample-retest">Try Trailfinder v2</button>':''}
      <h3>Human retests</h3>
      ${runs.length?runs.map((v,i)=>`<button class="task-row" data-run="${i}"><span>${esc(task.revision)} → ${esc(v.workspace.trial.revision)}
        <small>${shortTime(v.started)}</small></span><span class="task-state">${v.workspace.trial.mismatch?'Target mismatch':v.workspace.trial.finished?esc(assessment(v.workspace.trial)):'Record outcome'}</span></button>`).join(''):
        '<p>No retests yet. Success needs a person’s answer.</p>'}
      <div class="actions"><button id="baseline" class="outline">Baseline report</button>
      <button id="all-tasks" class="outline">Back to Review</button>
      <button class="loop-link" id="delete-task">Delete task</button></div>`)
    $('open-brief').onclick=()=>create(r,[],()=>view(r,task),task)
    $('record-change').onclick=()=>plan(r,task)
    if($('sample-retest'))$('sample-retest').onclick=()=>plan(r,task,true)
    $('all-tasks').onclick=board
    $('baseline').onclick=()=>showReport(r)
    $('modal-body').querySelectorAll('[data-run]').forEach((b,i)=>b.onclick=()=>outcome(runs[i],task))
    $('delete-task').onclick=()=>{
      open('Delete this task?',`<p>This removes the development task and its links to retests. The sessions and participant answers will stay on this device.</p>
        <div class="actions">${back}<button class="outline" id="delete-confirm">Delete task</button></div>`)
      $('loop-back').onclick=()=>view(r,task)
      $('delete-confirm').onclick=()=>{
        r.workspace.tasks=r.workspace.tasks.filter(x=>x.id!==task.id)
        if(pending?.task.id===task.id)cancel()
        persist()
        board()
      }
    }
  }

  function plan(r,task,demo=false){
    open('Retest this task',`<small class="loop-kicker">${esc(task.target)} · Baseline ${esc(task.revision)}</small>
      <h3>${esc(task.goal)}</h3><p>${esc(task.scope)}</p>
      ${input('candidate-revision','New revision',task.plan?.revision,'e.g. v2')}
      ${memo('change','What was implemented?',task.plan?.change,'Describe the actual change or paste the commit reference.')}
      <small>The next capture shows only the original task. Previous reactions stay hidden. Use Companion for an external target or choose the updated file in Capture.</small>
      ${warning}<div class="actions">${back}<button id="prepare-retest" class="primary">Prepare retest</button></div>`)
    $('loop-back').onclick=()=>view(r,task)
    if(demo){
      $('candidate-revision').value='v2'
      $('change').value='Show distances beside the trail names and highlight a selection.'
      $('candidate-revision').readOnly=$('change').readOnly=true
    }
    $('prepare-retest').onclick=()=>{
      const revision=read('candidate-revision'),change=read('change')
      if(!revision||revision===task.revision||!change)return showError('Enter a different revision and describe the change.')
      task.plan={revision,change}
      pending={task,kind:r.kind,revision,change,demo}
      store()
      close()
      location.hash='studio'
      if(demo)choose('web',undefined,'v2')
      else choose('other')
      $('kind').value=r.kind
      $('target-name').value=task.target.slice(0,80)
      const banner=$('trial-banner')
      banner.hidden=false
      document.querySelector('.try-loop').hidden=true
      banner.innerHTML=`<div><small>Retest · ${esc(task.target)} · ${esc(revision)}</small>
        <b>${esc(task.goal)}</b><small>Use the same scene or object as the original task. Check your inputs before starting.</small></div>
        <button class="outline" id="cancel-trial">Cancel retest</button>`
      $('cancel-trial').onclick=cancel
      window.scrollTo(0,0)
    }
  }
  function cancel(){
    pending=null
    $('trial-banner').hidden=true
    document.querySelector('.try-loop').hidden=false
    $('trial-banner').replaceChildren()
  }
  function checkStart(kind,name,sampleRevision){
    if(!pending)return true
    if(!taskRows(history()).some(({task})=>task.id===pending.task.id)){
      cancel()
      toast('The original task is no longer available.')
      return false
    }
    if(pending.demo && sampleRevision!=='v2'){
      toast('Return to Trailfinder v2 or cancel this retest.')
      return false
    }
    if(sampleRevision&&(pending.task.target!=='Trailfinder'||pending.revision!==sampleRevision)){
      toast('This sample does not match the retest target.')
      return false
    }
    if(!sampleRevision&&$('companion-mode').getAttribute('aria-pressed')==='true'&&name!==pending.task.target.slice(0,80)){
      toast('Use the original target name for this retest.')
      return false
    }
    if(kind!==pending.kind){toast('Retest the same experience type or cancel the retest.');return false}
    return true
  }
  function takeTrial(r,silent){
    if(!pending||silent)return null
    const {task,kind,revision,change}=pending
    cancel()
    const run={taskId:task.id,kind,revision,change}
    // Only create the empty-session reflection when someone actually
    // supplies answers. A missing signal is not a successful retest.
    const mismatch=checkTrial(task,r,run)
    if(mismatch)run.mismatch=mismatch
    if(r.windows.length)workspace(r).trial=run
    return {task,run}
  }
  function offerOutcome(r,{task,run}){
    const button=document.createElement('button')
    button.className='primary'
    button.id='record-outcome'
    button.textContent='Record retest outcome'
    button.onclick=()=>outcome(r,task,run)
    $('done').parentNode.prepend(button)
    $('modal-title').textContent='Retest ended'
  }
  function summary(r,root){
    const run=r.workspace?.trial
    if(!run)return
    const task=taskRows(history()).find(row=>row.task.id===run.taskId)?.task
    root.innerHTML=`<div class="origin"><b>Retest · ${esc(run.revision)}</b>
      <small>${run.finished?esc(assessment(run)):'Awaiting a participant response'}</small>
      <button class="outline" id="view-outcome">${run.finished?'View outcome':'Record retest outcome'}</button></div>`
    $('view-outcome').onclick=()=>outcome(r,task,run)
  }


  const questions=[
    ['completion','Did you finish the task?',{complete:'Yes',failed:'No',unknown:'Unsure'}],
    ['experience','Compared with before, how did it feel?',{easier:'Easier',same:'About the same',harder:'Harder',unsure:'Unsure'}],
    ['difficulty','What happened to the original difficulty?',{gone:'Gone',remains:'Still there',none:'No original difficulty',unsure:'Unsure'}],
    ['loss','Did anything you valued disappear?',{yes:'Yes',no:'No',unsure:'Unsure'}]
  ]
  function outcome(r,task,run=r.workspace.trial){
    const issue=task?(run.mismatch||checkTrial(task,r,run)):'The original task is no longer available.'
    const saved=!!run.finished
    const linked=r.timeline?.target===task?.target&&r.timeline?.revision===run.revision
    const intro=task?`<small class="loop-kicker">${esc(task.target)} · ${esc(task.revision)} → ${esc(run.revision)}</small>
      <h3>${esc(task.goal)}</h3><small>${esc(task.scope)}</small>`:''
    const controls=questions.map(([key,label,options])=>saved?
      `<p>${label} <b>${options[run[key]]}</b></p>`:
      `<fieldset><legend>${label}</legend><div class="answer-set">${Object.entries(options).map(([value,title])=>
        `<label><input type="radio" name="${key}" value="${value}"><span>${title}</span></label>`).join('')}</div></fieldset>`).join('')
    open(saved?'Retest outcome':'How did the retest go?',intro+
      (saved?`<div class="loop-evidence"><b>${esc(assessment(run))}</b><p>Change · ${esc(run.change)}</p>
        <small>Matched by ${esc(run.matchedBy)} · ${shortTime(run.finished)}</small></div>${controls}`:
        issue?`<p id="trial-mismatch" role="alert">${esc(issue)} This session cannot verify the change.</p>`:
          `<form id="answers">${controls}
          ${check('confirm-match',linked?'I repeated the same task on this revision.':'I verified the same target, task, scene or object and new revision manually.')}
          ${warning}<div class="actions"><button class="primary" id="submit-trial">Save my answers</button></div></form>`)+
      `<div class="actions">${task?'<button class="outline" id="back-task">Development task</button>':''}
        ${history().includes(r)?'<button class="outline" id="candidate-report">Session report</button>':''}</div>`)
    if($('back-task'))$('back-task').onclick=()=>{
      const row=taskRows(history()).find(row=>row.task.id===task.id)
      if(row)view(row.r,row.task)
      else board()
    }
    if($('candidate-report'))$('candidate-report').onclick=()=>showReport(r)
    if(saved||issue)return
    $('answers').onsubmit=e=>{
      e.preventDefault()
      const answers=Object.fromEntries(new FormData(e.currentTarget))
      if(questions.some(([key])=>!answers[key]))return showError('Please answer each question. Unsure is always available.')
      if(!$('confirm-match').checked)return showError('Confirm the target and task before linking your answers.')
      Object.assign(run,answers,{matchedBy:linked?'target timeline and participant':'participant confirmation',finished:Date.now()})
      workspace(r).trial=run
      if(!r.windows.length){
        r.windows.push(reflection(r))
        finalize(r)
      }
      if(!history().includes(r))save(r)
      store()
      outcome(r,task,run)
    }
  }
  return {renderBoard,create,annotate,summary,checkStart,takeTrial,offerOutcome}
}
