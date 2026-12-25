const fs=require('node:fs'), path=require('node:path')
const file=['frontend/src','src'].map(dir=>path.resolve(dir,'TEAMLEAD/pages/TeamLeadDashboard.jsx')).find(f=>fs.existsSync(f))
if(!file)throw Error('Open the terminal in ERP-project or frontend and try again.')
const orig=fs.readFileSync(file,'utf8')
if(orig.includes('const localDesignPreview=')){console.log('Preview already installed.');process.exit(0)}
let code=orig
function edit(a,b){
 if(code.split(a).length!==2)throw Error('Dashboard version differs. No files changed.')
 code=code.replace(a,()=>b)
}
edit('const p=requested?projects.find(a=>a.project_id===requested):projects[0]',`const localDesignPreview=import.meta.env.DEV &&
    ['localhost','127.0.0.1','[::1]'].includes(window.location.hostname) &&
    new URLSearchParams(location.search).get('preview')==='1' &&
    status===200 && !error && !loading && data?.isTeamLead===false && data.projects.length===0
  const p=localDesignPreview ? {project_name:'Workspace preview',members:[],tasks:[],phases:[]} :
    requested?projects.find(a=>a.project_id===requested):projects[0]`)
edit('const me=data?.me', "const me=localDesignPreview ? (getUser() || {name:'Preview'}) : data?.me")
edit('if(!loading&&!error&&(!p||!data?.isTeamLead))','if(!localDesignPreview&&!loading&&!error&&(!p||!data?.isTeamLead))')
edit('if(pending)return','if(localDesignPreview||pending)return')
edit('<fieldset className="nx-body" disabled={pending} key={page}>',`{localDesignPreview&&<div className="nx-message">Local preview · Read only. Project data will appear after assignment.</div>}
        <fieldset className="nx-body" disabled={pending||(localDesignPreview && page!=='Dashboard')} key={page}>`)
edit('className="tl-grid">{projects.map(q=>','className="tl-grid">{localDesignPreview&&<Empty>Project cards appear here after assignment.</Empty>}{projects.map(q=>')
edit('title="Project team" icon={Users}>{p.members.map','title="Project team" icon={Users}>{localDesignPreview&&<Empty>Member profiles appear here after assignment.</Empty>}{p.members.map')
edit('No assigned projects.','Phase counts appear here after assignment.')
const backup=path.join(require('node:os').homedir(),'NexusBackups','preview-'+Date.now(),'TeamLeadDashboard.jsx')
fs.mkdirSync(path.dirname(backup),{recursive:true})
fs.copyFileSync(file,backup)
try{fs.writeFileSync(file,code)}catch(err){fs.copyFileSync(backup,file);throw err}
console.log('Backup:',backup)
console.log('Preview ready. Log in, then open /team-lead?preview=1 on the same frontend port.')
